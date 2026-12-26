package com.qvorum.server.dto.community;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public record VoteRequest(
        @NotBlank(message = "Enter a title.")
        @Size(max = 150, message = "Use at most 150 characters.")
        String title,

        @NotBlank(message = "Enter a description.")
        String description,

        @NotNull(message = "Add at least 2 options.")
        List<@NotBlank(message = "Enter the option.")
                @Size(max = 150, message = "Use at most 150 characters.") String> options,

        @NotNull(message = "Choose a deadline.")
        Instant deadline,

        @NotNull(message = "Enter the validation threshold.")
        @Min(value = 1, message = "Choose a threshold between 1 and 100.")
        @Max(value = 100, message = "Choose a threshold between 1 and 100.")
        Integer validationThreshold) {
}
