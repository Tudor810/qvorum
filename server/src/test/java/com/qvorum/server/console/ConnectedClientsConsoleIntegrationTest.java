package com.qvorum.server.console;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.model.RequestEventType;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.monitoring.ClientRegistry.ClientInfo;
import com.qvorum.server.monitoring.ExpiredSessions;
import com.qvorum.server.monitoring.ServerState;
import com.qvorum.server.repository.RequestLogRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.JwtService;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
@ExtendWith(OutputCaptureExtension.class)
class ConnectedClientsConsoleIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
    private static final String PHONE = "okhttp/4.12.0";

    @Autowired
    MockMvc mvc;

    @Autowired
    AdminConsole console;

    @Autowired
    ClientRegistry clientRegistry;

    @Autowired
    ExpiredSessions expiredSessions;

    @Autowired
    ServerState serverState;

    @Autowired
    JwtService jwtService;

    @Autowired
    UserRepository userRepository;

    @Autowired
    RequestLogRepository requestLogRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @MockitoBean
    EmailService emailService;

    private User user;

    @BeforeEach
    void startWithoutClients() {
        clientRegistry.list().forEach(client -> clientRegistry.disconnect(client.id()));
        user = createUser(Set.of(Role.RESIDENT));
    }

    @AfterEach
    void startServer() {
        serverState.start();
    }

    @Test
    void emptyListShowsOnlyTheCount(CapturedOutput output) {
        console.execute("clients");

        assertThat(output).contains("0 connected clients").doesNotContain("CLIENT ID");
    }

    @Test
    void tableShowsEveryColumnOldestFirst(CapturedOutput output) throws Exception {
        User president = createUser(Set.of(Role.PRESIDENT, Role.RESIDENT));
        String webId = clientId(login(user, BROWSER, "192.168.1.20"));
        String phoneId = clientId(login(president, PHONE, "192.168.1.35"));

        console.execute("clients");

        String time = "\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d";
        assertThat(output)
                .contains("2 connected clients")
                .containsPattern("CLIENT ID +USER +ROLE +APP +IP ADDRESS +CONNECTED SINCE +LAST SEEN")
                .containsPattern(webId + " +" + user.getEmail() + " +RESIDENT +WEB +192\\.168\\.1\\.20 +"
                        + time + " +" + time)
                .containsPattern(phoneId + " +" + president.getEmail()
                        + " +PRESIDENT, RESIDENT +MOBILE +192\\.168\\.1\\.35 +" + time + " +" + time);
        assertThat(output.toString().indexOf(webId)).isLessThan(output.toString().indexOf(phoneId));
    }

    @Test
    void oneClientIsCountedInTheSingularAlsoWhileStopped(CapturedOutput output) throws Exception {
        login(user, BROWSER, "192.168.1.20");
        console.execute("stop");

        console.execute("clients");

        assertThat(output).contains("1 connected client" + System.lineSeparator()).contains(user.getEmail());
    }

    @Test
    void changedEmailAndRolesAreShownAfterTheNextRequest() throws Exception {
        String token = login(user, BROWSER, "192.168.1.20");
        String newEmail = UUID.randomUUID() + "@qvorum.test";
        mvc.perform(put("/me/credentials").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"" + PASSWORD + "\",\"newEmail\":\"" + newEmail
                                + "\",\"newPassword\":null}"))
                .andExpect(status().is2xxSuccessful());

        me(token).andExpect(status().isOk());

        assertThat(clientRegistry.list()).singleElement().satisfies(client -> {
            assertThat(client.email()).isEqualTo(newEmail);
            assertThat(client.roles()).containsExactly(Role.RESIDENT);
            assertThat(client.device().address()).isEqualTo("192.168.1.20");
            assertThat(client.lastSeenAt()).isAfter(client.connectedAt());
        });
    }

    @Test
    void disconnectEndsOnlyTheChosenSession(CapturedOutput output) throws Exception {
        String phone = login(user, PHONE, "192.168.1.35");
        String laptop = login(user, BROWSER, "192.168.1.20");

        console.execute("disconnect " + clientId(phone));

        assertThat(output).contains("Disconnected " + user.getEmail() + ".");
        me(phone).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Your session was closed by the administrator."));
        me(laptop).andExpect(status().isOk());
        assertThat(clientRegistry.list()).extracting(ClientInfo::id).containsExactly(clientId(laptop));
        me(login(user, PHONE, "192.168.1.35")).andExpect(status().isOk());
    }

    @Test
    void unknownAndAlreadyDisconnectedClientsAreReported(CapturedOutput output) throws Exception {
        String id = clientId(login(user, PHONE, "192.168.1.35"));

        console.execute("disconnect abc");
        console.execute("disconnect " + id);
        console.execute("disconnect " + id);

        assertThat(output).contains("Unknown client: abc").contains("Unknown client: " + id);
    }

    @Test
    void disconnectWithoutAnIdShowsHowToUseIt(CapturedOutput output) throws Exception {
        login(user, PHONE, "192.168.1.35");

        console.execute("disconnect");

        assertThat(output).contains("Usage: disconnect <client id>");
        assertThat(clientRegistry.list()).hasSize(1);
    }

    @Test
    void sessionIsRemovedOnlyAfterItsTokenExpires() throws Exception {
        String token = login(user, BROWSER, "192.168.1.20");

        expiredSessions.end(Instant.now().plus(Duration.ofHours(12)).minusSeconds(60));
        assertThat(clientRegistry.list()).hasSize(1);

        expiredSessions.end(Instant.now().plus(Duration.ofHours(12)).plusSeconds(1));
        assertThat(clientRegistry.list()).isEmpty();
        assertThat(clientRegistry.wasClosedByAdministrator(clientId(token))).isFalse();
        assertThat(requestLogRepository.findAll())
                .filteredOn(entry -> clientId(token).equals(entry.getClientId()))
                .extracting(entry -> entry.getEventType())
                .containsExactly(RequestEventType.CONNECT, RequestEventType.DISCONNECT);
    }

    @Test
    void columnsAreAsWideAsTheirLongestCell() {
        String table = TextTable.format(List.of(List.of("A", "B", "C"), List.of("long", "x", "y")));

        assertThat(table.lines()).containsExactly("A     B  C", "long  x  y");
    }

    private User createUser(Set<Role> roles) {
        User created = new User("Test", "User", UUID.randomUUID() + "@qvorum.test",
                passwordEncoder.encode(PASSWORD), roles);
        created.changePassword(created.getPasswordHash());
        return userRepository.save(created);
    }

    private String clientId(String token) {
        return jwtService.parse(token).clientId();
    }

    private ResultActions me(String token) throws Exception {
        return mvc.perform(get("/auth/me").header("Authorization", "Bearer " + token));
    }

    private String login(User account, String userAgent, String address) throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .header("User-Agent", userAgent)
                        .with(request -> {
                            request.setRemoteAddr(address);
                            return request;
                        })
                        .content("{\"email\":\"" + account.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
