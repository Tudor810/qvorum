package com.qvorum.server.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.qvorum.server.monitoring.ServerState;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class StoppedServerFilterTest {

    @Test
    void requestStartedBeforeTheStopIsFinished() throws Exception {
        ServerState serverState = new ServerState(event -> { });
        MockHttpServletResponse response = new MockHttpServletResponse();

        new StoppedServerFilter(serverState).doFilter(
                new MockHttpServletRequest("POST", "/payments/online"), response, (request, answer) -> {
                    serverState.stop();
                    ((HttpServletResponse) answer).setStatus(HttpServletResponse.SC_CREATED);
                });

        assertThat(serverState.isRunning()).isFalse();
        assertThat(response.getStatus()).isEqualTo(HttpServletResponse.SC_CREATED);
    }
}
