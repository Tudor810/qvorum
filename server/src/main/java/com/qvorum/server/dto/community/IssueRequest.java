package com.qvorum.server.dto.community;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.web.multipart.MultipartFile;

public record IssueRequest(
        @NotNull(message = "Choose a category.")
        @Pattern(regexp = "PLUMBING|ELECTRICAL|ELEVATOR|OTHER", message = "Choose a category.")
        String category,

        String description,

        MultipartFile photo) {
}
