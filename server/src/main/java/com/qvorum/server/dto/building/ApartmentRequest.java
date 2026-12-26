package com.qvorum.server.dto.building;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record ApartmentRequest(
        @NotNull(message = "Choose a staircase.")
        Long staircaseId,

        @NotBlank(message = "Enter the apartment number.")
        @Size(max = 10, message = "Use at most 10 characters.")
        String number,

        @NotNull(message = "Enter the floor.")
        Integer floor,

        @NotNull(message = "Enter the area.")
        @Positive(message = "The area must be greater than 0.")
        @Digits(integer = 5, fraction = 2, message = "Use at most 5 digits and 2 decimals.")
        BigDecimal area,

        @NotNull(message = "Enter the share.")
        @DecimalMin(value = "0", message = "The share must be between 0 and 1.")
        @DecimalMax(value = "1", message = "The share must be between 0 and 1.")
        @Digits(integer = 1, fraction = 4, message = "Use at most 4 decimals.")
        BigDecimal share,

        @NotNull(message = "Send the list of meters.")
        List<@NotNull(message = "Enter the meter.") @Valid MeterRequest> meters) {
}
