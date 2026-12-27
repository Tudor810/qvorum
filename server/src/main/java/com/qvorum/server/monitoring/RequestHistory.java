package com.qvorum.server.monitoring;

import com.qvorum.server.model.RequestLog;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.RequestLogRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.service.support.CsvFile;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

@Service
public class RequestHistory {

    public record Event(String time, String clientId, String user, String type, String method, String path,
            String status, String durationMs) {
    }

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final RequestLogRepository requestLogRepository;
    private final UserRepository userRepository;

    public RequestHistory(RequestLogRepository requestLogRepository, UserRepository userRepository) {
        this.requestLogRepository = requestLogRepository;
        this.userRepository = userRepository;
    }

    public long count(HistoryFilter filter) {
        return requestLogRepository.countEvents(filter.from(), filter.end(), filter.clientId());
    }

    public List<Event> findLast(HistoryFilter filter, int limit) {
        return find(filter, Limit.of(limit));
    }

    public int export(HistoryFilter filter, Path file) throws IOException {
        List<Event> events = find(filter, Limit.unlimited());
        CsvFile csv = new CsvFile(file.getFileName().toString(),
                "Time", "Client", "User", "Type", "Method", "Path", "Status", "Duration (ms)");
        for (Event event : events) {
            csv.addRow(event.time(), event.clientId(), event.user(), event.type(), event.method(), event.path(),
                    event.status(), event.durationMs());
        }
        Files.writeString(file, csv.getContent(), StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        return events.size();
    }

    private List<Event> find(HistoryFilter filter, Limit limit) {
        List<RequestLog> entries = requestLogRepository
                .findNewestFirst(filter.from(), filter.end(), filter.clientId(), limit).reversed();
        Map<Long, String> emails = findEmails(entries);
        return entries.stream().map(entry -> toEvent(entry, emails)).toList();
    }

    private Map<Long, String> findEmails(List<RequestLog> entries) {
        Set<Long> userIds = entries.stream()
                .map(RequestLog::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        return userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, User::getEmail));
    }

    private static Event toEvent(RequestLog entry, Map<Long, String> emails) {
        Long userId = entry.getUserId();
        return new Event(
                format(entry.getOccurredAt()),
                textOf(entry.getClientId()),
                userId == null ? "" : emails.getOrDefault(userId, "user " + userId),
                entry.getEventType().name(),
                textOf(entry.getMethod()),
                textOf(entry.getPath()),
                textOf(entry.getStatus()),
                textOf(entry.getDurationMs()));
    }

    private static String format(LocalDateTime time) {
        return TIME.format(time);
    }

    private static String textOf(Object value) {
        return Objects.toString(value, "");
    }
}
