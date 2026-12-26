package com.qvorum.server.console;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.monitoring.ServerState;
import com.qvorum.server.repository.UserRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
@ExtendWith(OutputCaptureExtension.class)
class RequestHistoryConsoleIntegrationTest {

    private static final String PERIOD = "2020-03-10 18:00 2020-03-10 18:10";
    private static final String HEADER = "\uFEFFTime;Client;User;Type;Method;Path;Status;Duration (ms)\r\n";
    private static final long DELETED_USER = 987_654L;

    @Autowired
    AdminConsole console;

    @Autowired
    MockMvc mvc;

    @Autowired
    ServerState serverState;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    UserRepository userRepository;

    private final Path file = Path.of("target", "history-" + UUID.randomUUID() + ".csv");
    private final String client = UUID.randomUUID().toString();
    private final String otherClient = UUID.randomUUID().toString();
    private Long residentId;

    @BeforeEach
    void startWithoutHistory() {
        jdbc.update("DELETE FROM request_logs");
        residentId = userRepository.findByEmail("resident@qvorum.test").orElseThrow().getId();
    }

    @AfterEach
    void cleanUp() throws IOException {
        Files.deleteIfExists(file);
        serverState.start();
    }

    @Test
    void eventsAreShownWithEveryColumnInOrder(CapturedOutput output) {
        request("2020-03-10T18:03:05", client, residentId, "/payments/online", 502, 5012);
        connection("2020-03-10T18:01:12", client, residentId, "CONNECT");
        connection("2020-03-10T18:05:00", client, residentId, "DISCONNECT");

        console.execute("history " + PERIOD);

        assertThat(output).contains("3 events");
        List<String> rows = rowsWith(output, client);
        assertThat(rows).hasSize(3);
        assertThat(rows.get(0)).matches("2020-03-10 18:01:12 +" + client + " +resident@qvorum\\.test +CONNECT");
        assertThat(rows.get(1)).matches("2020-03-10 18:03:05 +" + client
                + " +resident@qvorum\\.test +REQUEST +POST +/payments/online +502 +5012 ms");
        assertThat(rows.get(2)).matches("2020-03-10 18:05:00 +" + client + " +resident@qvorum\\.test +DISCONNECT");
        assertThat(output).containsPattern("TIME +CLIENT +USER +TYPE +METHOD +PATH +STATUS +DURATION");
    }

    @Test
    void periodIncludesBothEnds(CapturedOutput output) {
        request("2020-03-10T17:59:59.999", null, null, "/before", 200, 1);
        request("2020-03-10T18:00:00", null, null, "/first", 200, 1);
        request("2020-03-10T18:10:59.999", null, null, "/last", 200, 1);
        request("2020-03-10T18:11:00", null, null, "/after", 200, 1);

        console.execute("history " + PERIOD);

        assertThat(output).contains("2 events", "/first", "/last").doesNotContain("/before", "/after");
    }

    @Test
    void oneMinuteIsAValidPeriod(CapturedOutput output) {
        request("2020-03-10T18:00:30", null, null, "/only", 200, 1);

        console.execute("history 2020-03-10 18:00 2020-03-10 18:00");

        assertThat(output).contains("1 event" + System.lineSeparator());
    }

    @Test
    void onlyTheChosenClientIsShown(CapturedOutput output) {
        request("2020-03-10T18:01:00", client, residentId, "/mine", 200, 1);
        request("2020-03-10T18:02:00", otherClient, residentId, "/other", 200, 1);
        request("2020-03-10T18:03:00", null, null, "/anonymous", 401, 1);

        console.execute("history " + PERIOD + " " + client);

        assertThat(output).contains("1 event", "/mine").doesNotContain("/other", "/anonymous");
    }

    @Test
    void deletedAccountIsShownByItsNumber(CapturedOutput output) {
        request("2020-03-10T18:01:00", client, DELETED_USER, "/me", 200, 1);

        console.execute("history " + PERIOD);

        assertThat(output).contains("user " + DELETED_USER);
    }

    @Test
    void screenShowsTheLast200AndTheFileHasAll(CapturedOutput output) throws Exception {
        LocalDateTime start = LocalDateTime.parse("2020-03-10T18:00:00");
        for (int second = 0; second < 205; second++) {
            request(start.plusSeconds(second).toString(), client, residentId, "/path-" + second + "-", 200, 1);
        }

        console.execute("history " + PERIOD);

        assertThat(output).contains("205 events", "/path-5-", "/path-204-",
                        "Showing the last 200 of 205 events. Use export for all.")
                .doesNotContain("/path-4-");
        assertThat(rowsWith(output, client)).hasSize(200);

        console.execute("export " + PERIOD + " " + file);

        assertThat(output).contains("205 records saved to " + file.toAbsolutePath());
        assertThat(Files.readString(file).lines()).hasSize(206);
    }

