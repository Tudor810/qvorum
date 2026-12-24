package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.mockito.ArgumentMatchers;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class UserIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String PHONE = "0722 123 456";
    private static final Pattern TEMPORARY_PASSWORD = Pattern.compile("Temporary password: (\\S{12})\\n");

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    AssociationRepository associationRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Autowired
    JdbcTemplate jdbc;

    @MockitoBean
    EmailService emailService;

    @MockitoBean
    SmsService smsService;

    private final String email = randomEmail();
    private Long associationId;
    private Long otherAssociationId;
    private Long apartment1;
    private Long apartment2;
    private String administrator;
    private String otherAdministrator;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createAdministrator();
        User otherAdministratorUser = createAdministrator();
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        apartment1 = createApartment(associationId, "1");
        apartment2 = createApartment(associationId, "2");
        administrator = login(administratorUser.getEmail(), PASSWORD);
        otherAdministrator = login(otherAdministratorUser.getEmail(), PASSWORD);
    }

    @Test
    void createdResidentLogsInWithTheEmailedPasswordAndMustChangeIt() throws Exception {
        create(email, "RESIDENT", apartment1)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.firstName").value("Ana"))
                .andExpect(jsonPath("$.lastName").value("Pop"))
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.phone").value(PHONE))
                .andExpect(jsonPath("$.roles", contains("RESIDENT")))
                .andExpect(jsonPath("$.associationId").value(associationId))
                .andExpect(jsonPath("$.apartmentId").value(apartment1))
                .andExpect(jsonPath("$.mustChangePassword").value(true))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
        verifyNoInteractions(smsService);

        String temporaryPassword = sentPassword(email);
        String token = login(email, temporaryPassword);
        send(get("/me"), token, null, null).andExpect(status().isForbidden());
        send(put("/me/password"), token, null, "{\"currentPassword\":\"" + temporaryPassword
                + "\",\"newPassword\":\"" + PASSWORD + "\"}").andExpect(status().isNoContent());
        send(get("/me"), token, null, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(false));
    }

    @Test
    void presidentWithAnApartmentIsAlsoAResident() throws Exception {
        Long id = createAndGetId(email, "PRESIDENT", apartment1);

        list("").andExpect(jsonPath("$[0].roles", containsInAnyOrder("PRESIDENT", "RESIDENT")));
        edit(id, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.roles", contains("PRESIDENT")))
                .andExpect(jsonPath("$.apartmentId").isEmpty());
        edit(id, apartment2).andExpect(status().isOk())
                .andExpect(jsonPath("$.roles", containsInAnyOrder("PRESIDENT", "RESIDENT")))
                .andExpect(jsonPath("$.apartmentId").value(apartment2));
    }

    @Test
    void presidentWithoutAnApartmentIsOnlyPresident() throws Exception {
        create(email, "PRESIDENT", null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.roles", contains("PRESIDENT")))
                .andExpect(jsonPath("$.apartmentId").isEmpty());
    }

    @Test
    void listStartsWithThePresidentThenFollowsTheApartmentsAndCanBeFiltered() throws Exception {
        Long apartment10 = createApartment(associationId, "10");
        Long inTen = createAndGetId(randomEmail(), "RESIDENT", apartment10);
        Long inTwo = createAndGetId(randomEmail(), "RESIDENT", apartment2);
        Long president = createAndGetId(randomEmail(), "PRESIDENT", null);

        list("").andExpect(status().isOk()).andExpect(jsonPath("$[*].id",
                contains(president.intValue(), inTwo.intValue(), inTen.intValue())));
        list("?role=RESIDENT").andExpect(jsonPath("$[*].id", contains(inTwo.intValue(), inTen.intValue())));
        list("?role=PRESIDENT").andExpect(jsonPath("$[*].id", contains(president.intValue())));
        list("?role=ADMINISTRATOR").andExpect(jsonPath("$.length()").value(0));
        list("?role=OTHER").andExpect(status().isBadRequest());
    }

    @Test
    void usedEmailGets409InAnyCase() throws Exception {
        create(email, "RESIDENT", apartment1).andExpect(status().isCreated());

        create(email.toUpperCase(), "RESIDENT", apartment2)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This email is already used."));
    }

    @Test
    void occupiedApartmentGets409() throws Exception {
        create(email, "RESIDENT", apartment1).andExpect(status().isCreated());
        Long second = createAndGetId(randomEmail(), "RESIDENT", apartment2);

        create(randomEmail(), "RESIDENT", apartment1)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The apartment already has an account."));
        edit(second, apartment1).andExpect(status().isConflict());
        edit(second, apartment2).andExpect(status().isOk());
    }

    @Test
    void secondPresidentGets409() throws Exception {
        create(email, "PRESIDENT", null).andExpect(status().isCreated());

        create(randomEmail(), "PRESIDENT", apartment1)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The association already has a president."));
    }

    @Test
    void residentNeedsAnApartmentOfTheSelectedAssociation() throws Exception {
        Long foreign = createApartment(otherAssociationId, "1");
        Long id = createAndGetId(email, "RESIDENT", apartment1);

        create(randomEmail(), "RESIDENT", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose an apartment."));
        create(randomEmail(), "RESIDENT", foreign)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose an apartment of this association."));
        edit(id, null).andExpect(status().isBadRequest());
        edit(id, foreign).andExpect(status().isBadRequest());
    }

    @Test
    void administratorAccountCannotBeCreatedHere() throws Exception {
        create(email, "ADMINISTRATOR", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose the role resident or president."));
    }

    @Test
    void failedWelcomeEmailLeavesNoAccount() throws Exception {
        failEmailsTo(email);

        create(email, "RESIDENT", apartment1).andExpect(status().isBadGateway());
        list("").andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void editChangesTheDetailsButNotTheEmail() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);

        send(put("/users/" + id), administrator, associationId,
                "{\"firstName\":\" Ioana \",\"lastName\":\"Marin\",\"phone\":\"+40733111222\",\"apartmentId\":"
                        + apartment2 + ",\"email\":\"x@y.ro\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Ioana"))
                .andExpect(jsonPath("$.lastName").value("Marin"))
                .andExpect(jsonPath("$.phone").value("+40733111222"))
                .andExpect(jsonPath("$.apartmentId").value(apartment2))
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void passwordResetEmailsANewOneAndEndsTheSessions() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        String firstPassword = sentPassword(email);
        String token = login(email, firstPassword);

        changeCredentials(id, null, true).andExpect(status().isNoContent());

        send(get("/auth/me"), token, null, null).andExpect(status().isUnauthorized());
        String newPassword = sentPassword(email);
        assertThat(newPassword).isNotEqualTo(firstPassword);
        tryLogin(email, firstPassword).andExpect(status().isUnauthorized());
        tryLogin(email, newPassword)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.mustChangePassword").value(true));
        verify(smsService).send(eq(PHONE), anyString());
        verify(smsService, never()).send(any(), ArgumentMatchers.contains(newPassword));
    }

    @Test
    void changedEmailIsAnnouncedAtBothAddressesAndEndsTheSessions() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        String password = sentPassword(email);
        String token = login(email, password);
        String newEmail = randomEmail();

        changeCredentials(id, newEmail, false).andExpect(status().isNoContent());

        verify(emailService).send(eq(email), eq("Your Qvorum login details were changed"),
                ArgumentMatchers.contains(newEmail));
        verify(emailService).send(eq(newEmail), eq("Your Qvorum login details were changed"),
                ArgumentMatchers.contains(newEmail));
        verify(smsService).send(eq(PHONE), anyString());
        send(get("/auth/me"), token, null, null).andExpect(status().isUnauthorized());
        tryLogin(email, password).andExpect(status().isUnauthorized());
        tryLogin(newEmail, password).andExpect(status().isOk());
    }

    @Test
    void newPasswordGoesOnlyToTheNewEmail() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        String newEmail = randomEmail();

        changeCredentials(id, newEmail, true).andExpect(status().isNoContent());

        String newPassword = sentPassword(newEmail);
        verify(emailService, never()).send(eq(email), any(), ArgumentMatchers.contains(newPassword));
        tryLogin(newEmail, newPassword).andExpect(status().isOk());
    }

    @Test
    void failedAnnouncementUndoesTheChangeAndKeepsTheSession() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        String password = sentPassword(email);
        String token = login(email, password);
        String newEmail = randomEmail();
        failEmailsTo(newEmail);

        changeCredentials(id, newEmail, true).andExpect(status().isBadGateway());

        send(get("/auth/me"), token, null, null).andExpect(status().isOk());
        tryLogin(email, password).andExpect(status().isOk());
        verifyNoInteractions(smsService);
    }

    @Test
    void invalidCredentialsChangeIsRefused() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        String used = randomEmail();
        createAndGetId(used, "RESIDENT", apartment2);

        changeCredentials(id, null, false)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Enter a new email or reset the password."));
        changeCredentials(id, email.toUpperCase(), false)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The account already has this email."));
        changeCredentials(id, used, false)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This email is already used."));
        changeCredentials(id, "wrong", false)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.newEmail").value("Enter a valid email address."));
        send(put("/users/" + id + "/credentials"), administrator, associationId, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.resetPassword").value("Choose whether to reset the password."));
    }

    @Test
    void deletedAccountLosesAccessButTheApartmentKeepsItsData() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        String token = login(email, sentPassword(email));
        jdbc.update("INSERT INTO occupancy_declarations (apartment_id, occupants, valid_from) "
                + "VALUES (?, 3, '2026-01-01')", apartment1);
        jdbc.update("INSERT INTO notifications (user_id, type, title, message) "
                + "VALUES (?, 'DUE_DATE', 'Test', 'Test')", id);

        remove(id).andExpect(status().isNoContent());

        send(get("/auth/me"), token, null, null).andExpect(status().isUnauthorized());
        list("").andExpect(jsonPath("$.length()").value(0));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM occupancy_declarations WHERE apartment_id = ?",
                Integer.class, apartment1)).isEqualTo(1);
        remove(id).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Account not found."));
        create(email, "RESIDENT", apartment1).andExpect(status().isCreated());
    }

    @Test
    void missingFieldsGet400() throws Exception {
        send(post("/users"), administrator, associationId, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.firstName").value("Enter the first name."))
                .andExpect(jsonPath("$.fields.lastName").value("Enter the last name."))
                .andExpect(jsonPath("$.fields.email").value("Enter the email address."))
                .andExpect(jsonPath("$.fields.phone").value("Enter the phone number."))
                .andExpect(jsonPath("$.fields.role").value("Choose a role."));
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        send(put("/users/" + id), administrator, associationId, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.phone").value("Enter the phone number."));
    }

    @ParameterizedTest
    @CsvSource({
        "email, wrong, Enter a valid email address.",
        "phone, 12, Enter a valid phone number."
    })
    void invalidFieldGets400(String field, String value, String message) throws Exception {
        String body = body(email, "RESIDENT", apartment1)
                .replaceAll("\"" + field + "\":\"[^\"]*\"", "\"" + field + "\":\"" + value + "\"");

        send(post("/users"), administrator, associationId, body)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields." + field).value(message));
    }

    @Test
    void anotherAssociationsAccountsCannotBeReached() throws Exception {
        Long id = createAndGetId(email, "RESIDENT", apartment1);
        String details = "{\"firstName\":\"A\",\"lastName\":\"B\",\"phone\":\"" + PHONE + "\",\"apartmentId\":null}";
        String credentials = "{\"newEmail\":null,\"resetPassword\":true}";

        send(put("/users/" + id), otherAdministrator, otherAssociationId, details).andExpect(status().isNotFound());
        send(put("/users/" + id + "/credentials"), otherAdministrator, otherAssociationId, credentials)
                .andExpect(status().isNotFound());
        send(delete("/users/" + id), otherAdministrator, otherAssociationId, null).andExpect(status().isNotFound());
        send(get("/users"), otherAdministrator, otherAssociationId, null)
                .andExpect(jsonPath("$.length()").value(0));
        send(get("/users"), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(post("/users"), otherAdministrator, associationId, body(randomEmail(), "RESIDENT", apartment2))
                .andExpect(status().isForbidden());
        send(get("/users"), administrator, null, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
    }

    @Test
    void administratorsOwnAccountCannotBeDeletedHere() throws Exception {
        Long ownId = jdbc.queryForObject(
                "SELECT administrator_id FROM associations WHERE id = ?", Long.class, associationId);

        remove(ownId).andExpect(status().isNotFound());
    }

    @Test
    void onlyAdministratorsHaveAccess() throws Exception {
        Long id = createAndGetId(email, "PRESIDENT", apartment1);
        jdbc.update("UPDATE users SET must_change_password = FALSE WHERE id = ?", id);
        String president = login(email, sentPassword(email));

        send(get("/users"), president, null, null).andExpect(status().isForbidden());
        send(post("/users"), president, null, body(randomEmail(), "RESIDENT", apartment2))
                .andExpect(status().isForbidden());
        send(delete("/users/" + id), president, null, null).andExpect(status().isForbidden());
        send(put("/users/" + id + "/credentials"), president, null, "{\"newEmail\":null,\"resetPassword\":true}")
                .andExpect(status().isForbidden());
        mvc.perform(get("/users")).andExpect(status().isUnauthorized());
        mvc.perform(post("/users")).andExpect(status().isUnauthorized());
        mvc.perform(put("/users/" + id)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/users/" + id)).andExpect(status().isUnauthorized());
    }

    @Test
    void simultaneousRequestsCannotBreakTheUniqueRules() throws Exception {
        assertThat(statusesOfThreeAtOnce(() -> create(randomEmail(), "PRESIDENT", null)))
                .containsExactlyInAnyOrder(201, 409, 409);
        assertThat(statusesOfThreeAtOnce(() -> create(randomEmail(), "RESIDENT", apartment1)))
                .containsExactlyInAnyOrder(201, 409, 409);
    }

    private static List<Integer> statusesOfThreeAtOnce(Callable<ResultActions> request) throws Exception {
        List<Future<Integer>> answers = new ArrayList<>();
        try (ExecutorService threads = Executors.newFixedThreadPool(3)) {
            for (int i = 0; i < 3; i++) {
                answers.add(threads.submit(() -> request.call().andReturn().getResponse().getStatus()));
            }
        }
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> answer : answers) {
            statuses.add(answer.get());
        }
        return statuses;
    }

    private void failEmailsTo(String address) {
        doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "The email could not be sent. Please try again later."))
                .when(emailService).send(eq(address), anyString(), anyString());
    }

    private String sentPassword(String address) {
        ArgumentCaptor<String> bodies = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).send(eq(address), any(), bodies.capture());
        return bodies.getAllValues().stream()
                .map(TEMPORARY_PASSWORD::matcher)
                .filter(Matcher::find)
                .map(password -> password.group(1))
                .toList().getLast();
    }

    private ResultActions list(String query) throws Exception {
        return send(get("/users" + query), administrator, associationId, null);
    }

    private ResultActions create(String address, String role, Long apartmentId) throws Exception {
        return send(post("/users"), administrator, associationId, body(address, role, apartmentId));
    }

    private Long createAndGetId(String address, String role, Long apartmentId) throws Exception {
        String answer = create(address, role, apartmentId).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(answer, "$.id")).longValue();
    }

    private ResultActions edit(Long id, Long apartmentId) throws Exception {
        return send(put("/users/" + id), administrator, associationId,
                "{\"firstName\":\"Ana\",\"lastName\":\"Pop\",\"phone\":\"" + PHONE
                        + "\",\"apartmentId\":" + apartmentId + "}");
    }

    private ResultActions changeCredentials(Long id, String newEmail, boolean resetPassword) throws Exception {
        String quotedEmail = newEmail == null ? "null" : "\"" + newEmail + "\"";
        return send(put("/users/" + id + "/credentials"), administrator, associationId,
                "{\"newEmail\":" + quotedEmail + ",\"resetPassword\":" + resetPassword + "}");
    }

    private ResultActions remove(Long id) throws Exception {
        return send(delete("/users/" + id), administrator, associationId, null);
    }

    private ResultActions send(
            MockHttpServletRequestBuilder request, String token, Long selectedAssociation, String body)
            throws Exception {
        request.header("Authorization", "Bearer " + token);
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(request);
    }

    private static String body(String address, String role, Long apartmentId) {
        return "{\"firstName\":\" Ana \",\"lastName\":\"Pop\",\"email\":\"" + address + "\",\"phone\":\"" + PHONE
                + "\",\"role\":\"" + role + "\",\"apartmentId\":" + apartmentId + "}";
    }

    private static String randomEmail() {
        return UUID.randomUUID() + "@qvorum.test";
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private Long createApartment(Long apartmentAssociationId, String number) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                apartmentAssociationId);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "SELECT association_id, id, ?, 0, 50, 0.5 FROM staircases WHERE association_id = ? RETURNING id",
                Long.class, number, apartmentAssociationId);
    }

    private User createAdministrator() {
        User user = new User("Test", "Admin", randomEmail(), "", Set.of(Role.ADMINISTRATOR));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        return userRepository.save(user);
    }

    private ResultActions tryLogin(String address, String password) throws Exception {
        return mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + address + "\",\"password\":\"" + password + "\"}"));
    }

    private String login(String address, String password) throws Exception {
        String answer = tryLogin(address, password).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(answer, "$.token");
    }
}
