package com.qvorum.server.monitoring;

import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ExpiredSessions {

    private final ClientRegistry clientRegistry;
    private final Duration validity;

    public ExpiredSessions(ClientRegistry clientRegistry, @Value("${jwt.validity-hours}") long validityHours) {
        this.clientRegistry = clientRegistry;
        this.validity = Duration.ofHours(validityHours);
    }

    @Scheduled(
            initialDelayString = "${qvorum.sessions.check-interval}",
            fixedDelayString = "${qvorum.sessions.check-interval}")
    public void end() {
        end(Instant.now());
    }

    public void end(Instant now) {
        clientRegistry.disconnectAllConnectedBefore(now.minus(validity));
    }
}
