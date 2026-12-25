package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "approval_requests")
public class ApprovalRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    @Enumerated(EnumType.STRING)
    private ApprovalType type;

    private Long voteId;

    @Enumerated(EnumType.STRING)
    private ApprovalStatus status;

    private LocalDateTime createdAt;

    protected ApprovalRequest() {
    }

    public static ApprovalRequest forVoteResult(Vote vote) {
        ApprovalRequest request = new ApprovalRequest();
        request.associationId = vote.getAssociationId();
        request.type = ApprovalType.VOTE_RESULT;
        request.voteId = vote.getId();
        request.status = ApprovalStatus.PENDING;
        request.createdAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
        return request;
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public ApprovalType getType() { return type; }
    public Long getVoteId() { return voteId; }
    public ApprovalStatus getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
