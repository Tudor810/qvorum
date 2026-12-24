package com.qvorum.server.monitoring;

import com.qvorum.server.security.AuthenticatedUser;
import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.WebSocketHandlerDecorator;
import org.springframework.web.socket.handler.WebSocketHandlerDecoratorFactory;

@Component
public class LiveConnections implements WebSocketHandlerDecoratorFactory {

    private static final Logger log = LoggerFactory.getLogger(LiveConnections.class);
    private static final CloseStatus CLOSED_BY_ADMINISTRATOR = new CloseStatus(4001);
    private static final CloseStatus SESSION_ENDED = CloseStatus.POLICY_VIOLATION;

    private final Map<String, WebSocketSession> connections = new ConcurrentHashMap<>();
    private final ClientRegistry clientRegistry;

    public LiveConnections(ClientRegistry clientRegistry) {
        this.clientRegistry = clientRegistry;
    }

    @Override
    public WebSocketHandler decorate(WebSocketHandler handler) {
        return new WebSocketHandlerDecorator(handler) {
            @Override
            public void afterConnectionEstablished(WebSocketSession connection) throws Exception {
                super.afterConnectionEstablished(connection);
                connections.put(connection.getId(), connection);
                closeIfSessionAlreadyEnded(connection);
            }

            @Override
            public void afterConnectionClosed(WebSocketSession connection, CloseStatus status) throws Exception {
                connections.remove(connection.getId());
                super.afterConnectionClosed(connection, status);
            }
        };
    }

    @EventListener
    public void closeConnectionsOf(ClientDisconnected event) {
        CloseStatus status = event.byAdministrator() ? CLOSED_BY_ADMINISTRATOR : SESSION_ENDED;
        for (WebSocketSession connection : connections.values()) {
            if (event.clientId().equals(clientIdOf(connection))) {
                close(connection, status);
            }
        }
    }

    private void closeIfSessionAlreadyEnded(WebSocketSession connection) {
        String clientId = clientIdOf(connection);
        if (!clientRegistry.isConnected(clientId)) {
            close(connection, clientRegistry.wasClosedByAdministrator(clientId)
                    ? CLOSED_BY_ADMINISTRATOR
                    : SESSION_ENDED);
        }
    }

    private static String clientIdOf(WebSocketSession connection) {
        Authentication authentication = (Authentication) connection.getPrincipal();
        AuthenticatedUser user = (AuthenticatedUser) authentication.getPrincipal();
        return user.clientId();
    }

    private static void close(WebSocketSession connection, CloseStatus status) {
        try {
            connection.close(status);
        } catch (IOException e) {
            log.warn("Could not close the live connection {}", connection.getId(), e);
        }
    }
}
