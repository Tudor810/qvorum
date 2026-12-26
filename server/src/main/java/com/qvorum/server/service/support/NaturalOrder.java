package com.qvorum.server.service.support;

import java.util.regex.Pattern;

public final class NaturalOrder {

    private static final Pattern DIGITS = Pattern.compile("\\d+");
    private static final int LONGEST_NUMBER = 20;

    private NaturalOrder() {
    }

    public static String key(String text) {
        return DIGITS.matcher(text.toLowerCase()).replaceAll(
                digits -> "0".repeat(LONGEST_NUMBER - digits.group().length()) + digits.group());
    }
}
