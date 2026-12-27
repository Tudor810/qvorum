package com.qvorum.server.model;

import java.time.LocalDate;

public record InvoiceDetails(
        String supplier,
        String number,
        LocalDate issueDate,
        LocalDate month,
        String category,
        long amount,
        SplitMethod splitMethod) {
}
