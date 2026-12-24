package com.qvorum.server.service;

import com.qvorum.server.dto.NotificationDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Notification;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.repository.NotificationRepository;
import com.qvorum.server.security.AuthenticatedUser;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final ApplicationEventPublisher eventPublisher;

    public NotificationService(
            NotificationRepository notificationRepository,
            ApplicationEventPublisher eventPublisher) {
        this.notificationRepository = notificationRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public void send(Long userId, NotificationType type, String title, String message, Long referenceId) {
        Notification notification = notificationRepository.save(
                new Notification(userId, type, title, message, referenceId));
        eventPublisher.publishEvent(new NotificationCreated(userId, NotificationDto.from(notification)));
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> list(AuthenticatedUser currentUser, boolean unreadOnly) {
        List<Notification> notifications = unreadOnly
                ? notificationRepository.findByUserIdAndReadAtIsNullOrderByCreatedAtDescIdDesc(currentUser.userId())
                : notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(currentUser.userId());
        return notifications.stream().map(NotificationDto::from).toList();
    }

    @Transactional
    public void markRead(AuthenticatedUser currentUser, Long notificationId) {
        Notification notification = notificationRepository
                .findByIdAndUserId(notificationId, currentUser.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found."));
        notification.markRead();
    }

    @Transactional
    public void markAllRead(AuthenticatedUser currentUser) {
        notificationRepository.findByUserIdAndReadAtIsNullOrderByCreatedAtDescIdDesc(currentUser.userId())
                .forEach(Notification::markRead);
    }
}
