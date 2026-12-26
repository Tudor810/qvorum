package com.qvorum.server.security;

import com.qvorum.server.monitoring.ServerState;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.web.filter.OncePerRequestFilter;

public class StoppedServerFilter extends OncePerRequestFilter {

    private final ServerState serverState;

    public StoppedServerFilter(ServerState serverState) {
        this.serverState = serverState;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!serverState.isRunning()) {
            SecurityConfig.writeError(response, HttpServletResponse.SC_SERVICE_UNAVAILABLE,
                    "The server is temporarily stopped.");
            return;
        }
        serverState.countRequest();
        chain.doFilter(request, response);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return "OPTIONS".equals(request.getMethod());
    }
}
