package com.qvorum.server.monitoring;

import java.time.LocalDateTime;

public record HistoryFilter(LocalDateTime from, LocalDateTime to, String clientId) {

    public boolean isPeriodValid() {
        return !from.isAfter(to);
    }

    LocalDateTime end() {
        return to.plusMinutes(1);
    }
}
