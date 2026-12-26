package com.qvorum.server.dto.community;

import com.qvorum.server.model.AnnouncementType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record EditAnnouncementRequest(
        @NotBlank(message = "Enter a title.")
        @Size(max = 150, message = "Use at most 150 characters.")
        String title,

        @NotBlank(message = "Enter the content.")
        String content,

        @NotNull(message = "Choose a type.")
        AnnouncementType type,

        LocalDate eventDate,

        @NotNull(message = "Choose whether residents must confirm again.")
        Boolean askToConfirmAgain) {
}
