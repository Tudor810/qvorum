package com.qvorum.server.monitoring;

import com.qvorum.server.model.RequestEventType;
import com.qvorum.server.model.Role;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * monitoring: state observed by the system administrator: connected clients, connection and
 * disconnection events, and the request/response history (UC24, UC25).
 *
 * A "client" is one logged-in app: every login creates a client session with its own id, which is
 * stored inside the token. A token is accepted only while its session is in this registry, so
 * logging out or a forced disconnect makes the token useless immediately. The registry lives in
 * memory, so restarting the server disconnects everyone.
 */
@Component
public class ClientRegistry {

    public record ClientInfo(String id, Long userId, String email, Set<Role> roles, ClientDevice device,
            Instant connectedAt, Instant lastSeenAt) {
    }

    /** How long a forced disconnect is remembered: as long as the token could still be valid. */
    private static final Duration CLOSED_MEMORY = Duration.ofHours(24);

    /** ConcurrentHashMap: HTTP requests run on many threads at once, and the console on another. */
    private final Map<String, ClientInfo> clients = new ConcurrentHashMap<>();

    /**
     * Sessions the system administrator closed, with the time it happened. Kept so the client can
     * be told why its token stopped working ("closed by the administrator" instead of "log in").
     */
    private final Map<String, LocalDateTime> closedByAdministrator = new ConcurrentHashMap<>();

    private final RequestLogService requestLogService;
    private final ApplicationEventPublisher eventPublisher;

    public ClientRegistry(RequestLogService requestLogService, ApplicationEventPublisher eventPublisher) {
        this.requestLogService = requestLogService;
        this.eventPublisher = eventPublisher;
    }

    /** Registers a new client session after a successful login and returns it. */
    public ClientInfo connect(Long userId, String email, Set<Role> roles, ClientDevice device) {
        Instant now = Instant.now();
        ClientInfo client = new ClientInfo(
                UUID.randomUUID().toString(), userId, email, Set.copyOf(roles), device, now, now);
        clients.put(client.id(), client);
        requestLogService.recordEvent(client.id(), userId, RequestEventType.CONNECT);
        return client;
    }

    /** Ends a session (logout or forced disconnect). Returns the removed client, if it existed. */
    public Optional<ClientInfo> disconnect(String clientId) {
        ClientInfo removed = clients.remove(clientId);
        if (removed != null) {
            requestLogService.recordEvent(removed.id(), removed.userId(), RequestEventType.DISCONNECT);
            eventPublisher.publishEvent(new ClientDisconnected(clientId, wasClosedByAdministrator(clientId)));
        }
        return Optional.ofNullable(removed);
    }

    public void disconnectOtherSessions(Long userId, String currentClientId) {
        for (ClientInfo client : list()) {
            if (client.userId().equals(userId) && !client.id().equals(currentClientId)) {
                disconnect(client.id());
            }
        }
    }

    public void disconnectAllSessions(Long userId) {
        disconnectOtherSessions(userId, null);
    }

    public void disconnectAllConnectedBefore(Instant time) {
        for (ClientInfo client : list()) {
            if (client.connectedAt().isBefore(time)) {
                disconnect(client.id());
            }
        }
    }

    /** The system administrator closes a session from the console (UC24). */
    public Optional<ClientInfo> forceDisconnect(String clientId) {
        if (isConnected(clientId)) {
            LocalDateTime now = LocalDateTime.now();
            closedByAdministrator.values().removeIf(closedAt -> closedAt.isBefore(now.minus(CLOSED_MEMORY)));
            closedByAdministrator.put(clientId, now);
        }
        return disconnect(clientId);
    }

    /** True if this session ended because the system administrator disconnected it. */
    public boolean wasClosedByAdministrator(String clientId) {
        return clientId != null && closedByAdministrator.containsKey(clientId);
    }

    public boolean isConnected(String clientId) {
        return clientId != null && clients.containsKey(clientId);
    }

    public void touch(String clientId, String email, Set<Role> roles) {
        clients.computeIfPresent(clientId, (id, c) ->
                new ClientInfo(c.id(), c.userId(), email, roles, c.device(), c.connectedAt(), Instant.now()));
    }

    /** The connected clients, oldest connection first. */
    public List<ClientInfo> list() {
        return clients.values().stream()
                .sorted(Comparator.comparing(ClientInfo::connectedAt))
                .toList();
    }
}
