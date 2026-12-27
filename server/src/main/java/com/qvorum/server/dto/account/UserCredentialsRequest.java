package com.qvorum.server.dto.account;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UserCredentialsRequest(
        @Email(regexp = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", message = "Enter a valid email address.")
        @Size(max = 255, message = "Enter a valid email address.")
        String newEmail,

        @NotNull(message = "Choose whether to reset the password.")
        Boolean resetPassword) {
}
