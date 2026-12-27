package com.qvorum.server.service.billing;

import com.qvorum.server.exception.ApiException;
import com.qvorum.server.exception.MissingReadingsException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillItemStatus;
import com.qvorum.server.model.BillLine;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.Invoice;
import com.qvorum.server.model.InvoiceStatus;
import com.qvorum.server.model.MaintenanceBill;
import com.qvorum.server.model.Meter;
import com.qvorum.server.model.MeterReading;
import com.qvorum.server.model.MeterType;
import com.qvorum.server.model.OccupancyDeclaration;
import com.qvorum.server.model.SplitMethod;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.InvoiceRepository;
import com.qvorum.server.repository.MeterReadingRepository;
import com.qvorum.server.repository.MeterRepository;
import com.qvorum.server.repository.OccupancyDeclarationRepository;
import com.qvorum.server.service.building.ApartmentService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class BillCalculator {

    private final ApartmentRepository apartmentRepository;
    private final InvoiceRepository invoiceRepository;
    private final MeterRepository meterRepository;
    private final MeterReadingRepository readingRepository;
    private final OccupancyDeclarationRepository declarationRepository;
    private final BillItemRepository billItemRepository;

    public BillCalculator(
            ApartmentRepository apartmentRepository,
            InvoiceRepository invoiceRepository,
            MeterRepository meterRepository,
            MeterReadingRepository readingRepository,
            OccupancyDeclarationRepository declarationRepository,
            BillItemRepository billItemRepository) {
        this.apartmentRepository = apartmentRepository;
        this.invoiceRepository = invoiceRepository;
        this.meterRepository = meterRepository;
        this.readingRepository = readingRepository;
        this.declarationRepository = declarationRepository;
        this.billItemRepository = billItemRepository;
    }

    public List<BillItem> calculate(MaintenanceBill bill, Association association, LocalDate today) {
        List<Invoice> invoices = findInvoices(association, bill.getMonth());
        List<Apartment> apartments = apartmentRepository.findByAssociationId(association.getId()).stream()
                .sorted(ApartmentService.BY_STAIRCASE_AND_NUMBER)
                .toList();
        Map<MeterType, Map<Long, BigDecimal>> consumption =
                findConsumption(association, apartments, invoices, bill.getMonth());

        Map<Long, List<BillLine>> lines = new HashMap<>();
        for (Invoice invoice : invoices) {
            List<Long> parts = split(invoice, weightsFor(invoice, apartments, consumption));
            for (int i = 0; i < apartments.size(); i++) {
                lines.computeIfAbsent(apartments.get(i).getId(), id -> new ArrayList<>())
                        .add(new BillLine(invoice, parts.get(i)));
            }
        }

        Map<Long, List<BillItem>> unpaid = findUnpaid(association, bill.getMonth());
        return apartments.stream()
                .map(apartment -> toItem(
                        bill, apartment, association, today,
                        unpaid.getOrDefault(apartment.getId(), List.of()), lines.get(apartment.getId())))
                .toList();
    }

    private static BillItem toItem(MaintenanceBill bill, Apartment apartment, Association association,
            LocalDate today, List<BillItem> unpaid, List<BillLine> lines) {
        long arrears = unpaid.stream().mapToLong(BillItem::getOwnCosts).sum();
        long penalties = unpaid.stream()
                .mapToLong(item -> Penalty.calculate(
                        item.getOwnCosts(), association.getPenaltyRate(), item.getBill().getDueDate(),
                        association.getGraceDays(), today))
                .sum();
        return new BillItem(bill, apartment, arrears, penalties, lines);
    }

    private List<Invoice> findInvoices(Association association, LocalDate month) {
        List<Invoice> invoices = invoiceRepository.findByAssociationIdAndMonthOrderById(association.getId(), month);
        if (invoices.stream().anyMatch(invoice -> invoice.getStatus() == InvoiceStatus.PENDING_APPROVAL)) {
            throw new ApiException(HttpStatus.CONFLICT, "Some expenses are waiting for approval.");
        }
        List<Invoice> valid = invoices.stream()
                .filter(invoice -> invoice.getStatus() == InvoiceStatus.VALID)
                .toList();
        if (valid.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "There are no invoices for this month.");
        }
        return valid;
    }

    private Map<MeterType, Map<Long, BigDecimal>> findConsumption(
            Association association, List<Apartment> apartments, List<Invoice> invoices, LocalDate month) {
        Set<MeterType> neededTypes = invoices.stream()
                .filter(invoice -> invoice.getSplitMethod() == SplitMethod.CONSUMPTION)
                .map(BillCalculator::meterTypeOf)
                .collect(Collectors.toSet());
        List<Meter> meters = meterRepository.findByApartmentAssociationIdAndTypeIn(association.getId(), neededTypes);
        Map<Long, MeterReading> readings = readingRepository
                .findByMeterIdInAndMonth(meters.stream().map(Meter::getId).toList(), month).stream()
                .collect(Collectors.toMap(MeterReading::getMeterId, reading -> reading));
        checkNoReadingIsMissing(apartments, meters, readings);

        Map<MeterType, Map<Long, BigDecimal>> consumption = new HashMap<>();
        for (Meter meter : meters) {
            if (readings.containsKey(meter.getId())) {
                consumption.computeIfAbsent(meter.getType(), type -> new HashMap<>())
                        .merge(meter.getApartment().getId(), readings.get(meter.getId()).getConsumption(),
                                BigDecimal::add);
            }
        }
        return consumption;
    }

    private static void checkNoReadingIsMissing(
            List<Apartment> apartments, List<Meter> meters, Map<Long, MeterReading> readings) {
        Set<Long> withoutReading = meters.stream()
                .filter(meter -> !meter.isRemoved() && !readings.containsKey(meter.getId()))
                .map(meter -> meter.getApartment().getId())
                .collect(Collectors.toSet());
        if (!withoutReading.isEmpty()) {
            throw new MissingReadingsException(apartments.stream()
                    .filter(apartment -> withoutReading.contains(apartment.getId()))
                    .map(Apartment::getNumber)
                    .toList());
        }
    }

    private List<BigDecimal> weightsFor(
            Invoice invoice, List<Apartment> apartments, Map<MeterType, Map<Long, BigDecimal>> consumption) {
        return switch (invoice.getSplitMethod()) {
            case CONSUMPTION -> weights(
                    apartments, consumption.getOrDefault(meterTypeOf(invoice), Map.of()));
            case OCCUPANTS -> weights(apartments, findOccupants(apartments, invoice.getMonth()));
            case SHARE -> apartments.stream().map(Apartment::getShare).toList();
        };
    }

    private static List<BigDecimal> weights(List<Apartment> apartments, Map<Long, BigDecimal> byApartment) {
        return apartments.stream()
                .map(apartment -> byApartment.getOrDefault(apartment.getId(), BigDecimal.ZERO))
                .toList();
    }

    private Map<Long, BigDecimal> findOccupants(List<Apartment> apartments, LocalDate month) {
        return declarationRepository
                .findDeclarationsValidIn(month, apartments.stream().map(Apartment::getId).toList()).stream()
                .collect(Collectors.toMap(
                        OccupancyDeclaration::getApartmentId,
                        declaration -> BigDecimal.valueOf(declaration.getOccupants())));
    }

    private static List<Long> split(Invoice invoice, List<BigDecimal> weights) {
        if (!AmountSplitter.canSplit(weights)) {
            throw new ApiException(HttpStatus.CONFLICT, "Invoice " + invoice.getNumber() + " ("
                    + invoice.getCategory() + ") cannot be split this way, because the total is 0. "
                    + "Choose another split method.");
        }
        return AmountSplitter.split(invoice.getAmount(), weights);
    }

    private static MeterType meterTypeOf(Invoice invoice) {
        return MeterType.forInvoiceCategory(invoice.getCategory()).orElseThrow();
    }

    private Map<Long, List<BillItem>> findUnpaid(Association association, LocalDate month) {
        return billItemRepository
                .findByBillAssociationIdAndBillStatusAndStatusAndBillMonthBefore(
                        association.getId(), BillStatus.PUBLISHED, BillItemStatus.UNPAID, month)
                .stream()
                .collect(Collectors.groupingBy(item -> item.getApartment().getId()));
    }
}