    @Test
    void exactly200EventsAreShownWithoutTheNote(CapturedOutput output) {
        LocalDateTime start = LocalDateTime.parse("2020-03-10T18:00:00");
        for (int second = 0; second < 200; second++) {
            request(start.plusSeconds(second).toString(), client, residentId, "/path", 200, 1);
        }

        console.execute("history " + PERIOD);

        assertThat(output).contains("200 events").doesNotContain("Showing the last");
    }

    @Test
    void fileHasTheSameColumnsForTheChosenClient(CapturedOutput output) throws Exception {
        connection("2020-03-10T18:01:12", client, residentId, "CONNECT");
        request("2020-03-10T18:03:05", client, residentId, "/a;b", 502, 5012);
        request("2020-03-10T18:04:00", otherClient, residentId, "/other", 200, 1);

        console.execute("export " + PERIOD + " " + client + " " + file);

        assertThat(output).contains("2 records saved to " + file.toAbsolutePath());
        assertThat(Files.readString(file)).isEqualTo(HEADER
                + "2020-03-10 18:01:12;" + client + ";resident@qvorum.test;CONNECT;;;;\r\n"
                + "2020-03-10 18:03:05;" + client + ";resident@qvorum.test;REQUEST;POST;\"/a;b\";502;5012\r\n");
    }

    @Test
    void emptyPeriodIsNotAnError(CapturedOutput output) throws Exception {
        console.execute("history " + PERIOD);
        console.execute("export " + PERIOD + " " + file);

        assertThat(output).contains("0 events", "0 records saved to").doesNotContain("TIME");
        assertThat(Files.readString(file)).isEqualTo(HEADER);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "2020-02-30 18:00 2020-03-10 18:10",
            "10.03.2020 18:00 2020-03-10 18:10",
            "2020-03-10 18:00 2020-03-10 24:00",
            "2020-03-10 8:00 2020-03-10 18:10"})
    void wrongDatesAreRefused(String period, CapturedOutput output) {
        console.execute("history " + period);
        console.execute("export " + period + " " + file);

        assertThat(output.toString().split("Invalid date format", -1)).hasSize(3);
        assertThat(file).doesNotExist();
    }

    @Test
    void reversedPeriodIsRefused(CapturedOutput output) {
        console.execute("history 2020-03-10 18:10 2020-03-10 18:00");
        console.execute("export 2020-03-10 18:10 2020-03-10 18:00 " + file);

        assertThat(output.toString().split("The period is invalid\\.", -1)).hasSize(3);
        assertThat(file).doesNotExist();
    }

    @Test
    void incompleteCommandsShowHowToUseThem(CapturedOutput output) {
        console.execute("history");
        console.execute("export " + PERIOD);

        assertThat(output).contains("Usage: history", "Usage: export");
    }

    @Test
    void existingFileIsNotOverwritten(CapturedOutput output) throws Exception {
        Files.writeString(file, "important");

        console.execute("export " + PERIOD + " " + file);

        assertThat(output).contains("The file already exists: " + file.toAbsolutePath());
        assertThat(Files.readString(file)).isEqualTo("important");
    }

    @Test
    void fileThatCannotBeWrittenIsReported(CapturedOutput output) {
        console.execute("export " + PERIOD + " target/missing-folder/history.csv");
        console.execute("export " + PERIOD + " target/bad\0name.csv");

        assertThat(output).contains("The file cannot be written: target/missing-folder/history.csv",
                "The file cannot be written: target/bad");
    }

    @Test
    void onlyCsvFilesAreWritten(CapturedOutput output) {
        console.execute("export " + PERIOD + " target/history.txt");

        assertThat(output).contains("The file name must end in .csv");
        assertThat(Path.of("target/history.txt")).doesNotExist();
    }

    @Test
    void refusedRequestIsInTheHistoryWhileStopped(CapturedOutput output) throws Exception {
        String path = "/refused/" + UUID.randomUUID();
        DateTimeFormatter minute = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
        console.execute("stop");
        mvc.perform(get(path));

        console.execute("history " + minute.format(LocalDateTime.now().minusMinutes(1)) + " "
                + minute.format(LocalDateTime.now()));

        assertThat(output).containsPattern("REQUEST +GET +" + path + " +503 +\\d+ ms");
    }

    private static List<String> rowsWith(CapturedOutput output, String text) {
        return output.toString().lines().filter(line -> line.contains(text)).map(String::strip).toList();
    }

    private void request(String time, String clientId, Long userId, String path, int status, int durationMs) {
        jdbc.update("""
                INSERT INTO request_logs (client_id, user_id, event_type, method, path, status, duration_ms, occurred_at)
                VALUES (?, ?, 'REQUEST', 'POST', ?, ?, ?, ?)
                """, clientId, userId, path, status, durationMs, LocalDateTime.parse(time));
    }

    private void connection(String time, String clientId, Long userId, String type) {
        jdbc.update("INSERT INTO request_logs (client_id, user_id, event_type, occurred_at) VALUES (?, ?, ?, ?)",
                clientId, userId, type, LocalDateTime.parse(time));
    }
}
