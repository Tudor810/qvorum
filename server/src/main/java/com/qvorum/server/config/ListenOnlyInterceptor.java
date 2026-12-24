package com.qvorum.server.config;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;

public class ListenOnlyInterceptor implements ChannelInterceptor {

    private static final String NOTIFICATIONS_QUEUE = "/user/queue/notifications";

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor headers = StompHeaderAccessor.wrap(message);
        StompCommand command = headers.getCommand();
        boolean sendsMessage = command == StompCommand.SEND;
        boolean listensElsewhere = command == StompCommand.SUBSCRIBE
                && !NOTIFICATIONS_QUEUE.equals(headers.getDestination());
        if (sendsMessage || listensElsewhere) {
            throw new MessageDeliveryException("Clients can only listen to their own notifications.");
        }
        return message;
    }
}
