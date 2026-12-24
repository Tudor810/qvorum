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
import java.util.Objects;
import org.hibernate.annotations.Formula;

@Entity
@Table(name = "announcements")
public class Announcement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    private String title;

    private String content;

    @Enumerated(EnumType.STRING)
    private AnnouncementType type;

    private LocalDate eventDate;

    private LocalDateTime publishedAt;

    @Formula("(SELECT COUNT(*) FROM announcement_reads r WHERE r.announcement_id = id)")
    private int readCount;

    protected Announcement() {
    }

    public Announcement(Long associationId, String title, String content, AnnouncementType type,
            LocalDate eventDate) {
        this.associationId = associationId;
        this.title = title;
        this.content = content;
        this.type = type;
        this.eventDate = eventDate;
        this.publishedAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
    }

    public boolean edit(String newTitle, String newContent, AnnouncementType newType, LocalDate newEventDate) {
        boolean changed = !title.equals(newTitle)
                || !content.equals(newContent)
                || type != newType
                || !Objects.equals(eventDate, newEventDate);
        this.title = newTitle;
        this.content = newContent;
        this.type = newType;
        this.eventDate = newEventDate;
        if (changed) {
            this.readCount = 0;
        }
        return changed;
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public String getTitle() { return title; }
    public String getContent() { return content; }
    public AnnouncementType getType() { return type; }
    public LocalDate getEventDate() { return eventDate; }
    public LocalDateTime getPublishedAt() { return publishedAt; }
    public int getReadCount() { return readCount; }
}
