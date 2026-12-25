package com.qvorum.server.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.integration.SmsService;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.UserRepository;
import java.util.List;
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
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class ProfileIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String NEW_PASSWORD = "Different456";
    private static final String PHONE = "+40 722 123 456";
    private static final String VALID_DETAILS =
            "{\"firstName\":\"Ana\",\"lastName\":\"Pop\",\"phone\":\"" + PHONE + "\"}";

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @MockitoBean
    EmailService emailService;

    @MockitoBean
    SmsService smsService;

    private String email;
    private String newEmail;
    private String token;

    @BeforeEach
    void createLoggedInUser() throws Exception {
        email = UUID.randomUUID() + "@qvorum.test";
        newEmail = UUID.randomUUID() + "@qvorum.test";
        User user = new User("Old", "Name", email, "", Set.of(Role.RESIDENT));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        token = loginAndGetToken(email, PASSWORD);
    }

    @Test
    void profileShowsTheLoggedInUserWithoutPasswordData() throws Exception {
        getProfile(token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.firstName").value("Old"))
                .andExpect(jsonPath("$.phone").isEmpty())
                .andExpect(jsonPath("$.roles[0]").value("RESIDENT"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @ParameterizedTest
    @ValueSource(strings = {"admin@qvorum.test", "resident@qvorum.test", "president@qvorum.test"})
    void everyRoleSeesItsOwnProfile(String roleEmail) throws Exception {
        getProfile(loginAndGetToken(roleEmail, "Test1234!"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(roleEmail));
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get("/me")).andExpect(status().isUnauthorized());
        mvc.perform(put("/me").contentType(MediaType.APPLICATION_JSON).content(VALID_DETAILS))
                .andExpect(status().isUnauthorized());
        mvc.perform(put("/me/credentials").contentType(MediaType.APPLICATION_JSON)
                        .content(credentialsBody(PASSWORD, null, NEW_PASSWORD)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void detailsAreTrimmedAndSaved() throws Exception {
        updateDetails("{\"firstName\":\"  Ana \",\"lastName\":\" Pop  \",\"phone\":\"" + PHONE + "\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Ana"))
                .andExpect(jsonPath("$.lastName").value("Pop"));

        getProfile(token)
                .andExpect(jsonPath("$.firstName").value("Ana"))
                .andExpect(jsonPath("$.lastName").value("Pop"))
                .andExpect(jsonPath("$.phone").value(PHONE));
    }

    @Test
    void phoneCannotBeRemoved() throws Exception {
        updateDetails(VALID_DETAILS).andExpect(status().isOk());

        updateDetails("{\"firstName\":\"Ana\",\"lastName\":\"Pop\",\"phone\":null}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.phone").value("Enter your phone number."));

        getProfile(token).andExpect(jsonPath("$.phone").value(PHONE));
    }

    @ParameterizedTest
    @ValueSource(strings = {"admin@qvorum.test", "resident@qvorum.test", "president@qvorum.test"})
    void testAccountsHaveAPhone(String testEmail) throws Exception {
        getProfile(loginAndGetToken(testEmail, "Test1234!")).andExpect(jsonPath("$.phone").isNotEmpty());
    }

    @Test
    void editingDetailsCannotChangeOtherFieldsOrOtherUsers() throws Exception {
        updateDetails("{\"id\":1,\"firstName\":\"Ana\",\"lastName\":\"Pop\",\"phone\":\"" + PHONE + "\","
                + "\"email\":\"" + newEmail + "\",\"roles\":[\"ADMINISTRATOR\"]}").andExpect(status().isOk());

        getProfile(token)
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.roles.length()").value(1))
                .andExpect(jsonPath("$.roles[0]").value("RESIDENT"));
        getProfile(loginAndGetToken("resident@qvorum.test", "Test1234!"))
                .andExpect(jsonPath("$.lastName").value("Popescu"));
    }

    @Test
    void blankNamesGet400() throws Exception {
        updateDetails("{\"firstName\":\" \",\"lastName\":null,\"phone\":null}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid data."))
                .andExpect(jsonPath("$.fields.firstName").value("Enter your first name."))
                .andExpect(jsonPath("$.fields.lastName").value("Enter your last name."));
    }

    @Test
    void namesOver100CharactersGet400() throws Exception {
        updateDetails("{\"firstName\":\"" + "a".repeat(101) + "\",\"lastName\":\"Pop\",\"phone\":null}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.firstName").value("Use at most 100 characters."));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "12345678", "1234567890123456", "0722abc456", "07 22 12 34 56 78 90 1"})
    void invalidPhoneGets400(String phone) throws Exception {
        updateDetails("{\"firstName\":\"Ana\",\"lastName\":\"Pop\",\"phone\":\"" + phone + "\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.phone").value("Enter a valid phone number."));
    }

    @Test
    void emailAndPasswordChangeTogetherAndBothEmailsAreNotified() throws Exception {
        updateDetails(VALID_DETAILS).andExpect(status().isOk());
        String otherSession = loginAndGetToken(email, PASSWORD);

        changeCredentials(PASSWORD, newEmail, NEW_PASSWORD).andExpect(status().isNoContent());

        for (String address : List.of(email, newEmail)) {
            verify(emailService).send(eq(address), anyString(), argThat(body ->
                    body.contains(newEmail) && !body.contains(PASSWORD) && !body.contains(NEW_PASSWORD)));
        }
        verify(smsService).send(eq(PHONE), argThat(text -> !text.contains(NEW_PASSWORD)));
        login(email, PASSWORD).andExpect(status().isUnauthorized());
        login(newEmail, NEW_PASSWORD).andExpect(status().isOk());
        getProfile(token).andExpect(status().isOk()).andExpect(jsonPath("$.email").value(newEmail));
        getProfile(otherSession).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyTheEmailChanges() throws Exception {
        changeCredentials(PASSWORD, newEmail, null).andExpect(status().isNoContent());

        login(newEmail, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void onlyThePasswordChangesAndNoSmsIsSentWithoutAPhone() throws Exception {
        changeCredentials(PASSWORD, null, NEW_PASSWORD).andExpect(status().isNoContent());

        login(email, NEW_PASSWORD).andExpect(status().isOk());
        verify(emailService).send(eq(email), anyString(), anyString());
        verifyNoInteractions(smsService);
    }

    @Test
    void wrongCurrentPasswordGets401() throws Exception {
        changeCredentials("Wrong1234", newEmail, NEW_PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Current password is wrong."));
        assertNothingChanged();
        verifyNoInteractions(emailService, smsService);
    }

    @ParameterizedTest
    @ValueSource(strings = {"resident@qvorum.test", "Resident@Qvorum.test"})
    void emailOfAnotherAccountGets409(String usedEmail) throws Exception {
        changeCredentials(PASSWORD, usedEmail, NEW_PASSWORD)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This email is already used."));
        assertNothingChanged();
        verifyNoInteractions(emailService, smsService);
    }

    @Test
    void missingChangesGet400() throws Exception {
        changeCredentials(PASSWORD, null, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Enter a new email or a new password."));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "ana", "ana@qvorum", "ana @qvorum.test"})
    void invalidEmailGets400(String invalidEmail) throws Exception {
        changeCredentials(PASSWORD, invalidEmail, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.newEmail").value("Enter a valid email address."));
    }

    @Test
    void currentEmailAndPasswordCannotBeReused() throws Exception {
        changeCredentials(PASSWORD, email.toUpperCase(), null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This is already your email."));
        changeCredentials(PASSWORD, null, PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The new password must be different from the current one."));
        changeCredentials(PASSWORD, null, "weak")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Use at least 8 characters, with a letter and a digit."));
        assertNothingChanged();
    }

    @Test
    void failedEmailUndoesTheChange() throws Exception {
        String otherSession = loginAndGetToken(email, PASSWORD);
        doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "The email could not be sent. Please try again later."))
                .when(emailService).send(any(), any(), any());

        changeCredentials(PASSWORD, newEmail, NEW_PASSWORD)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.message").value("The email could not be sent. Please try again later."));

        assertNothingChanged();
        getProfile(otherSession).andExpect(status().isOk());
    }

    @Test
    void failedSmsUndoesTheChange() throws Exception {
        updateDetails(VALID_DETAILS).andExpect(status().isOk());
        doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "The SMS could not be sent."))
                .when(smsService).send(any(), any());

        changeCredentials(PASSWORD, newEmail, NEW_PASSWORD).andExpect(status().isBadGateway());

        assertNothingChanged();
    }

    private void assertNothingChanged() throws Exception {
        login(email, PASSWORD).andExpect(status().isOk());
        login(newEmail, NEW_PASSWORD).andExpect(status().isUnauthorized());
        getProfile(token).andExpect(jsonPath("$.email").value(email));
    }

    private ResultActions getProfile(String userToken) throws Exception {
        return mvc.perform(get("/me").header("Authorization", "Bearer " + userToken));
    }

    private ResultActions updateDetails(String body) throws Exception {
        return mvc.perform(put("/me").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions changeCredentials(String currentPassword, String changedEmail, String newPassword)
            throws Exception {
        return mvc.perform(put("/me/credentials").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(credentialsBody(currentPassword, changedEmail, newPassword)));
    }

    private static String credentialsBody(String currentPassword, String changedEmail, String newPassword) {
        return "{\"currentPassword\":" + json(currentPassword) + ",\"newEmail\":" + json(changedEmail)
                + ",\"newPassword\":" + json(newPassword) + "}";
    }

    private static String json(String value) {
        return value == null ? "null" : "\"" + value + "\"";
    }

    private ResultActions login(String userEmail, String password) throws Exception {
        return mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + userEmail + "\",\"password\":\"" + password + "\"}"));
    }

    private String loginAndGetToken(String userEmail, String password) throws Exception {
        String body = login(userEmail, password)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
