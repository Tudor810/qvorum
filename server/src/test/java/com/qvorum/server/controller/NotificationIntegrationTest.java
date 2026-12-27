package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.service.community.NotificationService;
import java.time.Duration;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class NotificationIntegrationTest {

    private static final String PASSWORD = "Current123";

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Autowired
    NotificationService notificationService;

    private Long userId;
    private Long otherUserId;
    private String token;
    private String otherToken;

    @BeforeEach
    void createTwoUsers() throws Exception {
        User user = createUser();
        User otherUser = createUser();
        userId = user.getId();
        otherUserId = otherUser.getId();
        token = login(user.getEmail());
        otherToken = login(otherUser.getEmail());
    }

    @Test
    void newUserHasAnEmptyList() throws Exception {
        list(token, "").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void listShowsOnlyMyNotificationsNewestFirst() throws Exception {
        notificationService.send(userId, NotificationType.NEW_VOTE, "First", "Message", 5L);
        notificationService.send(otherUserId, NotificationType.DUE_DATE, "Not mine", "Message", null);
        notificationService.send(userId, NotificationType.DEADLINE, "Second", "Message", null);

        list(token, "")
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].title").value("Second"))
                .andExpect(jsonPath("$[0].referenceId").hasJsonPath())
                .andExpect(jsonPath("$[0].referenceId").isEmpty())
                .andExpect(jsonPath("$[1].title").value("First"))
                .andExpect(jsonPath("$[1].type").value("NEW_VOTE"))
                .andExpect(jsonPath("$[1].message").value("Message"))
                .andExpect(jsonPath("$[1].referenceId").value(5))
                .andExpect(jsonPath("$[1].read").value(false));
    }

    @Test
    void creationTimeIsSentInUtc() throws Exception {
        notificationService.send(userId, NotificationType.NEW_VOTE, "Vote", "Message", null);

        String body = list(token, "").andReturn().getResponse().getContentAsString();
        String createdAt = JsonPath.read(body, "$[0].createdAt");

        assertThat(createdAt).endsWith("Z");
        assertThat(Duration.between(Instant.parse(createdAt), Instant.now()).abs()).isLessThan(Duration.ofMinutes(1));
    }

    @Test
    void markingOneAsReadLeavesTheOthersUnread() throws Exception {
        notificationService.send(userId, NotificationType.NEW_VOTE, "First", "Message", null);
        notificationService.send(userId, NotificationType.NEW_VOTE, "Second", "Message", null);
        int secondId = newestId(token);

        markRead(token, String.valueOf(secondId)).andExpect(status().isNoContent());
        markRead(token, String.valueOf(secondId)).andExpect(status().isNoContent());

        list(token, "")
                .andExpect(jsonPath("$[0].read").value(true))
                .andExpect(jsonPath("$[1].read").value(false));
        list(token, "?unreadOnly=true")
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("First"));
    }

    @Test
    void anotherUsersNotificationGets404AndStaysUnread() throws Exception {
        notificationService.send(otherUserId, NotificationType.NEW_VOTE, "Not mine", "Message", null);

        markRead(token, String.valueOf(newestId(otherToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Notification not found."));

        list(otherToken, "").andExpect(jsonPath("$[0].read").value(false));
    }

    @Test
    void unknownNotificationGets404() throws Exception {
        markRead(token, "999999").andExpect(status().isNotFound());
    }

    @Test
    void invalidValuesInTheAddressGet400() throws Exception {
        markRead(token, "abc").andExpect(status().isBadRequest());
        list(token, "?unreadOnly=maybe").andExpect(status().isBadRequest());
    }

    @Test
    void markingAllAsReadAffectsOnlyMyNotifications() throws Exception {
        notificationService.send(userId, NotificationType.NEW_VOTE, "First", "Message", null);
        notificationService.send(userId, NotificationType.NEW_VOTE, "Second", "Message", null);
        notificationService.send(otherUserId, NotificationType.NEW_VOTE, "Not mine", "Message", null);

        mvc.perform(put("/notifications/read-all").header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        list(token, "?unreadOnly=true").andExpect(jsonPath("$.length()").value(0));
        list(token, "").andExpect(jsonPath("$.length()").value(2));
        list(otherToken, "?unreadOnly=true").andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get("/notifications")).andExpect(status().isUnauthorized());
        mvc.perform(put("/notifications/1/read")).andExpect(status().isUnauthorized());
        mvc.perform(put("/notifications/read-all")).andExpect(status().isUnauthorized());
    }

    @Test
    void tokenInTheAddressIsNotAcceptedOutsideLiveUpdates() throws Exception {
        mvc.perform(get("/notifications").param("token", token)).andExpect(status().isUnauthorized());
    }

    private User createUser() {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(Role.RESIDENT));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        return userRepository.save(user);
    }

    private int newestId(String userToken) throws Exception {
        return JsonPath.read(list(userToken, "").andReturn().getResponse().getContentAsString(), "$[0].id");
    }

    private ResultActions list(String userToken, String query) throws Exception {
        return mvc.perform(get("/notifications" + query).header("Authorization", "Bearer " + userToken));
    }

    private ResultActions markRead(String userToken, String id) throws Exception {
        return mvc.perform(put("/notifications/" + id + "/read").header("Authorization", "Bearer " + userToken));
    }

    private String login(String email) throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
