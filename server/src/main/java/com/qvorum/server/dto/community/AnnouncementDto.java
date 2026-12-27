package com.qvorum.server.dto.community;

import com.qvorum.server.model.Announcement;
import com.qvorum.server.model.AnnouncementType;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

public record AnnouncementDto(
        Long id,
        String title,
        String content,
        AnnouncementType type,
        LocalDate eventDate,
        Instant publishedAt,
        boolean read,
        int readCount) {

    public static AnnouncementDto from(Announcement announcement, boolean read) {
        return new AnnouncementDto(
                announcement.getId(),
                announcement.getTitle(),
                announcement.getContent(),
                announcement.getType(),
                announcement.getEventDate(),
                announcement.getPublishedAt().toInstant(ZoneOffset.UTC),
                read,
                announcement.getReadCount());
    }
}
