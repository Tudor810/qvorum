package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.monitoring.ClientRegistry;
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
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.invocation.InvocationOnMock;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class SimultaneousChangesIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String NEW_PASSWORD = "Different456";

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    AssociationRepository associationRepository;

    @Autowired
    ClientRegistry clientRegistry;

    @Autowired
    JdbcTemplate jdbc;

    @MockitoSpyBean
    PasswordEncoder passwordEncoder;

    @MockitoBean
    EmailService emailService;

    private final ExecutorService threads = Executors.newCachedThreadPool();
    private final AtomicReference<Future<Integer>> secondRequest = new AtomicReference<>();
    private Long associationId;
    private Long apartmentId;
    private User residentUser;
    private String administrator;
    private String resident;

    @BeforeEach
    void createResident() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        apartmentId = createApartment(associationId, "1");
        residentUser = createUser(associationId, apartmentId, Role.RESIDENT);
        administrator = login(administratorUser);
        resident = login(residentUser);
    }

    @AfterEach
    void stopThreads() {
        threads.shutdownNow();
    }

    @Test
    void passwordChangeKeepsTheAdministratorsChangeMadeMeanwhile() throws Exception {
        String details = "{\"firstName\":\"Changed\",\"lastName\":\"Name\",\"phone\":\"0722123456\",\"apartmentId\":"
                + apartmentId + "}";
        duringPasswordCheck(() -> send(put("/users/" + residentUser.getId()), administrator, associationId, details));

        assertThat(changePassword()).isEqualTo(204);

        assertThat(secondRequest.get().get()).isEqualTo(200);
        assertThat(jdbc.queryForObject(
                "SELECT first_name FROM users WHERE id = ?", String.class, residentUser.getId())).isEqualTo("Changed");
        assertThat(tryLogin(residentUser.getEmail(), NEW_PASSWORD)).isEqualTo(200);
    }

    @Test
    void accountDeletedDuringAPasswordChangeCausesNoError() throws Exception {
        duringPasswordCheck(() -> send(delete("/users/" + residentUser.getId()), administrator, associationId, null));

        assertThat(changePassword()).isIn(204, 404);
        assertThat(secondRequest.get().get()).isEqualTo(204);
    }

    @Test
    void loginWithTheOldPasswordDuringAPasswordChangeIsRefused() throws Exception {
        doAnswer(login -> {
            Object correct = login.callRealMethod();
            if (secondRequest.get() == null) {
                secondRequest.set(threads.submit(this::changePassword));
                secondRequest.get().get();
            }
            return correct;
        }).when(passwordEncoder).matches(eq(PASSWORD), anyString());

        assertThat(tryLogin(residentUser.getEmail(), PASSWORD)).isEqualTo(401);

        assertThat(secondRequest.get().get()).isEqualTo(204);
        assertThat(clientRegistry.list()).filteredOn(client -> client.userId().equals(residentUser.getId()))
                .hasSize(1);
        assertThat(send(get("/me"), resident, null, null)).isEqualTo(200);
    }

    @Test
    void apartmentIsNotDeletedWhileItsAccountIsCreated() throws Exception {
        Long newApartment = createApartment(associationId, "2");
        String email = randomEmail();
        duringEmailTo(email, () -> send(delete("/apartments/" + newApartment), administrator, associationId, null));

        assertThat(createAccount(administrator, associationId, email, newApartment)).isEqualTo(201);

        assertThat(secondRequest.get().get()).isEqualTo(409);
        assertThat(userRepository.findByApartmentId(newApartment)).isPresent();
    }

    @Test
    void sameEmailInAnotherCaseIsRefusedAlsoAtTheSameTime() throws Exception {
        User otherAdministrator = createUser(null, null, Role.ADMINISTRATOR);
        Long otherAssociation = createAssociation(otherAdministrator);
        String otherToken = login(otherAdministrator);
        Long firstApartment = createApartment(associationId, "2");
        Long secondApartment = createApartment(otherAssociation, "1");
        String email = randomEmail();
        duringEmailTo(email, () ->
                createAccount(otherToken, otherAssociation, email.toUpperCase(), secondApartment));

        assertThat(createAccount(administrator, associationId, email, firstApartment)).isEqualTo(201);

        assertThat(secondRequest.get().get()).isEqualTo(409);
    }

    @Test
    void valuesThatDifferOnlyByFormAreSavedOnceAlsoAtTheSameTime() throws Exception {
        String digits = String.valueOf(ThreadLocalRandom.current().nextInt(100_000_000, 999_999_999));
        for (String round : List.of("0", "1", "2")) {
            String code = digits + round;
            assertThat(together(
                    () -> send(post("/associations"), administrator, null, associationBody(code)),
                    () -> send(post("/associations"), administrator, null, associationBody("RO" + code))))
                    .containsExactlyInAnyOrder(201, 409);
            String number = "7a" + round;
            String serial = digits + "-x" + round;
            assertThat(together(
                    () -> addApartment(number, digits + "-1" + round),
                    () -> addApartment(number.toUpperCase(), digits + "-2" + round)))
                    .containsExactlyInAnyOrder(201, 409);
            String otherNumber = "8" + round;
            String anotherNumber = "9" + round;
            assertThat(together(
                    () -> addApartment(otherNumber, serial),
                    () -> addApartment(anotherNumber, serial.toUpperCase())))
                    .containsExactlyInAnyOrder(201, 409);
        }
    }

    @Test
    void manyIdenticalRegistrationsAtOnceCauseNoError() throws Exception {
        String email = randomEmail();
        String code = "RO" + ThreadLocalRandom.current().nextInt(100_000_000, 999_999_999);
        String body = "{\"administrator\":{\"firstName\":\"A\",\"lastName\":\"B\",\"email\":\"" + email
                + "\",\"phone\":\"0722123456\",\"password\":\"" + PASSWORD + "\"},\"association\":"
                + associationBody(code) + "}";
        Callable<Integer> register = () -> send(post("/auth/register"), null, null, body);

        assertThat(together(register, register, register, register)).containsOnly(201);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email = ?", Integer.class, email))
                .isEqualTo(1);
    }

    @Test
    void loginIgnoresTheCaseOfTheEmail() throws Exception {
        assertThat(tryLogin(residentUser.getEmail().toUpperCase(), PASSWORD)).isEqualTo(200);
        assertThat(tryLogin(residentUser.getEmail().toUpperCase(), "Wrong1234")).isEqualTo(401);
    }

    private void duringPasswordCheck(Callable<Integer> request) {
        doAnswer(check -> {
            startSecond(request);
            return check.callRealMethod();
        }).when(passwordEncoder).matches(eq(PASSWORD), anyString());
    }

    private void duringEmailTo(String address, Callable<Integer> request) {
        doAnswer((InvocationOnMock email) -> {
            startSecond(request);
            return null;
        }).when(emailService).send(eq(address), anyString(), anyString());
    }

    private void startSecond(Callable<Integer> request) throws Exception {
        if (secondRequest.get() == null) {
            secondRequest.set(threads.submit(request));
            try {
                secondRequest.get().get(1, TimeUnit.SECONDS);
            } catch (TimeoutException waitingForTheFirstRequest) {
                assertThat(secondRequest.get().isDone()).isFalse();
            }
        }
    }

    @SafeVarargs
    private List<Integer> together(Callable<Integer>... requests) throws Exception {
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> answer : threads.invokeAll(List.of(requests))) {
            statuses.add(answer.get());
        }
        return statuses;
    }

    private int changePassword() throws Exception {
        return send(put("/me/password"), resident, null, "{\"currentPassword\":\"" + PASSWORD
                + "\",\"newPassword\":\"" + NEW_PASSWORD + "\"}");
    }

    private int createAccount(String token, Long selectedAssociation, String email, Long accountApartment)
            throws Exception {
        return send(post("/users"), token, selectedAssociation, "{\"firstName\":\"A\",\"lastName\":\"B\",\"email\":\""
                + email + "\",\"phone\":\"0722123456\",\"role\":\"RESIDENT\",\"apartmentId\":" + accountApartment + "}");
    }

    private int addApartment(String number, String serialNumber) throws Exception {
        Long staircaseId = jdbc.queryForObject(
                "SELECT MIN(id) FROM staircases WHERE association_id = ?", Long.class, associationId);
        return send(post("/apartments"), administrator, associationId, "{\"staircaseId\":" + staircaseId
                + ",\"number\":\"" + number + "\",\"floor\":1,\"area\":50,\"share\":0.1,\"meters\":"
                + "[{\"type\":\"GAS\",\"serialNumber\":\"" + serialNumber + "\"}]}");
    }

    private static String associationBody(String fiscalCode) {
        return "{\"name\":\"Test\",\"address\":\"Test\",\"fiscalCode\":\"" + fiscalCode
                + "\",\"iban\":\"RO49AAAA1B31007593840000\",\"dueDay\":20,\"readingStartDay\":1,\"readingEndDay\":5,"
                + "\"penaltyRate\":0.2,\"graceDays\":30,\"approvalThreshold\":0,\"staircases\":[\"A\"]}";
    }

    private int send(MockHttpServletRequestBuilder request, String token, Long selectedAssociation, String body)
            throws Exception {
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(request).andReturn().getResponse().getStatus();
    }

    private static String randomEmail() {
        return UUID.randomUUID() + "@qvorum.test";
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private Long createApartment(Long apartmentAssociation, String number) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                apartmentAssociation);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "SELECT association_id, id, ?, 0, 50, 0.5 FROM staircases WHERE association_id = ? RETURNING id",
                Long.class, number, apartmentAssociation);
    }

    private User createUser(Long userAssociation, Long userApartment, Role role) {
        User user = new User("Test", "User", randomEmail(), "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ?, apartment_id = ? WHERE id = ?",
                userAssociation, userApartment, user.getId());
        return user;
    }

    private int tryLogin(String email, String password) throws Exception {
        return send(post("/auth/login"), null, null,
                "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}");
    }

    private String login(User user) throws Exception {
        String answer = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(answer, "$.token");
    }
}
