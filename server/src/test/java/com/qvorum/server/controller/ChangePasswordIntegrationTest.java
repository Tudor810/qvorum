package com.qvorum.server.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.UserRepository;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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
class ChangePasswordIntegrationTest {

    private static final String TEMPORARY_PASSWORD = "Temporary1";
    private static final String NEW_PASSWORD = "MyOwnPassword2";

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    private String email;

    @BeforeEach
    void createUserWithTemporaryPassword() {
        email = UUID.randomUUID() + "@qvorum.test";
        userRepository.save(new User("New", "User", email,
                passwordEncoder.encode(TEMPORARY_PASSWORD), Set.of(Role.ADMINISTRATOR)));
    }

    @Test
    void newPasswordReplacesTheTemporaryOne() throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        changePassword(token, TEMPORARY_PASSWORD, NEW_PASSWORD).andExpect(status().isNoContent());

        login(email, TEMPORARY_PASSWORD).andExpect(status().isUnauthorized());
        login(email, NEW_PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.mustChangePassword").value(false));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "Short1", "onlyletters", "1234567890"})
    void weakPasswordGets400(String weakPassword) throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        changePassword(token, TEMPORARY_PASSWORD, weakPassword)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Use at least 8 characters, with a letter and a digit."));
        login(email, TEMPORARY_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void passwordOver72BytesGets400() throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        for (String tooLong : new String[] {"a1" + "x".repeat(71), "a1" + "\u0103".repeat(36)}) {
            changePassword(token, TEMPORARY_PASSWORD, tooLong)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Use at most 72 characters."));
        }
        changePassword(token, TEMPORARY_PASSWORD, "a1" + "x".repeat(70)).andExpect(status().isNoContent());
    }

    @Test
    void samePasswordGets400AndTheAccountStaysBlocked() throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        changePassword(token, TEMPORARY_PASSWORD, TEMPORARY_PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The new password must be different from the current one."));
        getCurrentUser(token).andExpect(jsonPath("$.mustChangePassword").value(true));
    }

    @Test
    void passwordChangeEndsOnlyTheOtherSessionsOfTheSameUser() throws Exception {
        String currentSession = loginAndGetToken(email, TEMPORARY_PASSWORD);
        String otherSession = loginAndGetToken(email, TEMPORARY_PASSWORD);
        String anotherUser = loginAndGetToken("resident@qvorum.test", "Test1234!");

        changePassword(currentSession, "WrongPassword1", NEW_PASSWORD).andExpect(status().isUnauthorized());
        getCurrentUser(otherSession).andExpect(status().isOk());

        changePassword(currentSession, TEMPORARY_PASSWORD, NEW_PASSWORD).andExpect(status().isNoContent());

        getCurrentUser(otherSession).andExpect(status().isUnauthorized());
        getCurrentUser(currentSession).andExpect(status().isOk());
        getCurrentUser(anotherUser).andExpect(status().isOk());
    }

    @Test
    void missingFieldsGet400() throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        mvc.perform(put("/me/password").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.currentPassword").value("Enter your current password."))
                .andExpect(jsonPath("$.fields.newPassword").value("Enter a new password."));
    }

    @Test
    void wrongCurrentPasswordGets401() throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        changePassword(token, "WrongPassword1", NEW_PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Current password is wrong."));
        login(email, TEMPORARY_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void requestWithoutTokenGets401() throws Exception {
        mvc.perform(put("/me/password").contentType(MediaType.APPLICATION_JSON)
                        .content(passwordBody(TEMPORARY_PASSWORD, NEW_PASSWORD)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Please log in to continue."));
    }

    @Test
    void otherEndpointsAreBlockedUntilThePasswordIsChanged() throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        mvc.perform(get("/test/admin-only").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Change your temporary password first."));

        changePassword(token, TEMPORARY_PASSWORD, NEW_PASSWORD).andExpect(status().isNoContent());

        mvc.perform(get("/test/admin-only").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void currentUserAndLogoutWorkWithATemporaryPassword() throws Exception {
        String token = loginAndGetToken(email, TEMPORARY_PASSWORD);

        mvc.perform(get("/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(true));
        mvc.perform(post("/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
    }

    @Test
    void seededNewResidentHasATemporaryPassword() throws Exception {
        login("newresident@qvorum.test", "Test1234!")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.mustChangePassword").value(true))
                .andExpect(jsonPath("$.user.roles[0]").value("RESIDENT"))
                .andExpect(jsonPath("$.user.apartmentId").isNumber());
    }

    private ResultActions login(String userEmail, String password) throws Exception {
        return mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + userEmail + "\",\"password\":\"" + password + "\"}"));
    }

    private ResultActions getCurrentUser(String token) throws Exception {
        return mvc.perform(get("/auth/me").header("Authorization", "Bearer " + token));
    }

    private String loginAndGetToken(String userEmail, String password) throws Exception {
        String body = login(userEmail, password)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }

    private ResultActions changePassword(String token, String currentPassword, String newPassword) throws Exception {
        return mvc.perform(put("/me/password").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(passwordBody(currentPassword, newPassword)));
    }

    private static String passwordBody(String currentPassword, String newPassword) {
        return "{\"currentPassword\":\"" + currentPassword + "\",\"newPassword\":\"" + newPassword + "\"}";
    }
}
