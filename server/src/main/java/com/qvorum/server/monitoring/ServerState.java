package com.qvorum.server.monitoring;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

@Component
public class ServerState {

    private final Instant startedAt = Instant.now();
    private final AtomicBoolean running = new AtomicBoolean(true);
    private final AtomicLong requestsServed = new AtomicLong();
    private final ApplicationEventPublisher eventPublisher;

    public ServerState(ApplicationEventPublisher eventPublisher) {
        this.eventPublisher = eventPublisher;
    }

    public boolean stop() {
        boolean changed = running.compareAndSet(true, false);
        if (changed) {
            eventPublisher.publishEvent(new ServerStopped());
        }
        return changed;
    }

    public boolean start() {
        return running.compareAndSet(false, true);
    }

    public boolean isRunning() {
        return running.get();
    }

    public void countRequest() {
        requestsServed.incrementAndGet();
    }

    public long getRequestsServed() {
        return requestsServed.get();
    }

    public Duration getUptime() {
        return Duration.between(startedAt, Instant.now());
    }
}
