package com.qvorum.server.service.billing;

import com.qvorum.server.dto.billing.ArrearsRowDto;
import com.qvorum.server.dto.billing.BillItemDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.ApartmentService;
import com.qvorum.server.service.building.CurrentAssociation;
import com.qvorum.server.service.building.MeterService;
import com.qvorum.server.service.support.Period;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ArrearsService {

    private final BillItemRepository billItemRepository;
    private final AssociationRepository associationRepository;
    private final ApartmentRepository apartmentRepository;
    private final UserRepository userRepository;
    private final CurrentAssociation currentAssociation;

    public ArrearsService(
            BillItemRepository billItemRepository,
            AssociationRepository associationRepository,
            ApartmentRepository apartmentRepository,
            UserRepository userRepository,
            CurrentAssociation currentAssociation) {
        this.billItemRepository = billItemRepository;
        this.associationRepository = associationRepository;
        this.apartmentRepository = apartmentRepository;
        this.userRepository = userRepository;
        this.currentAssociation = currentAssociation;
    }

    public List<ArrearsRowDto> list(AuthenticatedUser currentUser, LocalDate requestedDate) {
        LocalDate date = dateOrToday(requestedDate);
        Association association = findAssociation(currentUser);
        Map<Apartment, List<BillItem>> lateItems = findLateItems(association, date).stream()
                .collect(Collectors.groupingBy(
                        BillItem::getApartment,
                        () -> new TreeMap<>(ApartmentService.BY_STAIRCASE_AND_NUMBER.thenComparing(Apartment::getId)),
                        Collectors.toList()));
        Map<Long, String> residentNames = userRepository
                .findByApartmentIdIn(lateItems.keySet().stream().map(Apartment::getId).toList()).stream()
                .collect(Collectors.toMap(user -> user.getApartment().getId(), User::getFullName));
        return lateItems.entrySet().stream()
                .map(entry -> toRow(
                        entry.getKey(), residentNames.get(entry.getKey().getId()), entry.getValue(),
                        association, date))
                .toList();
    }

    public List<BillItemDto> get(AuthenticatedUser currentUser, Long apartmentId, LocalDate requestedDate) {
        LocalDate date = dateOrToday(requestedDate);
        Association association = findAssociation(currentUser);
        Apartment apartment = apartmentRepository.findByIdAndAssociationId(apartmentId, association.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Apartment not found."));
        return findLateItems(association, date).stream()
                .filter(item -> item.getApartment().getId().equals(apartment.getId()))
                .map(item -> BillItemDto.ownCostsOf(item, penaltyOf(item, association, date)))
                .toList();
    }

    private static ArrearsRowDto toRow(
            Apartment apartment, String residentName, List<BillItem> items, Association association,
            LocalDate date) {
        long amountDue = items.stream().mapToLong(BillItem::getOwnCosts).sum();
        long penalties = items.stream().mapToLong(item -> penaltyOf(item, association, date)).sum();
        long daysLate = items.stream()
                .mapToLong(item -> ChronoUnit.DAYS.between(item.getBill().getDueDate(), date))
                .max()
                .orElse(0);
        return new ArrearsRowDto(
                apartment.getId(), apartment.getNumber(), residentName, amountDue, daysLate, penalties,
                amountDue + penalties);
    }

    private static long penaltyOf(BillItem item, Association association, LocalDate date) {
        return Penalty.calculate(
                item.getOwnCosts(), association.getPenaltyRate(), item.getBill().getDueDate(),
                association.getGraceDays(), date);
    }

    private List<BillItem> findLateItems(Association association, LocalDate date) {
        return billItemRepository.findLateItemsAt(
                association.getId(), date, Period.startOf(date.plusDays(1)));
    }

    private Association findAssociation(AuthenticatedUser currentUser) {
        return associationRepository.findById(currentAssociation.getId(currentUser)).orElseThrow();
    }

    private static LocalDate dateOrToday(LocalDate date) {
        return date == null ? LocalDate.now(MeterService.BUILDING_TIME) : date;
    }
}
