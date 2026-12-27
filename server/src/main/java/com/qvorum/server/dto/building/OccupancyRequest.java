package com.qvorum.server.dto.building;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record OccupancyRequest(
        @NotNull(message = "Enter the number of occupants.")
        Integer occupants,

        @NotNull(message = "Choose the first day of a month.")
        LocalDate validFrom) {
}
