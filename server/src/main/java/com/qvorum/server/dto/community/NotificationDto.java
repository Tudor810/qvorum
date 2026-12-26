package com.qvorum.server.dto.community;

import com.qvorum.server.model.Notification;
import com.qvorum.server.model.NotificationType;
import java.time.Instant;
import java.time.ZoneOffset;

public record NotificationDto(
        Long id,
        NotificationType type,
        String title,
        String message,
        Long referenceId,
        Instant createdAt,
        boolean read) {

    public static NotificationDto from(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getReferenceId(),
                notification.getCreatedAt().toInstant(ZoneOffset.UTC),
                notification.isRead());
    }
}
