package com.qvorum.server.service.account;

import com.qvorum.server.exception.ApiException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpStatus;

public final class PasswordRules {

    private static final String STRONG_PASSWORD = "(?=.*[A-Za-z])(?=.*\\d).{8,}";
    private static final int MAX_PASSWORD_BYTES = 72;

    private PasswordRules() {
    }

    public static void check(String password) {
        if (!password.matches(STRONG_PASSWORD)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Use at least 8 characters, with a letter and a digit.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The password is too long.");
        }
    }
}
