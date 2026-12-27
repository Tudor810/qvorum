package com.qvorum.server.service.account;

import java.security.SecureRandom;

public final class TemporaryPassword {

    private static final String CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    private static final String WITH_LETTER_AND_DIGIT = "(?=.*[A-Za-z])(?=.*\\d).*";
    private static final int LENGTH = 12;
    private static final SecureRandom RANDOM = new SecureRandom();

    private TemporaryPassword() {
    }

    public static String generate() {
        String password;
        do {
            password = randomText();
        } while (!password.matches(WITH_LETTER_AND_DIGIT));
        return password;
    }

    private static String randomText() {
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < LENGTH; i++) {
            text.append(CHARACTERS.charAt(RANDOM.nextInt(CHARACTERS.length())));
        }
        return text.toString();
    }
}
