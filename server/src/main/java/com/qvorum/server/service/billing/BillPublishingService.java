package com.qvorum.server.service.billing;

import com.qvorum.server.dto.billing.BillRequest;
import com.qvorum.server.dto.billing.MaintenanceBillDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.MaintenanceBill;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.MaintenanceBillRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.ApartmentService;
import com.qvorum.server.service.building.CurrentAssociation;
import com.qvorum.server.service.building.MeterService;
import com.qvorum.server.service.community.NotificationService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class BillPublishingService {

    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH);
    private static final Comparator<BillItem> BY_APARTMENT =
            Comparator.comparing(BillItem::getApartment, ApartmentService.BY_STAIRCASE_AND_NUMBER);

    private final MaintenanceBillRepository billRepository;
    private final BillItemRepository billItemRepository;
    private final AssociationRepository associationRepository;
    private final ApartmentRepository apartmentRepository;
    private final UserRepository userRepository;
    private final BillCalculator billCalculator;
    private final PaymentService paymentService;
    private final CurrentAssociation currentAssociation;
    private final NotificationService notificationService;
    private final TransactionTemplate transactionTemplate;

    public BillPublishingService(
            MaintenanceBillRepository billRepository,
            BillItemRepository billItemRepository,
            AssociationRepository associationRepository,
            ApartmentRepository apartmentRepository,
            UserRepository userRepository,
            BillCalculator billCalculator,
            PaymentService paymentService,
            CurrentAssociation currentAssociation,
            NotificationService notificationService,
            TransactionTemplate transactionTemplate) {
        this.billRepository = billRepository;
        this.billItemRepository = billItemRepository;
        this.associationRepository = associationRepository;
        this.apartmentRepository = apartmentRepository;
        this.userRepository = userRepository;
        this.billCalculator = billCalculator;
        this.paymentService = paymentService;
        this.currentAssociation = currentAssociation;
        this.notificationService = notificationService;
        this.transactionTemplate = transactionTemplate;
    }

    @Transactional(readOnly = true)
    public MaintenanceBillDto get(AuthenticatedUser currentUser, YearMonth month) {
        return billRepository
                .findByAssociationIdAndMonth(currentAssociation.getId(currentUser), month.atDay(1))
                .map(bill -> MaintenanceBillDto.from(bill, findItems(bill)))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "There is no bill for this month."));
    }

    @Transactional
    public MaintenanceBillDto generate(AuthenticatedUser currentUser, BillRequest request) {
        LocalDate today = today();
        LocalDate month = request.month().atDay(1);
        if (month.isAfter(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This month has not started yet.");
        }
        Association association = findAndLockAssociation(currentUser);
        if (billRepository.existsByAssociationIdAndStatusAndMonthGreaterThanEqual(
                association.getId(), BillStatus.PUBLISHED, month)) {
            throw new ApiException(HttpStatus.CONFLICT, "This month is already published.");
        }
        billRepository.deleteDrafts(association.getId(), Set.of(month));
        MaintenanceBill bill = billRepository.save(
                new MaintenanceBill(association.getId(), month, dueDateOf(month, association)));
        List<BillItem> items = billItemRepository.saveAll(billCalculator.calculate(bill, association, today));
        return MaintenanceBillDto.from(bill, items);
    }

    public MaintenanceBillDto publish(AuthenticatedUser currentUser, Long billId) {
        Long associationId = currentAssociation.getId(currentUser);
        findDraft(billId, associationId);
        paymentService.endWaitingPayments(associationId);
        return transactionTemplate.execute(transaction -> publishDraft(currentUser, billId));
    }

    private MaintenanceBillDto publishDraft(AuthenticatedUser currentUser, Long billId) {
        Association association = findAndLockAssociation(currentUser);
        apartmentRepository.findAndLockByAssociationIdOrderById(association.getId());
        MaintenanceBill bill = findDraft(billId, association.getId());
        if (paymentService.hasWaitingPayments(association.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "Somebody is paying right now. Try again in a moment.");
        }
        List<BillItem> items = findItems(bill);
        checkNothingChanged(bill, items, association);

        bill.publish();
        items.stream().filter(item -> item.getTotal() == 0).forEach(BillItem::markPaid);
        notifyResidents(bill, items);
        return MaintenanceBillDto.from(bill, items);
    }

    private void checkNothingChanged(MaintenanceBill bill, List<BillItem> items, Association association) {
        Set<ApartmentCosts> previewed = items.stream().map(ApartmentCosts::of).collect(Collectors.toSet());
        Set<ApartmentCosts> current = billCalculator.calculate(bill, association, today()).stream()
                .map(ApartmentCosts::of)
                .collect(Collectors.toSet());
        boolean sameDueDate = bill.getDueDate().equals(dueDateOf(bill.getMonth(), association));
        if (!previewed.equals(current) || !sameDueDate) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Something changed since the preview. Generate the bill again.");
        }
    }

    private void notifyResidents(MaintenanceBill bill, List<BillItem> items) {
        Map<Long, User> residents = userRepository
                .findByApartmentIdIn(items.stream().map(item -> item.getApartment().getId()).toList()).stream()
                .collect(Collectors.toMap(user -> user.getApartment().getId(), Function.identity()));
        for (BillItem item : items) {
            User resident = residents.get(item.getApartment().getId());
            if (resident != null) {
                notificationService.send(
                        resident.getId(), NotificationType.DUE_DATE,
                        "The bill for " + MONTH.format(bill.getMonth()) + " was published",
                        describe(item, bill), bill.getId());
            }
        }
    }

    private static String describe(BillItem item, MaintenanceBill bill) {
        return item.getTotal() == 0
                ? "You have nothing to pay."
                : "Please pay " + BigDecimal.valueOf(item.getTotal(), 2).toPlainString() + " RON by "
                        + DAY.format(bill.getDueDate()) + ".";
    }

    private MaintenanceBill findDraft(Long billId, Long associationId) {
        MaintenanceBill bill = billRepository.findByIdAndAssociationId(billId, associationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Bill not found."));
        if (bill.getStatus() == BillStatus.PUBLISHED) {
            throw new ApiException(HttpStatus.CONFLICT, "The bill is already published.");
        }
        return bill;
    }

    private List<BillItem> findItems(MaintenanceBill bill) {
        return billItemRepository.findByBillId(bill.getId()).stream().sorted(BY_APARTMENT).toList();
    }

    private Association findAndLockAssociation(AuthenticatedUser currentUser) {
        return associationRepository
                .findAndLockByIdAndAdministratorId(currentAssociation.getId(currentUser), currentUser.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "You are not allowed to do this."));
    }

    private static LocalDate dueDateOf(LocalDate month, Association association) {
        return month.plusMonths(1).withDayOfMonth(association.getDueDay());
    }

    private static LocalDate today() {
        return LocalDate.now(MeterService.BUILDING_TIME);
    }
}
