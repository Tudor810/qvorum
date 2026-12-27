package com.qvorum.server.service.community;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class LiveNotificationSender {

    private final SimpMessagingTemplate messagingTemplate;

    public LiveNotificationSender(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    @TransactionalEventListener
    public void sendAfterSave(NotificationCreated event) {
        messagingTemplate.convertAndSendToUser(
                event.userId().toString(), "/queue/notifications", event.notification());
    }
}
