package com.qvorum.server.service.building;

import com.qvorum.server.dto.building.MeterDto;
import com.qvorum.server.dto.building.MeterReadingDto;
import com.qvorum.server.dto.building.ReadingRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.Meter;
import com.qvorum.server.model.MeterReading;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.MaintenanceBillRepository;
import com.qvorum.server.repository.MeterReadingRepository;
import com.qvorum.server.repository.MeterRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.support.FileStorageService;
import com.qvorum.server.service.support.PhotoLinks;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class MeterService {

    public static final ZoneId BUILDING_TIME = ZoneId.of("Europe/Bucharest");
    private static final String PHOTO_FOLDER = "meter-readings";

    private final MeterRepository meterRepository;
    private final MeterReadingRepository readingRepository;
    private final UserRepository userRepository;
    private final AssociationRepository associationRepository;
    private final MaintenanceBillRepository billRepository;
    private final ApartmentAccess apartmentAccess;
    private final CurrentAssociation currentAssociation;
    private final FileStorageService fileStorage;
    private final PhotoLinks photoLinks;
    private final TransactionTemplate transactionTemplate;

    public MeterService(
            MeterRepository meterRepository,
            MeterReadingRepository readingRepository,
            UserRepository userRepository,
            AssociationRepository associationRepository,
            MaintenanceBillRepository billRepository,
            ApartmentAccess apartmentAccess,
            CurrentAssociation currentAssociation,
            FileStorageService fileStorage,
            PhotoLinks photoLinks,
            TransactionTemplate transactionTemplate) {
        this.meterRepository = meterRepository;
        this.readingRepository = readingRepository;
        this.userRepository = userRepository;
        this.associationRepository = associationRepository;
        this.billRepository = billRepository;
        this.apartmentAccess = apartmentAccess;
        this.currentAssociation = currentAssociation;
        this.fileStorage = fileStorage;
        this.photoLinks = photoLinks;
        this.transactionTemplate = transactionTemplate;
    }

    @Transactional(readOnly = true)
    public List<MeterDto> listMeters(AuthenticatedUser currentUser, Long apartmentId) {
        Apartment apartment = apartmentAccess.find(currentUser, apartmentId);
        return meterRepository.findByApartmentIdAndRemovedAtIsNullOrderById(apartment.getId()).stream()
                .map(meter -> MeterDto.from(meter, findLastReading(meter)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MeterReadingDto> listReadings(AuthenticatedUser currentUser, Long meterId) {
        Meter meter = requireAccess(currentUser, meterRepository.findById(meterId));
        return readingRepository.findByMeterIdOrderByMonthDesc(meter.getId()).stream()
                .map(this::toDto)
                .toList();
    }

    public MeterReadingDto submitReading(AuthenticatedUser currentUser, Long meterId, ReadingRequest request) {
        SavedReading saved = transactionTemplate.execute(transaction -> save(currentUser, meterId, request));
        if (saved.replacedPhoto() != null) {
            fileStorage.delete(saved.replacedPhoto());
        }
        return toDto(saved.reading());
    }

    private record SavedReading(MeterReading reading, String replacedPhoto) {
    }

    private SavedReading save(AuthenticatedUser currentUser, Long meterId, ReadingRequest request) {
        Meter meter = requireAccess(currentUser, meterRepository.findAndLockByIdAndRemovedAtIsNull(meterId));
        LocalDate today = LocalDate.now(BUILDING_TIME);
        checkPeriodIsOpen(meter.getApartment().getAssociation(), today);

        LocalDate month = today.withDayOfMonth(1);
        checkMonthIsNotBilled(meter.getApartment().getAssociation().getId(), month);
        BigDecimal value = new BigDecimal(request.value());
        BigDecimal consumption = calculateConsumption(meter, month, value);

        MeterReading reading = readingRepository.findByMeterIdAndMonth(meter.getId(), month)
                .orElseGet(() -> new MeterReading(meter.getId(), month));
        String replacedPhoto = reading.getPhotoPath();
        reading.record(value, consumption, fileStorage.store(request.photo(), PHOTO_FOLDER));
        return new SavedReading(readingRepository.save(reading), replacedPhoto);
    }

    private void checkMonthIsNotBilled(Long associationId, LocalDate month) {
        associationRepository.findAndShareById(associationId);
        if (billRepository.existsByAssociationIdAndStatusAndMonthGreaterThanEqual(
                associationId, BillStatus.PUBLISHED, month)) {
            throw new ApiException(HttpStatus.CONFLICT, "This month is already billed.");
        }
    }

    static void checkPeriodIsOpen(Association association, LocalDate today) {
        int lastDayOfMonth = today.lengthOfMonth();
        int startDay = Math.min(association.getReadingStartDay(), lastDayOfMonth);
        int day = today.getDayOfMonth();
        if (day < startDay || day > association.getReadingEndDay()) {
            throw new ApiException(HttpStatus.CONFLICT, "The reading period is closed.");
        }
    }

    private BigDecimal calculateConsumption(Meter meter, LocalDate month, BigDecimal value) {
        Optional<MeterReading> previous =
                readingRepository.findFirstByMeterIdAndMonthBeforeOrderByMonthDesc(meter.getId(), month);
        if (previous.isEmpty()) {
            return BigDecimal.ZERO;
        }
        BigDecimal consumption = value.subtract(previous.get().getValue());
        if (consumption.signum() < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The reading cannot be lower than the previous one.");
        }
        return consumption;
    }

    private Meter requireAccess(AuthenticatedUser currentUser, Optional<Meter> meter) {
        return meter.filter(found -> hasAccess(currentUser, found.getApartment()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Meter not found."));
    }

    private boolean hasAccess(AuthenticatedUser currentUser, Apartment apartment) {
        if (currentUser.hasRole(Role.ADMINISTRATOR)) {
            return apartment.getAssociation().getId().equals(currentAssociation.getId(currentUser));
        }
        return userRepository.findById(currentUser.userId())
                .map(User::getApartment)
                .map(Apartment::getId)
                .filter(apartment.getId()::equals)
                .isPresent();
    }

    private MeterReadingDto findLastReading(Meter meter) {
        return readingRepository.findFirstByMeterIdOrderByMonthDesc(meter.getId())
                .map(this::toDto)
                .orElse(null);
    }

    private MeterReadingDto toDto(MeterReading reading) {
        return MeterReadingDto.from(reading, photoLinks.create(reading.getPhotoPath()));
    }
}
