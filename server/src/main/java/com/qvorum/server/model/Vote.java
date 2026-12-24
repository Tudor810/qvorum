package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "votes")
public class Vote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    private String title;

    private String description;

    private LocalDateTime deadline;

    private int validationThreshold;

    @Enumerated(EnumType.STRING)
    private VoteStatus status;

    private LocalDateTime createdAt;

    @OneToMany
    @JoinColumn(name = "vote_id", nullable = false)
    @OrderBy("id")
    private List<VoteOption> options = new ArrayList<>();

    protected Vote() {
    }

    public boolean isOpen() {
        return status == VoteStatus.ACTIVE && LocalDateTime.now(ZoneOffset.UTC).isBefore(deadline);
    }

    public boolean hasOption(Long optionId) {
        return options.stream().anyMatch(option -> option.getId().equals(optionId));
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public LocalDateTime getDeadline() { return deadline; }
    public int getValidationThreshold() { return validationThreshold; }
    public VoteStatus getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public List<VoteOption> getOptions() { return options; }
}
