package com.qvorum.server.dto.building;

import com.qvorum.server.model.MeterType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record MeterRequest(
        Long id,

        @NotNull(message = "Choose a type.")
        MeterType type,

        @NotBlank(message = "Enter the serial number.")
        @Size(max = 50, message = "Use at most 50 characters.")
        String serialNumber) {
}
