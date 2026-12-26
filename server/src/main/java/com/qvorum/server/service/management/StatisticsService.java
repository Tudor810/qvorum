package com.qvorum.server.service.management;

import com.qvorum.server.dto.management.CollectionDto;
import com.qvorum.server.dto.management.ConsumptionDto;
import com.qvorum.server.dto.management.ExpenseDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.InvoiceStatus;
import com.qvorum.server.model.MeterType;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.CategoryAmount;
import com.qvorum.server.repository.InvoiceRepository;
import com.qvorum.server.repository.MeterReadingRepository;
import com.qvorum.server.repository.MonthlyCollection;
import com.qvorum.server.repository.MonthlyConsumption;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.CurrentAssociation;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.LongStream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class StatisticsService {

    private static final String CUBIC_METERS = "m³";
    private static final int MAX_MONTHS = 60;

    private final MeterReadingRepository readingRepository;
    private final InvoiceRepository invoiceRepository;
    private final BillItemRepository billItemRepository;
    private final CurrentAssociation currentAssociation;

    public StatisticsService(
            MeterReadingRepository readingRepository,
            InvoiceRepository invoiceRepository,
            BillItemRepository billItemRepository,
            CurrentAssociation currentAssociation) {
        this.readingRepository = readingRepository;
        this.invoiceRepository = invoiceRepository;
        this.billItemRepository = billItemRepository;
        this.currentAssociation = currentAssociation;
    }

    public List<ConsumptionDto> consumption(
            AuthenticatedUser currentUser, YearMonth from, YearMonth to, MeterType meterType) {
        Long associationId = currentAssociation.getId(currentUser);
        List<YearMonth> months = monthsBetween(from, to);
        if (meterType == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose a meter type.");
        }
        Map<LocalDate, BigDecimal> values = readingRepository
                .sumConsumption(associationId, meterType, from.atDay(1), to.atDay(1)).stream()
                .collect(Collectors.toMap(MonthlyConsumption::month, MonthlyConsumption::value));
        return months.stream()
                .map(month -> new ConsumptionDto(
                        month, values.getOrDefault(month.atDay(1), BigDecimal.ZERO), CUBIC_METERS))
                .toList();
    }

    public List<ExpenseDto> expenses(AuthenticatedUser currentUser, YearMonth from, YearMonth to) {
        Long associationId = currentAssociation.getId(currentUser);
        monthsBetween(from, to);
        List<CategoryAmount> categories = invoiceRepository.sumByCategory(
                associationId, InvoiceStatus.VALID, from.atDay(1), to.atDay(1));
        long total = categories.stream().mapToLong(CategoryAmount::amount).sum();
        return categories.stream()
                .map(category -> new ExpenseDto(
                        category.category(), category.amount(), percent(category.amount(), total)))
                .toList();
    }

    public List<CollectionDto> collections(AuthenticatedUser currentUser, YearMonth from, YearMonth to) {
        Long associationId = currentAssociation.getId(currentUser);
        List<YearMonth> months = monthsBetween(from, to);
        Map<LocalDate, MonthlyCollection> collections = billItemRepository
                .sumCollections(associationId, BillStatus.PUBLISHED, from.atDay(1), to.atDay(1)).stream()
                .collect(Collectors.toMap(MonthlyCollection::month, Function.identity()));
        return months.stream()
                .map(month -> toDto(month, collections.get(month.atDay(1))))
                .toList();
    }

    private static CollectionDto toDto(YearMonth month, MonthlyCollection collection) {
        return collection == null
                ? new CollectionDto(month, 0, 0)
                : new CollectionDto(month, collection.collected(), collection.outstanding());
    }

    private static List<YearMonth> monthsBetween(YearMonth from, YearMonth to) {
        if (from == null || to == null || from.isAfter(to)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The period is invalid.");
        }
        long months = ChronoUnit.MONTHS.between(from, to) + 1;
        if (months > MAX_MONTHS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose a period of at most 60 months.");
        }
        return LongStream.range(0, months).mapToObj(from::plusMonths).toList();
    }

    private static double percent(long part, long whole) {
        return Math.round(part * 1000.0 / whole) / 10.0;
    }
}
