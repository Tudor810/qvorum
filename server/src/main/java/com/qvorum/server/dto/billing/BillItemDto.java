package com.qvorum.server.dto.billing;

import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillItemStatus;
import com.qvorum.server.model.BillLine;
import com.qvorum.server.model.SplitMethod;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

public record BillItemDto(
        Long id,
        Long billId,
        YearMonth month,
        Long apartmentId,
        String apartmentNumber,
        List<LineDto> lines,
        long arrears,
        long penalties,
        long total,
        LocalDate dueDate,
        BillItemStatus status) {

    public record LineDto(String category, SplitMethod splitMethod, long amount) {

        public static LineDto from(BillLine line) {
            return new LineDto(
                    line.getInvoice().getCategory(), line.getInvoice().getSplitMethod(), line.getAmount());
        }
    }

    public static BillItemDto from(BillItem item) {
        return from(item, item.getArrears(), item.getPenalties(), item.getTotal());
    }

    public static BillItemDto ownCostsOf(BillItem item, long penalties) {
        return from(item, 0, penalties, item.getOwnCosts() + penalties);
    }

    private static BillItemDto from(BillItem item, long arrears, long penalties, long total) {
        return new BillItemDto(
                item.getId(),
                item.getBill().getId(),
                YearMonth.from(item.getBill().getMonth()),
                item.getApartment().getId(),
                item.getApartment().getNumber(),
                item.getLines().stream().map(LineDto::from).toList(),
                arrears,
                penalties,
                total,
                item.getBill().getDueDate(),
                item.getStatus());
    }
}
