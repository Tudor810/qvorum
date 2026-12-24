package com.qvorum.server.model;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "announcement_reads")
public class AnnouncementRead {

    @Embeddable
    public record Key(Long announcementId, Long userId) {
    }

    @EmbeddedId
    private Key id;

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    private LocalDateTime readAt;

    protected AnnouncementRead() {
    }

    public AnnouncementRead(Announcement announcement, User user) {
        this.id = new Key(announcement.getId(), user.getId());
        this.user = user;
        this.readAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
    }

    public Key getId() { return id; }
    public User getUser() { return user; }
    public LocalDateTime getReadAt() { return readAt; }
}
