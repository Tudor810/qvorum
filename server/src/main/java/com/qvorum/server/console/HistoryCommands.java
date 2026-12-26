package com.qvorum.server.console;

import com.qvorum.server.monitoring.HistoryFilter;
import com.qvorum.server.monitoring.RequestHistory;
import com.qvorum.server.monitoring.RequestHistory.Event;
import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
class HistoryCommands {

    static final int MAX_EVENTS_SHOWN = 200;

    private static final Logger log = LoggerFactory.getLogger(HistoryCommands.class);
    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("uuuu-MM-dd HH:mm").withResolverStyle(ResolverStyle.STRICT);
    private static final int WORDS_WITHOUT_CLIENT = 5;

    private final RequestHistory requestHistory;

    HistoryCommands(RequestHistory requestHistory) {
        this.requestHistory = requestHistory;
    }

    void show(List<String> words) {
        if (words.size() != WORDS_WITHOUT_CLIENT && words.size() != WORDS_WITHOUT_CLIENT + 1) {
            System.out.println("Usage: history <yyyy-mm-dd hh:mm> <yyyy-mm-dd hh:mm> [client id]");
            return;
        }
        readFilter(words).ifPresent(this::print);
    }

    void export(List<String> words) {
        if (words.size() != WORDS_WITHOUT_CLIENT + 1 && words.size() != WORDS_WITHOUT_CLIENT + 2) {
            System.out.println(
                    "Usage: export <yyyy-mm-dd hh:mm> <yyyy-mm-dd hh:mm> [client id] <file.csv>  (no spaces in the name)");
            return;
        }
        String fileName = words.getLast();
        if (!fileName.toLowerCase(Locale.ROOT).endsWith(".csv")) {
            System.out.println("The file name must end in .csv");
            return;
        }
        readFilter(words.subList(0, words.size() - 1)).ifPresent(filter -> save(filter, fileName));
    }

    private static Optional<HistoryFilter> readFilter(List<String> words) {
        HistoryFilter filter;
        try {
            filter = new HistoryFilter(
                    LocalDateTime.parse(words.get(1) + " " + words.get(2), TIME),
                    LocalDateTime.parse(words.get(3) + " " + words.get(4), TIME),
                    words.size() > WORDS_WITHOUT_CLIENT ? words.get(WORDS_WITHOUT_CLIENT) : null);
        } catch (DateTimeParseException e) {
            System.out.println("Invalid date format. Use yyyy-mm-dd hh:mm, for example 2026-12-26 18:00");
            return Optional.empty();
        }
        if (!filter.isPeriodValid()) {
            System.out.println("The period is invalid.");
            return Optional.empty();
        }
        return Optional.of(filter);
    }

    private void print(HistoryFilter filter) {
        long total = requestHistory.count(filter);
        System.out.println(total == 1 ? "1 event" : total + " events");
        if (total == 0) {
            return;
        }
        List<List<String>> rows = new ArrayList<>();
        rows.add(List.of("TIME", "CLIENT", "USER", "TYPE", "METHOD", "PATH", "STATUS", "DURATION"));
        requestHistory.findLast(filter, MAX_EVENTS_SHOWN).forEach(event -> rows.add(describe(event)));
        System.out.print(TextTable.format(rows));
        if (total > MAX_EVENTS_SHOWN) {
            System.out.println("Showing the last " + MAX_EVENTS_SHOWN + " of " + total
                    + " events. Use export for all.");
        }
    }

    private static List<String> describe(Event event) {
        String duration = event.durationMs().isEmpty() ? "" : event.durationMs() + " ms";
        return List.of(event.time(), event.clientId(), event.user(), event.type(), event.method(), event.path(),
                event.status(), duration);
    }

    private void save(HistoryFilter filter, String fileName) {
        try {
            Path file = Path.of(fileName).toAbsolutePath().normalize();
            int saved = requestHistory.export(filter, file);
            System.out.println((saved == 1 ? "1 record" : saved + " records") + " saved to " + file);
        } catch (FileAlreadyExistsException e) {
            System.out.println("The file already exists: " + e.getFile());
        } catch (IOException | InvalidPathException e) {
            log.warn("The request history could not be saved to {}", fileName, e);
            System.out.println("The file cannot be written: " + fileName);
        }
    }
}
