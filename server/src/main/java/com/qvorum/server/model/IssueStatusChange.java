package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "issue_status_changes")
public class IssueStatusChange {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    private IssueStatus status;

    private String comment;

    private LocalDateTime changedAt;

    protected IssueStatusChange() {
    }

    public IssueStatusChange(IssueStatus status, String comment, LocalDateTime changedAt) {
        this.status = status;
        this.comment = comment;
        this.changedAt = changedAt;
    }

    public Long getId() { return id; }
    public IssueStatus getStatus() { return status; }
    public String getComment() { return comment; }
    public LocalDateTime getChangedAt() { return changedAt; }
}
