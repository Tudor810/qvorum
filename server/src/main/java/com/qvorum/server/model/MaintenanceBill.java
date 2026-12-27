package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "maintenance_bills")
public class MaintenanceBill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    private LocalDate month;

    @Enumerated(EnumType.STRING)
    private BillStatus status;

    private LocalDate dueDate;

    private LocalDateTime publishedAt;

    protected MaintenanceBill() {
    }

    public MaintenanceBill(Long associationId, LocalDate month, LocalDate dueDate) {
        this.associationId = associationId;
        this.month = month;
        this.dueDate = dueDate;
        this.status = BillStatus.DRAFT;
    }

    public void publish() {
        this.status = BillStatus.PUBLISHED;
        this.publishedAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public LocalDate getMonth() { return month; }
    public BillStatus getStatus() { return status; }
    public LocalDate getDueDate() { return dueDate; }
    public LocalDateTime getPublishedAt() { return publishedAt; }
}
