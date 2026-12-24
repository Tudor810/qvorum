package com.qvorum.server.dto;

import jakarta.validation.constraints.NotNull;

public record BallotRequest(
        @NotNull(message = "Choose an option.")
        Long optionId) {
}
