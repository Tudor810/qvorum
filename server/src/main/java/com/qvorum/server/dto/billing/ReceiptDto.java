package com.qvorum.server.dto.billing;

import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentMethod;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;

public record ReceiptDto(
        String receiptNumber,
        String associationName,
        String fiscalCode,
        String apartmentNumber,
        String payerName,
        YearMonth month,
        long amount,
        PaymentMethod method,
        Instant paidAt) {

    public static ReceiptDto from(Payment payment) {
        Apartment apartment = payment.getBillItem().getApartment();
        return new ReceiptDto(
                payment.getReceiptNumber(),
                apartment.getAssociation().getName(),
                apartment.getAssociation().getFiscalCode(),
                apartment.getNumber(),
                payment.getPayerName(),
                YearMonth.from(payment.getBillItem().getBill().getMonth()),
                payment.getAmount(),
                payment.getMethod(),
                payment.getPaidAt().toInstant(ZoneOffset.UTC));
    }
}
