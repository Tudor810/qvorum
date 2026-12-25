package com.qvorum.server.dto;

import com.qvorum.server.model.ApprovalRequest;
import com.qvorum.server.model.ApprovalStatus;
import com.qvorum.server.model.ApprovalType;
import java.time.Instant;
import java.time.ZoneOffset;

public record ApprovalRequestDto(
        Long id,
        ApprovalType type,
        Void invoice,
        VoteResultsDto voteResults,
        ApprovalStatus status,
        String reason,
        Instant createdAt,
        Instant decidedAt) {

    public static ApprovalRequestDto from(ApprovalRequest request, VoteResultsDto voteResults) {
        return new ApprovalRequestDto(
                request.getId(),
                request.getType(),
                null,
                voteResults,
                request.getStatus(),
                request.getReason(),
                request.getCreatedAt().toInstant(ZoneOffset.UTC),
                request.getDecidedAt() == null ? null : request.getDecidedAt().toInstant(ZoneOffset.UTC));
    }
}
