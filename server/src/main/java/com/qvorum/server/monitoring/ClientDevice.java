package com.qvorum.server.monitoring;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;

public record ClientDevice(String address, ClientApp app) {

    public static ClientDevice of(HttpServletRequest request) {
        return new ClientDevice(
                request.getRemoteAddr(),
                ClientApp.fromUserAgent(request.getHeader(HttpHeaders.USER_AGENT)));
    }
}
