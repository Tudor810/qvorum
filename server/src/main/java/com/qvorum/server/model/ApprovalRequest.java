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

    private Long invoiceId;

    private Long voteId;

    @Enumerated(EnumType.STRING)
    private ApprovalStatus status;

    private String reason;

    private LocalDateTime createdAt;

    private LocalDateTime decidedAt;

    protected ApprovalRequest() {
    }

    private ApprovalRequest(Long associationId, ApprovalType type) {
        this.associationId = associationId;
        this.type = type;
        this.status = ApprovalStatus.PENDING;
        this.createdAt = now();
    }

    public static ApprovalRequest forVoteResult(Vote vote) {
        ApprovalRequest request = new ApprovalRequest(vote.getAssociationId(), ApprovalType.VOTE_RESULT);
        request.voteId = vote.getId();
        return request;
    }

    public static ApprovalRequest forExpense(Invoice invoice) {
        ApprovalRequest request = new ApprovalRequest(invoice.getAssociationId(), ApprovalType.EXPENSE);
        request.invoiceId = invoice.getId();
        return request;
    }

    public void decide(ApprovalStatus decision, String decisionReason) {
        this.status = decision;
        this.reason = decisionReason;
        this.decidedAt = now();
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public ApprovalType getType() { return type; }
    public Long getInvoiceId() { return invoiceId; }
    public Long getVoteId() { return voteId; }
    public ApprovalStatus getStatus() { return status; }
    public String getReason() { return reason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getDecidedAt() { return decidedAt; }
}
