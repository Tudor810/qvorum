package com.qvorum.server.service.management;

import com.qvorum.server.model.Association;
import com.qvorum.server.model.Deadline;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.DeadlineRepository;
import com.qvorum.server.service.building.MeterService;
import com.qvorum.server.service.community.NotificationService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class DeadlineReminders {

    private static final Logger log = LoggerFactory.getLogger(DeadlineReminders.class);
    private static final LocalTime FIRST_HOUR = LocalTime.of(9, 0);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH);

    private final DeadlineRepository deadlineRepository;
    private final AssociationRepository associationRepository;
    private final NotificationService notificationService;
    private final TransactionTemplate transactionTemplate;

    public DeadlineReminders(
            DeadlineRepository deadlineRepository,
            AssociationRepository associationRepository,
            NotificationService notificationService,
            TransactionTemplate transactionTemplate) {
        this.deadlineRepository = deadlineRepository;
        this.associationRepository = associationRepository;
        this.notificationService = notificationService;
        this.transactionTemplate = transactionTemplate;
    }

    @Scheduled(
            initialDelayString = "${qvorum.deadlines.first-check}",
            fixedDelayString = "${qvorum.deadlines.check-interval}")
    public void sendDueReminders() {
        sendDueReminders(LocalDateTime.now(MeterService.BUILDING_TIME));
    }

    public void sendDueReminders(LocalDateTime now) {
        if (now.toLocalTime().isBefore(FIRST_HOUR)) {
            return;
        }
        LocalDate today = now.toLocalDate();
        List<Long> dueIds = deadlineRepository
                .findByRemindedAtIsNullAndDueDateGreaterThanEqualOrderById(today).stream()
                .filter(deadline -> deadline.needsReminder(today))
                .map(Deadline::getId)
                .toList();
        for (Long id : dueIds) {
            try {
                transactionTemplate.executeWithoutResult(transaction -> sendReminder(id, today));
            } catch (RuntimeException e) {
                log.error("The reminder for deadline {} could not be sent", id, e);
            }
        }
    }

    private void sendReminder(Long id, LocalDate today) {
        deadlineRepository.findAndLockById(id)
                .filter(deadline -> deadline.needsReminder(today))
                .ifPresent(this::notifyAdministrator);
    }

    private void notifyAdministrator(Deadline deadline) {
        Association association = associationRepository.findById(deadline.getAssociationId()).orElseThrow();
        notificationService.send(
                association.getAdministrator().getId(), NotificationType.DEADLINE,
                "Deadline: " + deadline.getTitle(),
                "Due on " + DAY.format(deadline.getDueDate()) + ", " + association.getName() + ".",
                deadline.getId());
        deadline.markReminded();
    }
}
