package com.qvorum.server.dto.billing;

import jakarta.validation.constraints.NotNull;

public record OnlinePaymentRequest(
        @NotNull(message = "Choose a bill.")
        Long billItemId) {
}
