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

@Entity
@Table(name = "deadlines")
public class Deadline {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    private String title;

    private String description;

    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    private DeadlineType type;

    private int remindDaysBefore;

    private LocalDateTime remindedAt;

    protected Deadline() {
    }

    public Deadline(Long associationId, String title, String description, LocalDate dueDate, DeadlineType type,
            int remindDaysBefore) {
        this.associationId = associationId;
        edit(title, description, dueDate, type, remindDaysBefore);
    }

    public void edit(String newTitle, String newDescription, LocalDate newDueDate, DeadlineType newType,
            int newRemindDaysBefore) {
        if (!newDueDate.equals(dueDate) || newRemindDaysBefore != remindDaysBefore) {
            this.remindedAt = null;
        }
        this.title = newTitle;
        this.description = newDescription;
        this.dueDate = newDueDate;
        this.type = newType;
        this.remindDaysBefore = newRemindDaysBefore;
    }

    public boolean needsReminder(LocalDate today) {
        return remindedAt == null
                && !today.isBefore(dueDate.minusDays(remindDaysBefore))
                && !today.isAfter(dueDate);
    }

    public void markReminded() {
        this.remindedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public LocalDate getDueDate() { return dueDate; }
    public DeadlineType getType() { return type; }
    public int getRemindDaysBefore() { return remindDaysBefore; }
}
