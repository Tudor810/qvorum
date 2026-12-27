package com.qvorum.server.dto.billing;

import com.qvorum.server.model.Invoice;
import com.qvorum.server.model.InvoiceDetails;
import com.qvorum.server.model.InvoiceStatus;
import com.qvorum.server.model.SplitMethod;
import java.time.LocalDate;
import java.time.YearMonth;

public record InvoiceDto(
        Long id,
        String supplier,
        String number,
        LocalDate issueDate,
        YearMonth month,
        String category,
        long amount,
        SplitMethod splitMethod,
        InvoiceStatus status) {

    public static InvoiceDto from(Invoice invoice) {
        InvoiceDetails details = invoice.getDetails();
        return new InvoiceDto(
                invoice.getId(), details.supplier(), details.number(), details.issueDate(),
                YearMonth.from(details.month()), details.category(), details.amount(), details.splitMethod(),
                invoice.getStatus());
    }
}
