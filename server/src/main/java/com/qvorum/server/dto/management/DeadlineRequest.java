package com.qvorum.server.dto.management;

import com.qvorum.server.model.DeadlineType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record DeadlineRequest(
        @NotBlank(message = "Enter a title.")
        @Size(max = 150, message = "Use at most 150 characters.")
        String title,

        @Size(max = 1000, message = "Use at most 1000 characters.")
        String description,

        @NotNull(message = "Choose a date.")
        LocalDate dueDate,

        @NotNull(message = "Choose a type.")
        DeadlineType type,

        @NotNull(message = "Enter the number of days.")
        @Min(value = 0, message = "Choose a number of days between 0 and 90.")
        @Max(value = 90, message = "Choose a number of days between 0 and 90.")
        Integer remindDaysBefore) {

    public DeadlineRequest {
        title = title == null ? null : title.trim();
        description = description == null || description.isBlank() ? null : description.trim();
    }
}
