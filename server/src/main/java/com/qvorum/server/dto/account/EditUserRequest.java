package com.qvorum.server.dto.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record EditUserRequest(
        @NotBlank(message = "Enter the first name.")
        @Size(max = 100, message = "Use at most 100 characters.")
        String firstName,

        @NotBlank(message = "Enter the last name.")
        @Size(max = 100, message = "Use at most 100 characters.")
        String lastName,

        @NotBlank(message = "Enter the phone number.")
        @Pattern(regexp = "\\+?([\\s.-]*\\d){9,15}", message = "Enter a valid phone number.")
        @Size(max = 20, message = "Enter a valid phone number.")
        String phone,

        Long apartmentId) {
}
