package com.qvorum.server.console;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.monitoring.ServerState;
import com.qvorum.server.repository.RequestLogRepository;
import com.qvorum.server.security.JwtService;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
@ExtendWith(OutputCaptureExtension.class)
class ServerStateConsoleIntegrationTest {

    private static final String STOPPED_MESSAGE = "The server is temporarily stopped.";
    private static final String LOGIN_BODY = "{\"email\":\"resident@qvorum.test\",\"password\":\"Test1234!\"}";

    @Autowired
    MockMvc mvc;

    @Autowired
    AdminConsole console;

    @Autowired
    ServerState serverState;

    @Autowired
    ClientRegistry clientRegistry;

    @Autowired
    JwtService jwtService;

    @Autowired
    RequestLogRepository requestLogRepository;

    @AfterEach
    void startAgain() {
        serverState.start();
    }

    @Test
    void consoleDoesNotReadTheKeyboardInTests() {
        assertThat(Thread.getAllStackTraces().keySet())
                .noneMatch(thread -> thread.getName().equals("admin-console"));
    }

    @Test
    void stopAndStartConfirmTheChange(CapturedOutput output) {
        console.execute("stop");
        assertThat(output).contains("The server is stopped.");
        assertThat(serverState.isRunning()).isFalse();

        console.execute("start");
        assertThat(output).contains("The server is running.");
        assertThat(serverState.isRunning()).isTrue();
    }

    @Test
    void secondStopSaysItIsAlreadyStopped(CapturedOutput output) {
        console.execute("stop");
        console.execute("stop");

        assertThat(output).contains("The server is already stopped.");
        assertThat(serverState.isRunning()).isFalse();
    }

    @Test
    void startOfARunningServerSaysItIsAlreadyRunning(CapturedOutput output) {
        console.execute("start");

        assertThat(output).contains("The server is already running.");
        assertThat(serverState.isRunning()).isTrue();
    }

    @Test
    void statusShowsStateUptimeClientsAndRequests(CapturedOutput output) throws Exception {
        login();

        console.execute("status");

        assertThat(output)
                .contains("State: RUNNING")
                .containsPattern("Uptime: \\d+ (s|min|h)")
                .contains("Connected clients: " + clientRegistry.list().size())
                .contains("Requests served: " + serverState.getRequestsServed());
        assertThat(clientRegistry.list()).isNotEmpty();
        assertThat(serverState.getRequestsServed()).isPositive();
    }

    @Test
    void statusWorksWhileStopped(CapturedOutput output) {
        console.execute("stop");
        console.execute("status");

        assertThat(output).contains("State: STOPPED");
    }

    @Test
    void uptimeIsShownInHoursMinutesOrSeconds() {
        assertThat(AdminConsole.format(Duration.ofSeconds(59))).isEqualTo("59 s");
        assertThat(AdminConsole.format(Duration.ofSeconds(60))).isEqualTo("1 min");
        assertThat(AdminConsole.format(Duration.ofMinutes(59))).isEqualTo("59 min");
        assertThat(AdminConsole.format(Duration.ofMinutes(135))).isEqualTo("2 h 15 min");
        assertThat(AdminConsole.format(Duration.ofHours(50))).isEqualTo("50 h 0 min");
    }

    @Test
    void everyRequestIsRefusedWhileStopped() throws Exception {
        String token = login();
        console.execute("stop");

        expectStopped(get("/auth/me").header("Authorization", "Bearer " + token));
        expectStopped(get("/auth/me"));
        expectStopped(get("/auth/me").header("Authorization", "Bearer wrong"));
        expectStopped(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content(LOGIN_BODY));
        expectStopped(post("/auth/logout").header("Authorization", "Bearer " + token));
        expectStopped(get("/photos/any.jpg"));
        expectStopped(get("/does-not-exist"));
    }

    @Test
    void sameSessionWorksAfterStart() throws Exception {
        String token = login();
        int clients = clientRegistry.list().size();

        console.execute("stop");
        assertThat(clientRegistry.list()).hasSize(clients);
        console.execute("start");

        mvc.perform(get("/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
    }

    @Test
    void sessionClosedByTheAdministratorWhileStoppedStaysClosed() throws Exception {
        String token = login();

        console.execute("stop");
        console.execute("disconnect " + jwtService.parse(token).clientId());
        console.execute("start");

        mvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Your session was closed by the administrator."));
    }

    @Test
    void browserCanReadTheRefusalFromAnotherAddress() throws Exception {
        console.execute("stop");

        mvc.perform(options("/auth/me")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk());
        mvc.perform(get("/auth/me").header("Origin", "http://localhost:5173"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }

    @Test
    void onlyAcceptedRequestsAreCounted() throws Exception {
        long before = serverState.getRequestsServed();

        mvc.perform(get("/auth/me")).andExpect(status().isUnauthorized());
        assertThat(serverState.getRequestsServed()).isEqualTo(before + 1);

        mvc.perform(options("/auth/me"));
        console.execute("stop");
        mvc.perform(get("/auth/me")).andExpect(status().isServiceUnavailable());
        assertThat(serverState.getRequestsServed()).isEqualTo(before + 1);
    }

    @Test
    void refusedRequestsAreKeptInTheHistory() throws Exception {
        String path = "/refused/" + UUID.randomUUID();
        console.execute("stop");

        mvc.perform(get(path)).andExpect(status().isServiceUnavailable());

        assertThat(requestLogRepository.findAll())
                .filteredOn(entry -> path.equals(entry.getPath()))
                .singleElement()
                .satisfies(entry -> assertThat(entry.getStatus()).isEqualTo(503));
    }

    private void expectStopped(RequestBuilder request) throws Exception {
        mvc.perform(request)
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value(STOPPED_MESSAGE));
    }

    private String login() throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content(LOGIN_BODY))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
