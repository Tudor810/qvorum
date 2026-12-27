package com.qvorum.server.dto.account;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangeCredentialsRequest(
        @NotBlank(message = "Enter your current password.")
        String currentPassword,

        @Email(regexp = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", message = "Enter a valid email address.")
        @Size(max = 255, message = "Enter a valid email address.")
        String newEmail,

        String newPassword) {
}
