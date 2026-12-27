package com.qvorum.server.dto.billing;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record CashPaymentRequest(
        @NotNull(message = "Choose a bill.")
        Long billItemId,

        @NotNull(message = "Enter the payment date.")
        Instant paidAt) {
}
