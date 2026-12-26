package com.qvorum.server.dto.account;

import com.qvorum.server.model.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateUserRequest(
        @NotBlank(message = "Enter the first name.")
        @Size(max = 100, message = "Use at most 100 characters.")
        String firstName,

        @NotBlank(message = "Enter the last name.")
        @Size(max = 100, message = "Use at most 100 characters.")
        String lastName,

        @NotBlank(message = "Enter the email address.")
        @Email(regexp = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", message = "Enter a valid email address.")
        @Size(max = 255, message = "Enter a valid email address.")
        String email,

        @NotBlank(message = "Enter the phone number.")
        @Pattern(regexp = "\\+?([\\s.-]*\\d){9,15}", message = "Enter a valid phone number.")
        @Size(max = 20, message = "Enter a valid phone number.")
        String phone,

        @NotNull(message = "Choose a role.")
        Role role,

        Long apartmentId) {
}
