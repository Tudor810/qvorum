package com.qvorum.server.service.support;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public final class CsvFile {

    private static final String BYTE_ORDER_MARK = "\uFEFF";
    private static final String SEPARATOR = ";";
    private static final String LINE_END = "\r\n";
    private static final Pattern FORMULA = Pattern.compile("^[=+\\-@\\t\\r].*", Pattern.DOTALL);
    private static final Pattern NEEDS_QUOTES = Pattern.compile(".*[;\"\\r\\n].*", Pattern.DOTALL);

    private final String name;
    private final StringBuilder content = new StringBuilder(BYTE_ORDER_MARK);

    public CsvFile(String name, String... header) {
        this.name = name;
        addRow(Arrays.asList(header));
    }

    public CsvFile(String name, List<String> header) {
        this.name = name;
        addRow(header);
    }

    public void addRow(String... cells) {
        addRow(Arrays.asList(cells));
    }

    public void addRow(List<String> cells) {
        content.append(cells.stream().map(CsvFile::toCell).collect(Collectors.joining(SEPARATOR)))
                .append(LINE_END);
    }

    public static String lei(long bani) {
        return BigDecimal.valueOf(bani, 2).toPlainString().replace('.', ',');
    }

    private static String toCell(String text) {
        if (text == null) {
            return "";
        }
        String safe = FORMULA.matcher(text).matches() ? "'" + text : text;
        return NEEDS_QUOTES.matcher(safe).matches() ? "\"" + safe.replace("\"", "\"\"") + "\"" : safe;
    }

    public String getName() { return name; }
    public String getContent() { return content.toString(); }
}
