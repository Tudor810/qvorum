package com.qvorum.server.dto.billing;

import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentMethod;
import com.qvorum.server.model.PaymentStatus;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;

public record PaymentDto(
        Long id,
        Long billItemId,
        YearMonth month,
        long amount,
        PaymentMethod method,
        PaymentStatus status,
        String receiptNumber,
        Instant paidAt) {

    public static PaymentDto from(Payment payment) {
        return new PaymentDto(
                payment.getId(),
                payment.getBillItem().getId(),
                YearMonth.from(payment.getBillItem().getBill().getMonth()),
                payment.getAmount(),
                payment.getMethod(),
                payment.getStatus(),
                payment.getReceiptNumber(),
                payment.getPaidAt() == null ? null : payment.getPaidAt().toInstant(ZoneOffset.UTC));
    }
}
