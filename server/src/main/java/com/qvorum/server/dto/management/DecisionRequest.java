package com.qvorum.server.dto.management;

import com.qvorum.server.model.ApprovalStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DecisionRequest(
        @NotNull(message = "Choose to approve or reject.")
        ApprovalStatus decision,

        @Size(max = 500, message = "Use at most 500 characters.")
        String reason) {

    public DecisionRequest {
        reason = reason == null || reason.isBlank() ? null : reason.trim();
    }
}
