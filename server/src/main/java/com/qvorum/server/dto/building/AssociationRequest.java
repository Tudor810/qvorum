package com.qvorum.server.dto.building;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record AssociationRequest(
        @NotBlank(message = "Enter the name of the association.")
        @Size(max = 150, message = "Use at most 150 characters.")
        String name,

        @NotBlank(message = "Enter the address.")
        @Size(max = 255, message = "Use at most 255 characters.")
        String address,

        @NotNull(message = "Enter the fiscal code.")
        @Pattern(regexp = "(RO)?[1-9]\\d{1,9}", message = "Enter a valid fiscal code.")
        String fiscalCode,

        @NotNull(message = "Enter the IBAN.")
        @RomanianIban
        String iban,

        @NotNull(message = "Enter the due day.")
        @Min(value = 1, message = "Choose a day between 1 and 28.")
        @Max(value = 28, message = "Choose a day between 1 and 28.")
        Integer dueDay,

        @NotNull(message = "Enter the first day for readings.")
        @Min(value = 1, message = "Choose a day between 1 and 31.")
        @Max(value = 31, message = "Choose a day between 1 and 31.")
        Integer readingStartDay,

        @NotNull(message = "Enter the last day for readings.")
        @Min(value = 1, message = "Choose a day between 1 and 31.")
        @Max(value = 31, message = "Choose a day between 1 and 31.")
        Integer readingEndDay,

        @NotNull(message = "Enter the penalty rate.")
        @PositiveOrZero(message = "The penalty cannot be negative.")
        @Digits(integer = 2, fraction = 3, message = "Use at most 3 decimals.")
        BigDecimal penaltyRate,

        @NotNull(message = "Enter the number of grace days.")
        @PositiveOrZero(message = "The number of grace days cannot be negative.")
        Integer graceDays,

        @NotNull(message = "Enter the approval threshold.")
        @PositiveOrZero(message = "The approval threshold cannot be negative.")
        Long approvalThreshold,

        @NotEmpty(message = "Add at least one staircase.")
        List<@NotNull(message = "Enter the name of the staircase.") @Valid StaircaseRequest> staircases) {

    public AssociationRequest {
        name = name == null ? null : name.trim();
        address = address == null ? null : address.trim();
        fiscalCode = withoutSpaces(fiscalCode);
        iban = withoutSpaces(iban);
    }

    private static String withoutSpaces(String code) {
        return code == null ? null : code.replaceAll("\\s", "").toUpperCase();
    }
}
