package com.qvorum.server.dto.community;

import com.qvorum.server.model.IssueStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record IssueStatusRequest(
        @NotNull(message = "Choose a status.")
        IssueStatus status,

        @Size(max = 500, message = "Use at most 500 characters.")
        String comment) {

    public IssueStatusRequest {
        comment = comment == null || comment.isBlank() ? null : comment.trim();
    }
}
