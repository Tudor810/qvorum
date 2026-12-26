package com.qvorum.server.dto.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ChangePasswordRequest(
        @NotBlank(message = "Enter your current password.")
        String currentPassword,

        @NotNull(message = "Enter a new password.")
        String newPassword) {
}
