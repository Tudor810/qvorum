package com.qvorum.server.dto.building;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.web.multipart.MultipartFile;

public record ReadingRequest(
        @NotNull(message = "Enter the reading.")
        @Pattern(regexp = "\\d{1,9}(\\.\\d{1,3})?",
                message = "Enter a number, 0 or more, with at most 3 decimals.")
        String value,

        @NotNull(message = "Add a photo of the meter.")
        MultipartFile photo) {
}
