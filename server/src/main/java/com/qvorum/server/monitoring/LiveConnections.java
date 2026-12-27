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
    private static final CloseStatus SERVER_STOPPED = CloseStatus.GOING_AWAY;
    private static final CloseStatus SESSION_ENDED = CloseStatus.POLICY_VIOLATION;

    private final Map<String, WebSocketSession> connections = new ConcurrentHashMap<>();
    private final ClientRegistry clientRegistry;
    private final ServerState serverState;

    public LiveConnections(ClientRegistry clientRegistry, ServerState serverState) {
        this.clientRegistry = clientRegistry;
        this.serverState = serverState;
    }

    @Override
    public WebSocketHandler decorate(WebSocketHandler handler) {
        return new WebSocketHandlerDecorator(handler) {
            @Override
            public void afterConnectionEstablished(WebSocketSession connection) throws Exception {
                super.afterConnectionEstablished(connection);
                connections.put(connection.getId(), connection);
                closeIfNoLongerAllowed(connection);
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

    @EventListener(ServerStopped.class)
    public void closeAllConnections() {
        connections.values().forEach(connection -> close(connection, SERVER_STOPPED));
    }

    private void closeIfNoLongerAllowed(WebSocketSession connection) {
        if (!serverState.isRunning()) {
            close(connection, SERVER_STOPPED);
            return;
        }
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
