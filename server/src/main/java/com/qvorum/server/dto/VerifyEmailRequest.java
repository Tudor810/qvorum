package com.qvorum.server.dto;

import jakarta.validation.constraints.NotNull;

public record VerifyEmailRequest(
        @NotNull(message = "Open the link from the email again.")
        String token) {
}
