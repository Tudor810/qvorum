package com.qvorum.server.service;

import com.qvorum.server.dto.AnnouncementDto;
import com.qvorum.server.dto.AnnouncementReadsDto;
import com.qvorum.server.dto.AnnouncementRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Announcement;
import com.qvorum.server.model.AnnouncementType;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AnnouncementReadRepository;
import com.qvorum.server.repository.AnnouncementRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnnouncementService {

    private static final int MAX_NOTIFICATION_TITLE = 150;
    private static final int MAX_NOTIFICATION_MESSAGE = 200;

    private final AnnouncementRepository announcementRepository;
    private final AnnouncementReadRepository readRepository;
    private final UserRepository userRepository;
    private final CurrentAssociation currentAssociation;
    private final NotificationService notificationService;

    public AnnouncementService(
            AnnouncementRepository announcementRepository,
            AnnouncementReadRepository readRepository,
            UserRepository userRepository,
            CurrentAssociation currentAssociation,
            NotificationService notificationService) {
        this.announcementRepository = announcementRepository;
        this.readRepository = readRepository;
        this.userRepository = userRepository;
        this.currentAssociation = currentAssociation;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<AnnouncementDto> list(AuthenticatedUser currentUser, AnnouncementType type) {
        Long associationId = currentAssociation.getId(currentUser);
        List<Announcement> announcements = type == null
                ? announcementRepository.findByAssociationIdOrderByPublishedAtDescIdDesc(associationId)
                : announcementRepository.findByAssociationIdAndTypeOrderByPublishedAtDescIdDesc(associationId, type);
        Set<Long> readIds = readRepository.findAnnouncementIdsReadBy(currentUser.userId());
        return announcements.stream()
                .map(announcement -> AnnouncementDto.from(announcement, readIds.contains(announcement.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public AnnouncementDto get(AuthenticatedUser currentUser, Long id) {
        return toDto(findAnnouncement(currentUser, id), currentUser);
    }

    @Transactional
    public void confirmRead(AuthenticatedUser currentUser, Long id) {
        Announcement announcement = findAnnouncement(currentUser, id);
        readRepository.saveFirstRead(
                announcement.getId(), currentUser.userId(), LocalDateTime.now(ZoneOffset.UTC));
    }

    @Transactional
    public AnnouncementDto publish(AuthenticatedUser currentUser, AnnouncementRequest request) {
        Announcement announcement = announcementRepository.save(new Announcement(
                currentAssociation.getId(currentUser),
                request.title().trim(), request.content().trim(), request.type(), request.eventDate()));
        notifyResidents(announcement, announcement.getTitle());
        return toDto(announcement, currentUser);
    }

    @Transactional
    public AnnouncementDto edit(AuthenticatedUser currentUser, Long id, AnnouncementRequest request) {
        Announcement announcement = findAnnouncement(currentUser, id);
        boolean changed = announcement.edit(
                request.title().trim(), request.content().trim(), request.type(), request.eventDate());
        if (changed) {
            readRepository.deleteReadsOf(announcement.getId());
            notifyResidents(announcement, "Updated: " + announcement.getTitle());
        }
        return toDto(announcement, currentUser);
    }

    @Transactional
    public void delete(AuthenticatedUser currentUser, Long id) {
        announcementRepository.delete(findAnnouncement(currentUser, id));
    }

    @Transactional(readOnly = true)
    public AnnouncementReadsDto getReads(AuthenticatedUser currentUser, Long id) {
        Announcement announcement = findAnnouncement(currentUser, id);
        List<AnnouncementReadsDto.ReadDto> reads = readRepository.findReadsOf(announcement.getId()).stream()
                .map(AnnouncementReadsDto.ReadDto::from)
                .toList();
        return new AnnouncementReadsDto(findResidents(announcement).size(), reads);
    }

    private Announcement findAnnouncement(AuthenticatedUser currentUser, Long id) {
        return announcementRepository.findByIdAndAssociationId(id, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Announcement not found."));
    }

    private AnnouncementDto toDto(Announcement announcement, AuthenticatedUser currentUser) {
        boolean read = readRepository.findAnnouncementIdsReadBy(currentUser.userId()).contains(announcement.getId());
        return AnnouncementDto.from(announcement, read);
    }

    private List<User> findResidents(Announcement announcement) {
        return userRepository.findByAssociationIdAndRolesContaining(announcement.getAssociationId(), Role.RESIDENT);
    }

    private void notifyResidents(Announcement announcement, String title) {
        for (User resident : findResidents(announcement)) {
            notificationService.send(
                    resident.getId(),
                    NotificationType.NEW_ANNOUNCEMENT,
                    shorten(title, MAX_NOTIFICATION_TITLE),
                    shorten(announcement.getContent(), MAX_NOTIFICATION_MESSAGE),
                    announcement.getId());
        }
    }

    private static String shorten(String text, int maxLength) {
        if (text.codePointCount(0, text.length()) <= maxLength) {
            return text;
        }
        return text.substring(0, text.offsetByCodePoints(0, maxLength - 1)) + "…";
    }
}
