package com.qvorum.server.service;

import com.qvorum.server.dto.ArrearsRowDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillLine;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.MaintenanceBill;
import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentStatus;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.MaintenanceBillRepository;
import com.qvorum.server.repository.PaymentRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.ToLongFunction;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ExportService {

    private static final LocalDate EARLIEST = LocalDate.of(2000, 1, 1);
    private static final LocalDate LATEST = LocalDate.of(2100, 1, 1);

    private final MaintenanceBillRepository billRepository;
    private final BillItemRepository billItemRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final ArrearsService arrearsService;
    private final CurrentAssociation currentAssociation;

    public ExportService(
            MaintenanceBillRepository billRepository,
            BillItemRepository billItemRepository,
            PaymentRepository paymentRepository,
            UserRepository userRepository,
            ArrearsService arrearsService,
            CurrentAssociation currentAssociation) {
        this.billRepository = billRepository;
        this.billItemRepository = billItemRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.arrearsService = arrearsService;
        this.currentAssociation = currentAssociation;
    }

    public CsvFile exportBill(AuthenticatedUser currentUser, YearMonth month) {
        MaintenanceBill bill = billRepository
                .findByAssociationIdAndMonth(currentAssociation.getId(currentUser), month.atDay(1))
                .filter(found -> found.getStatus() == BillStatus.PUBLISHED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "There is no bill for this month."));
        List<BillItem> items = billItemRepository.findByBillId(bill.getId()).stream()
                .sorted(Comparator.comparing(BillItem::getApartment, ApartmentService.BY_STAIRCASE_AND_NUMBER))
                .toList();
        Map<Long, String> residentNames = findResidentNames(items);
        Collection<String> categories = findCategories(items);

        List<String> header = new ArrayList<>(List.of("Staircase", "Apartment", "Resident"));
        header.addAll(categories);
        header.addAll(List.of("Arrears", "Penalties", "Total", "Status"));
        CsvFile file = new CsvFile("qvorum-bill-" + month + ".csv", header);
        for (BillItem item : items) {
            file.addRow(toRow(
                    List.of(item.getApartment().getStaircase().getName(), item.getApartment().getNumber(),
                            residentNames.getOrDefault(item.getApartment().getId(), "")),
                    List.of(item), categories, item.getStatus().name()));
        }
        file.addRow(toRow(List.of("TOTAL", "", ""), items, categories, ""));
        return file;
    }

    private static List<String> toRow(
            List<String> description, List<BillItem> items, Collection<String> categories, String status) {
        List<String> row = new ArrayList<>(description);
        for (String category : categories) {
            row.add(sum(items, item -> amountOf(item, category)));
        }
        row.add(sum(items, BillItem::getArrears));
        row.add(sum(items, BillItem::getPenalties));
        row.add(sum(items, BillItem::getTotal));
        row.add(status);
        return row;
    }

    private static String sum(List<BillItem> items, ToLongFunction<BillItem> amount) {
        return CsvFile.lei(items.stream().mapToLong(amount).sum());
    }

    private static long amountOf(BillItem item, String category) {
        return item.getLines().stream()
                .filter(line -> line.getInvoice().getCategory().equalsIgnoreCase(category))
                .mapToLong(BillLine::getAmount)
                .sum();
    }

    private static Collection<String> findCategories(List<BillItem> items) {
        Map<Long, String> byInvoice = new TreeMap<>();
        for (BillItem item : items) {
            for (BillLine line : item.getLines()) {
                byInvoice.put(line.getInvoice().getId(), line.getInvoice().getCategory());
            }
        }
        List<String> categories = new ArrayList<>();
        for (String category : byInvoice.values()) {
            if (categories.stream().noneMatch(category::equalsIgnoreCase)) {
                categories.add(category);
            }
        }
        return categories;
    }

    private Map<Long, String> findResidentNames(List<BillItem> items) {
        return userRepository
                .findByApartmentIdIn(items.stream().map(item -> item.getApartment().getId()).toList()).stream()
                .collect(Collectors.toMap(user -> user.getApartment().getId(), User::getFullName));
    }

    public CsvFile exportPayments(AuthenticatedUser currentUser, LocalDate from, LocalDate to) {
        Long associationId = currentAssociation.getId(currentUser);
        if (from == null || to == null || from.isAfter(to) || from.isBefore(EARLIEST) || to.isAfter(LATEST)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The period is invalid.");
        }
        List<Payment> payments = paymentRepository
                .findByBillItemApartmentAssociationIdAndStatusAndPaidAtGreaterThanEqualAndPaidAtLessThanOrderByPaidAtAscIdAsc(
                        associationId, PaymentStatus.SUCCEEDED, startOf(from), startOf(to.plusDays(1)));
        CsvFile file = new CsvFile("qvorum-payments-" + from + "-" + to + ".csv",
                "Paid on", "Receipt number", "Apartment", "Paid by", "Bill", "Method", "Amount (RON)");
        for (Payment payment : payments) {
            file.addRow(
                    dayOf(payment.getPaidAt()).toString(),
                    payment.getReceiptNumber(),
                    payment.getBillItem().getApartment().getNumber(),
                    payment.getPayerName(),
                    YearMonth.from(payment.getBillItem().getBill().getMonth()).toString(),
                    payment.getMethod().name(),
                    CsvFile.lei(payment.getAmount()));
        }
        return file;
    }

    private static LocalDateTime startOf(LocalDate day) {
        return LocalDateTime.ofInstant(day.atStartOfDay(MeterService.BUILDING_TIME).toInstant(), ZoneOffset.UTC);
    }

    private static LocalDate dayOf(LocalDateTime time) {
        return time.atOffset(ZoneOffset.UTC).atZoneSameInstant(MeterService.BUILDING_TIME).toLocalDate();
    }

    public CsvFile exportArrears(AuthenticatedUser currentUser, LocalDate requestedDate) {
        LocalDate date = requestedDate == null ? LocalDate.now(MeterService.BUILDING_TIME) : requestedDate;
        CsvFile file = new CsvFile("qvorum-arrears-" + date + ".csv",
                "Apartment", "Resident", "Amount due (RON)", "Days late", "Penalties (RON)", "Total (RON)");
        for (ArrearsRowDto row : arrearsService.list(currentUser, date)) {
            file.addRow(
                    row.apartmentNumber(),
                    row.residentName(),
                    CsvFile.lei(row.amountDue()),
                    String.valueOf(row.daysLate()),
                    CsvFile.lei(row.penalties()),
                    CsvFile.lei(row.total()));
        }
        return file;
    }
}
