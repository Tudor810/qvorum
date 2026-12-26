package com.qvorum.server.dto.billing;

public record ArrearsRowDto(
        Long apartmentId,
        String apartmentNumber,
        String residentName,
        long amountDue,
        long daysLate,
        long penalties,
        long total) {
}
