package com.qvorum.server.service.building;

import com.qvorum.server.dto.building.ApartmentDto;
import com.qvorum.server.dto.building.ApartmentRequest;
import com.qvorum.server.dto.building.MeterDto;
import com.qvorum.server.dto.building.MeterReadingDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Meter;
import com.qvorum.server.model.MeterReading;
import com.qvorum.server.model.OccupancyDeclaration;
import com.qvorum.server.model.Staircase;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.BallotRepository;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.MeterReadingRepository;
import com.qvorum.server.repository.MeterRepository;
import com.qvorum.server.repository.OccupancyDeclarationRepository;
import com.qvorum.server.repository.StaircaseRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.support.FileStorageService;
import com.qvorum.server.service.support.NaturalOrder;
import com.qvorum.server.service.support.PhotoLinks;
import com.qvorum.server.service.support.RetryingTransaction;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class ApartmentService {

    public static final Comparator<Apartment> BY_STAIRCASE_AND_NUMBER = Comparator
            .comparing((Apartment apartment) -> NaturalOrder.key(apartment.getStaircase().getName()))
            .thenComparing(apartment -> NaturalOrder.key(apartment.getNumber()));

    private final ApartmentRepository apartmentRepository;
    private final AssociationRepository associationRepository;
    private final StaircaseRepository staircaseRepository;
    private final MeterRepository meterRepository;
    private final MeterReadingRepository readingRepository;
    private final OccupancyDeclarationRepository declarationRepository;
    private final UserRepository userRepository;
    private final BillItemRepository billItemRepository;
    private final BallotRepository ballotRepository;
    private final ApartmentMeters apartmentMeters;
    private final CurrentAssociation currentAssociation;
    private final FileStorageService fileStorage;
    private final PhotoLinks photoLinks;
    private final TransactionTemplate transactionTemplate;
    private final RetryingTransaction retryingTransaction;

    public ApartmentService(
            ApartmentRepository apartmentRepository,
            AssociationRepository associationRepository,
            StaircaseRepository staircaseRepository,
            MeterRepository meterRepository,
            MeterReadingRepository readingRepository,
            OccupancyDeclarationRepository declarationRepository,
            UserRepository userRepository,
            BillItemRepository billItemRepository,
            BallotRepository ballotRepository,
            ApartmentMeters apartmentMeters,
            CurrentAssociation currentAssociation,
            FileStorageService fileStorage,
            PhotoLinks photoLinks,
            TransactionTemplate transactionTemplate,
            RetryingTransaction retryingTransaction) {
        this.apartmentRepository = apartmentRepository;
        this.associationRepository = associationRepository;
        this.staircaseRepository = staircaseRepository;
        this.meterRepository = meterRepository;
        this.readingRepository = readingRepository;
        this.declarationRepository = declarationRepository;
        this.userRepository = userRepository;
        this.billItemRepository = billItemRepository;
        this.ballotRepository = ballotRepository;
        this.apartmentMeters = apartmentMeters;
        this.currentAssociation = currentAssociation;
        this.fileStorage = fileStorage;
        this.photoLinks = photoLinks;
        this.transactionTemplate = transactionTemplate;
        this.retryingTransaction = retryingTransaction;
    }

    @Transactional(readOnly = true)
    public List<ApartmentDto> list(AuthenticatedUser currentUser) {
        return toDtos(apartmentRepository.findByAssociationId(currentAssociation.getId(currentUser)).stream()
                .sorted(BY_STAIRCASE_AND_NUMBER)
                .toList());
    }

    public ApartmentDto add(AuthenticatedUser currentUser, ApartmentRequest request) {
        return retryingTransaction.execute(() -> {
            Long associationId = currentAssociation.getId(currentUser);
            Staircase staircase = findStaircase(associationId, request);
            String number = request.number().trim();
            checkNumberIsFree(associationId, number, null);
            Apartment apartment = apartmentRepository.save(new Apartment(
                    associationRepository.getReferenceById(associationId),
                    staircase, number, request.floor(), request.area(), request.share()));
            apartmentMeters.replace(apartment, request.meters());
            return toDto(apartment);
        });
    }

    public ApartmentDto edit(AuthenticatedUser currentUser, Long id, ApartmentRequest request) {
        return retryingTransaction.execute(() -> {
            Apartment apartment = findAndLock(currentUser, id);
            Long associationId = apartment.getAssociation().getId();
            Staircase staircase = findStaircase(associationId, request);
            String number = request.number().trim();
            checkNumberIsFree(associationId, number, id);
            apartment.edit(staircase, number, request.floor(), request.area(), request.share());
            apartmentMeters.replace(apartment, request.meters());
            return toDto(apartment);
        });
    }

    public void delete(AuthenticatedUser currentUser, Long id) {
        List<String> photos = transactionTemplate.execute(transaction -> {
            Apartment apartment = findAndLock(currentUser, id);
            if (billItemRepository.existsByApartmentId(id) || userRepository.existsByApartmentId(id)) {
                throw new ApiException(
                        HttpStatus.CONFLICT, "The apartment has payments, bills or an account.");
            }
            if (ballotRepository.existsByApartmentId(id)) {
                throw new ApiException(HttpStatus.CONFLICT, "The apartment has votes.");
            }
            List<String> photoPaths = apartmentRepository.findPhotoPathsOf(id);
            apartmentRepository.delete(apartment);
            return photoPaths;
        });
        photos.forEach(fileStorage::delete);
    }

    private Apartment findAndLock(AuthenticatedUser currentUser, Long id) {
        return apartmentRepository.findAndLockByIdAndAssociationId(id, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Apartment not found."));
    }

    private Staircase findStaircase(Long associationId, ApartmentRequest request) {
        return staircaseRepository.findByIdAndAssociationId(request.staircaseId(), associationId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST, "Choose a staircase of this association."));
    }

    private void checkNumberIsFree(Long associationId, String number, Long ownId) {
        apartmentRepository.findFirstByAssociationIdAndNumberIgnoreCase(associationId, number)
                .filter(found -> !found.getId().equals(ownId))
                .ifPresent(found -> {
                    throw new ApiException(HttpStatus.CONFLICT, "Apartment " + number + " already exists.");
                });
    }

    private ApartmentDto toDto(Apartment apartment) {
        return toDtos(List.of(apartment)).getFirst();
    }

    private List<ApartmentDto> toDtos(List<Apartment> apartments) {
        List<Long> apartmentIds = apartments.stream().map(Apartment::getId).toList();
        Map<Long, List<MeterDto>> meters = findMeters(apartmentIds);
        LocalDate thisMonth = LocalDate.now(MeterService.BUILDING_TIME).withDayOfMonth(1);
        Map<Long, Integer> occupants = declarationRepository
                .findDeclarationsValidIn(thisMonth, apartmentIds).stream()
                .collect(Collectors.toMap(
                        OccupancyDeclaration::getApartmentId, OccupancyDeclaration::getOccupants));
        Map<Long, String> residentNames = userRepository.findByApartmentIdIn(apartmentIds).stream()
                .collect(Collectors.toMap(
                        user -> user.getApartment().getId(),
                        user -> user.getFirstName() + " " + user.getLastName()));
        return apartments.stream()
                .map(apartment -> ApartmentDto.from(
                        apartment,
                        occupants.getOrDefault(apartment.getId(), 0),
                        meters.getOrDefault(apartment.getId(), List.of()),
                        residentNames.get(apartment.getId())))
                .toList();
    }

    private Map<Long, List<MeterDto>> findMeters(List<Long> apartmentIds) {
        List<Meter> meters = meterRepository.findByApartmentIdInAndRemovedAtIsNullOrderById(apartmentIds);
        Map<Long, MeterReadingDto> lastReadings = readingRepository
                .findLastReadingsOf(meters.stream().map(Meter::getId).toList()).stream()
                .collect(Collectors.toMap(MeterReading::getMeterId, this::toDto));
        return meters.stream().collect(Collectors.groupingBy(
                meter -> meter.getApartment().getId(),
                Collectors.mapping(
                        meter -> MeterDto.from(meter, lastReadings.get(meter.getId())), Collectors.toList())));
    }

    private MeterReadingDto toDto(MeterReading reading) {
        return MeterReadingDto.from(reading, photoLinks.create(reading.getPhotoPath()));
    }
}
