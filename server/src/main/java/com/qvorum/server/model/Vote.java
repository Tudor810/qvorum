package com.qvorum.server.model;

import jakarta.persistence.CascadeType;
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
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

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

    private Integer eligibleApartments;

    @OneToMany(cascade = CascadeType.PERSIST)
    @JoinColumn(name = "vote_id", nullable = false)
    @OrderBy("id")
    private List<VoteOption> options = new ArrayList<>();

    protected Vote() {
    }

    public Vote(Long associationId, String title, String description, List<String> optionTexts,
            LocalDateTime deadline, int validationThreshold) {
        this.associationId = associationId;
        this.title = title;
        this.description = description;
        this.deadline = deadline;
        this.validationThreshold = validationThreshold;
        this.status = VoteStatus.ACTIVE;
        this.createdAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
        optionTexts.forEach(text -> options.add(new VoteOption(text)));
    }

    public void close(int apartmentsNow) {
        this.status = VoteStatus.CLOSED;
        this.eligibleApartments = apartmentsNow;
    }

    public void decide(boolean approved) {
        this.status = approved ? VoteStatus.APPROVED : VoteStatus.REJECTED;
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
    public Optional<Integer> getEligibleApartments() { return Optional.ofNullable(eligibleApartments); }
    public List<VoteOption> getOptions() { return options; }
}
