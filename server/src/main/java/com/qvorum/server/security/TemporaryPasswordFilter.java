package com.qvorum.server.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

public class TemporaryPasswordFilter extends OncePerRequestFilter {

    private static final Set<String> ALLOWED_REQUESTS = Set.of(
            "PUT /me/password",
            "GET /auth/me",
            "POST /auth/login",
            "POST /auth/logout");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String requestedEndpoint = request.getMethod() + " " + request.getRequestURI();
        if (hasTemporaryPassword() && !ALLOWED_REQUESTS.contains(requestedEndpoint)) {
            SecurityConfig.writeError(response, HttpServletResponse.SC_FORBIDDEN,
                    "Change your temporary password first.");
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean hasTemporaryPassword() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null
                && authentication.getPrincipal() instanceof AuthenticatedUser user
                && user.mustChangePassword();
    }
}
