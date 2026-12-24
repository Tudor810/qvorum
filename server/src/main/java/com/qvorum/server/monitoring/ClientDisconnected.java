package com.qvorum.server.monitoring;

public record ClientDisconnected(String clientId, boolean byAdministrator) {
}
