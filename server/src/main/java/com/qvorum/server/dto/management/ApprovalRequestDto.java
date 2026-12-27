package com.qvorum.server.dto.management;

import com.qvorum.server.dto.billing.InvoiceDto;
import com.qvorum.server.dto.community.VoteResultsDto;
import com.qvorum.server.model.ApprovalRequest;
import com.qvorum.server.model.ApprovalStatus;
import com.qvorum.server.model.ApprovalType;
import java.time.Instant;
import java.time.ZoneOffset;

public record ApprovalRequestDto(
        Long id,
        ApprovalType type,
        InvoiceDto invoice,
        VoteResultsDto voteResults,
        ApprovalStatus status,
        String reason,
        Instant createdAt,
        Instant decidedAt) {

    public static ApprovalRequestDto from(
            ApprovalRequest request, InvoiceDto invoice, VoteResultsDto voteResults) {
        return new ApprovalRequestDto(
                request.getId(),
                request.getType(),
                invoice,
                voteResults,
                request.getStatus(),
                request.getReason(),
                request.getCreatedAt().toInstant(ZoneOffset.UTC),
                request.getDecidedAt() == null ? null : request.getDecidedAt().toInstant(ZoneOffset.UTC));
    }
}
