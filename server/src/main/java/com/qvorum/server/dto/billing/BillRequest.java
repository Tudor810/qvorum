package com.qvorum.server.dto.billing;

import jakarta.validation.constraints.NotNull;
import java.time.YearMonth;

public record BillRequest(
        @NotNull(message = "Choose the month.")
        YearMonth month) {
}
