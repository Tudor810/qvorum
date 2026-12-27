package com.qvorum.server.monitoring;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ClientAppTest {

    @Test
    void browsersAreTheWebApp() {
        assertThat(ClientApp.fromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0"))
                .isEqualTo(ClientApp.WEB);
    }

    @Test
    void everythingElseIsTheMobileApp() {
        assertThat(ClientApp.fromUserAgent("okhttp/4.12.0")).isEqualTo(ClientApp.MOBILE);
        assertThat(ClientApp.fromUserAgent("")).isEqualTo(ClientApp.MOBILE);
        assertThat(ClientApp.fromUserAgent(null)).isEqualTo(ClientApp.MOBILE);
    }
}
