package com.qvorum.server.dto.community;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AssignmentRequest(
        @NotNull(message = "Choose a company.")
        Long serviceCompanyId,

        @Size(max = 500, message = "Use at most 500 characters.")
        String note) {

    public AssignmentRequest {
        note = note == null || note.isBlank() ? null : note.trim();
    }
}
