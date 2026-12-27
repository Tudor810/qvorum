package com.qvorum.server.dto.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Enter your first name.")
        @Size(max = 100, message = "Use at most 100 characters.")
        String firstName,

        @NotBlank(message = "Enter your last name.")
        @Size(max = 100, message = "Use at most 100 characters.")
        String lastName,

        @NotNull(message = "Enter your phone number.")
        @Pattern(regexp = "\\+?([\\s.-]*\\d){9,15}", message = "Enter a valid phone number.")
        @Size(max = 20, message = "Enter a valid phone number.")
        String phone) {
}
