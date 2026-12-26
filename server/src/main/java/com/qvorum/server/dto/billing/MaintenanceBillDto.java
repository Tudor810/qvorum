package com.qvorum.server.dto.billing;

import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.MaintenanceBill;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;

public record MaintenanceBillDto(
        Long id,
        YearMonth month,
        BillStatus status,
        LocalDate dueDate,
        Instant publishedAt,
        List<BillItemDto> items) {

    public static MaintenanceBillDto from(MaintenanceBill bill, List<BillItem> items) {
        return new MaintenanceBillDto(
                bill.getId(),
                YearMonth.from(bill.getMonth()),
                bill.getStatus(),
                bill.getDueDate(),
                bill.getPublishedAt() == null ? null : bill.getPublishedAt().toInstant(ZoneOffset.UTC),
                items.stream().map(BillItemDto::from).toList());
    }
}
