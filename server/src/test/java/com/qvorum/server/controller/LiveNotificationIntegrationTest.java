package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.monitoring.ExpiredSessions;
import com.qvorum.server.monitoring.ServerState;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.JwtService;
import com.qvorum.server.service.community.NotificationService;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class LiveNotificationIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String QUEUE = "/user/queue/notifications";

    @LocalServerPort
    int port;

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Autowired
    NotificationService notificationService;

    @Autowired
    ClientRegistry clientRegistry;

    @Autowired
    ExpiredSessions expiredSessions;

    @Autowired
    ServerState serverState;

    @Autowired
    JwtService jwtService;

    @Autowired
    SimpUserRegistry subscribedUsers;

    @Autowired
    TransactionTemplate transactionTemplate;

    private final List<LiveClient> clients = new ArrayList<>();
    private User user;
    private User otherUser;

    @BeforeEach
    void createTwoUsers() {
        user = createUser(false);
        otherUser = createUser(false);
    }

    @AfterEach
    void closeConnections() throws Exception {
        serverState.start();
        for (LiveClient client : clients) {
            client.close();
        }
    }

    @Test
    void everyConnectionOfTheOwnerReceivesTheNotificationAndNobodyElse() throws Exception {
        LiveClient firstTab = subscribe(user, login(user));
        LiveClient secondTab = subscribe(user, login(user));
        LiveClient stranger = subscribe(otherUser, login(otherUser));

        notificationService.send(user.getId(), NotificationType.NEW_VOTE, "New vote", "Vote now", 5L);

        String frame = firstTab.nextFrame();
        assertThat(frame).startsWith("MESSAGE");
        String body = frame.substring(frame.indexOf("\n\n") + 2, frame.indexOf('\0'));
        assertThat((String) JsonPath.read(body, "$.type")).isEqualTo("NEW_VOTE");
        assertThat((String) JsonPath.read(body, "$.title")).isEqualTo("New vote");
        assertThat((int) JsonPath.read(body, "$.referenceId")).isEqualTo(5);
        assertThat((String) JsonPath.read(body, "$.createdAt")).endsWith("Z");
        assertThat((boolean) JsonPath.read(body, "$.read")).isFalse();
        assertThat(secondTab.nextFrame()).contains("New vote");
        assertThat(stranger.nextFrameWithin(500)).isNull();
    }

    @Test
    void notificationIsNotSentWhenItsTransactionIsUndone() throws Exception {
        LiveClient client = subscribe(user, login(user));

        transactionTemplate.executeWithoutResult(transaction -> {
            notificationService.send(user.getId(), NotificationType.NEW_VOTE, "Undone", "Message", null);
            transaction.setRollbackOnly();
        });
        notificationService.send(user.getId(), NotificationType.NEW_VOTE, "Saved", "Message", null);

        assertThat(client.nextFrame()).contains("Saved");
        assertThat(client.nextFrameWithin(300)).isNull();
    }

    @Test
    void connectionNeedsAValidTokenAndAChangedPassword() throws Exception {
        User newUser = createUser(true);
        String temporaryPasswordToken = login(newUser);

        assertThatThrownBy(() -> LiveClient.connect(port, "wrong")).hasStackTraceContaining("401");
        assertThatThrownBy(() -> LiveClient.connect(port, temporaryPasswordToken)).hasStackTraceContaining("403");
    }

    @Test
    void logoutClosesTheConnection() throws Exception {
        String token = login(user);
        LiveClient client = subscribe(user, token);

        mvc.perform(post("/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        assertThat(client.waitForCloseCode()).isEqualTo(1008);
    }

    @Test
    void passwordChangeClosesOnlyTheConnectionsOfOtherSessions() throws Exception {
        String currentToken = login(user);
        LiveClient current = subscribe(user, currentToken);
        LiveClient other = subscribe(user, login(user));

        mvc.perform(put("/me/password").header("Authorization", "Bearer " + currentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"Different456\"}"))
                .andExpect(status().isNoContent());

        assertThat(other.waitForCloseCode()).isEqualTo(1008);
        assertThat(current.isOpen()).isTrue();
    }

    @Test
    void forcedDisconnectClosesTheConnectionWith4001() throws Exception {
        String token = login(user);
        LiveClient client = subscribe(user, token);

        clientRegistry.forceDisconnect(jwtService.parse(token).clientId());

        assertThat(client.waitForCloseCode()).isEqualTo(4001);
    }

    @Test
    void expiredSessionClosesTheConnectionWith1008() throws Exception {
        LiveClient client = subscribe(user, login(user));

        expiredSessions.end(Instant.now().plus(Duration.ofHours(13)));

        assertThat(client.waitForCloseCode()).isEqualTo(1008);
    }

    @Test
    void stoppingTheServerClosesEveryConnectionWith1001() throws Exception {
        LiveClient client = subscribe(user, login(user));
        LiveClient otherClient = subscribe(otherUser, login(otherUser));

        serverState.stop();

        assertThat(client.waitForCloseCode()).isEqualTo(1001);
        assertThat(otherClient.waitForCloseCode()).isEqualTo(1001);
    }

    @Test
    void connectionIsRefusedWhileStoppedAndWorksAfterStart() throws Exception {
        String token = login(user);

        serverState.stop();
        assertThatThrownBy(() -> LiveClient.connect(port, token)).hasStackTraceContaining("503");
        serverState.start();

        LiveClient client = subscribe(user, token);
        notificationService.send(user.getId(), NotificationType.NEW_VOTE, "After start", "Message", null);
        assertThat(client.nextFrame()).contains("After start");
    }

    @Test
    void clientsCannotSendMessagesToOtherUsers() throws Exception {
        LiveClient victim = subscribe(otherUser, login(otherUser));
        LiveClient attacker = connect(login(user));

        attacker.send("SEND\ndestination:/user/" + otherUser.getId() + "/queue/notifications\n\nfake");

        assertThat(attacker.nextFrame()).startsWith("ERROR");
        assertThat(victim.nextFrameWithin(300)).isNull();
    }

    @Test
    void clientsCannotListenToOtherQueues() throws Exception {
        LiveClient attacker = connect(login(user));

        attacker.subscribe("/queue/**");

        assertThat(attacker.nextFrame()).startsWith("ERROR");
    }

    private User createUser(boolean temporaryPassword) {
        User created = new User("Test", "User", UUID.randomUUID() + "@qvorum.test",
                passwordEncoder.encode(PASSWORD), Set.of(Role.RESIDENT));
        if (!temporaryPassword) {
            created.changePassword(created.getPasswordHash());
        }
        return userRepository.save(created);
    }

    private LiveClient connect(String token) throws Exception {
        LiveClient client = LiveClient.connect(port, token);
        clients.add(client);
        return client;
    }

    private LiveClient subscribe(User subscriber, String token) throws Exception {
        int before = subscriptionsOf(subscriber);
        LiveClient client = connect(token);
        client.subscribe(QUEUE);
        for (int attempt = 0; attempt < 100 && subscriptionsOf(subscriber) == before; attempt++) {
            Thread.sleep(50);
        }
        Thread.sleep(200);
        return client;
    }

    private int subscriptionsOf(User subscriber) {
        return subscribedUsers.findSubscriptions(subscription ->
                subscription.getSession().getUser().getName().equals(subscriber.getId().toString())).size();
    }

    private String login(User account) throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + account.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
