package com.qvorum.server.dto.billing;

import com.qvorum.server.model.SplitMethod;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.YearMonth;

public record InvoiceRequest(
        @NotBlank(message = "Enter the supplier.")
        @Size(max = 150, message = "Use at most 150 characters.")
        String supplier,

        @NotBlank(message = "Enter the invoice number.")
        @Size(max = 50, message = "Use at most 50 characters.")
        String number,

        @NotNull(message = "Enter the issue date.")
        LocalDate issueDate,

        @NotNull(message = "Choose the month.")
        YearMonth month,

        @NotBlank(message = "Enter a category.")
        @Size(max = 30, message = "Use at most 30 characters.")
        String category,

        @NotNull(message = "Enter the amount.")
        @Positive(message = "The amount must be greater than 0.")
        Long amount,

        @NotNull(message = "Choose how the invoice is split.")
        SplitMethod splitMethod) {
}
