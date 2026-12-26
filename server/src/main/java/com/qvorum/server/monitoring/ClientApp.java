package com.qvorum.server.monitoring;

public enum ClientApp {
    WEB,
    MOBILE;

    private static final String BROWSER_PREFIX = "Mozilla/";

    static ClientApp fromUserAgent(String userAgent) {
        return userAgent != null && userAgent.startsWith(BROWSER_PREFIX) ? WEB : MOBILE;
    }
}
