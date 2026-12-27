package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class VoteManagementIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String YES_OR_NO = "\"Yes\", \"No\"";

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

    @Autowired
    TransactionTemplate transactionTemplate;

    private final Instant tomorrow = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
    private Long associationId;
    private Long otherAssociationId;
    private Long apartmentId;
    private String administrator;
    private String otherAdministrator;
    private String resident;
    private String president;
    private String otherResident;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, null, Set.of(Role.ADMINISTRATOR));
        User otherAdministratorUser = createUser(null, null, Set.of(Role.ADMINISTRATOR));
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        apartmentId = createApartment(associationId, "1");
        resident = login(createUser(associationId, apartmentId, Set.of(Role.RESIDENT)));
        president = login(createUser(associationId, null, Set.of(Role.PRESIDENT)));
        createApartment(associationId, "2");
        otherResident = login(createUser(
                otherAssociationId, createApartment(otherAssociationId, "1"), Set.of(Role.RESIDENT)));
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
    }

    @Test
    void createdVoteIsReturnedAndResidentsCanVote() throws Exception {
        String answer = create(body(" New lift ", "\" Yes \", \"No\", \"Later\"", tomorrow, 50))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.title").value("New lift"))
                .andExpect(jsonPath("$.description").value("Which one?"))
                .andExpect(jsonPath("$.options[*].text", contains("Yes", "No", "Later")))
                .andExpect(jsonPath("$.options[0].id").isNumber())
                .andExpect(jsonPath("$.deadline").value(tomorrow.toString()))
                .andExpect(jsonPath("$.validationThreshold").value(50))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.myOptionId").isEmpty())
                .andReturn().getResponse().getContentAsString();

        int voteId = JsonPath.read(answer, "$.id");
        send(get("/votes"), resident, null, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(voteId))
                .andExpect(jsonPath("$[0].options[*].text", contains("Yes", "No", "Later")));
        cast(resident, voteId, JsonPath.<Integer>read(answer, "$.options[1].id")).andExpect(status().isCreated());
        results(voteId).andExpect(jsonPath("$.options[1].ballots").value(1))
                .andExpect(jsonPath("$.thresholdMet").value(true));
    }

    @Test
    void onlyTheResidentsOfTheBuildingAreNotified() throws Exception {
        String presidentInTheBuilding = login(createUser(associationId, createApartment(associationId, "3"),
                Set.of(Role.PRESIDENT, Role.RESIDENT)));

        int voteId = createAndGetId();

        for (String token : List.of(resident, presidentInTheBuilding)) {
            notifications(token)
                    .andExpect(jsonPath("$.length()").value(1))
                    .andExpect(jsonPath("$[0].type").value("NEW_VOTE"))
                    .andExpect(jsonPath("$[0].title").value("New lift"))
                    .andExpect(jsonPath("$[0].message").value("Which one?"))
                    .andExpect(jsonPath("$[0].referenceId").value(voteId));
        }
        notifications(president).andExpect(jsonPath("$.length()").value(0));
        notifications(otherResident).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void deadlineMustBeInTheFuture() throws Exception {
        create(body("New lift", YES_OR_NO, Instant.now().minusSeconds(1), 50))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The deadline must be in the future."));
        notifications(resident).andExpect(jsonPath("$.length()").value(0));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "''              | Add at least 2 options.",
        "\"Yes\"         | Add at least 2 options.",
        "\"Yes\", \" yes \" | Each option must be different."
    })
    void wrongOptionsGet400(String options, String message) throws Exception {
        create(body("New lift", options, tomorrow, 50))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(message));
    }

    @Test
    void invalidFieldsGet400() throws Exception {
        create("{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.title").value("Enter a title."))
                .andExpect(jsonPath("$.fields.description").value("Enter a description."))
                .andExpect(jsonPath("$.fields.options").value("Add at least 2 options."))
                .andExpect(jsonPath("$.fields.deadline").value("Choose a deadline."))
                .andExpect(jsonPath("$.fields.validationThreshold").value("Enter the validation threshold."));
        create(body("t".repeat(151), "\"Yes\", \" \", \"" + "o".repeat(151) + "\"", tomorrow, 101))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.title").value("Use at most 150 characters."))
                .andExpect(jsonPath("$.fields['options[1]']").value("Enter the option."))
                .andExpect(jsonPath("$.fields['options[2]']").value("Use at most 150 characters."))
                .andExpect(jsonPath("$.fields.validationThreshold")
                        .value("Choose a threshold between 1 and 100."));
        create(body("New lift", YES_OR_NO, tomorrow, 0)).andExpect(status().isBadRequest());
        create(body("New lift", YES_OR_NO, tomorrow, 100)).andExpect(status().isCreated());
    }

    @Test
    void closedVoteWaitsForApprovalAndAcceptsNoBallots() throws Exception {
        int voteId = createAndGetId();
        int option = firstOption(voteId);

        close(voteId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(voteId))
                .andExpect(jsonPath("$.status").value("CLOSED"))
                .andExpect(jsonPath("$.options.length()").value(2));

        Map<String, Object> request = jdbc.queryForMap("SELECT * FROM approval_requests WHERE vote_id = ?", voteId);
        assertThat(request).containsEntry("type", "VOTE_RESULT").containsEntry("status", "PENDING")
                .containsEntry("association_id", associationId).containsEntry("reason", null)
                .containsEntry("decided_at", null);
        cast(resident, voteId, option)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The vote is closed."));
    }

    @Test
    void voteCanBeClosedAfterItsDeadline() throws Exception {
        int voteId = createAndGetId();
        jdbc.update("UPDATE votes SET deadline = NOW() - INTERVAL '2 days' WHERE id = ?", voteId);

        close(voteId).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"));
    }

    @Test
    void closedOrDecidedVoteGets409() throws Exception {
        int voteId = createAndGetId();
        close(voteId).andExpect(status().isOk());

        for (String status : List.of("CLOSED", "APPROVED", "REJECTED")) {
            jdbc.update("UPDATE votes SET status = ? WHERE id = ?", status, voteId);
            close(voteId)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("The vote is already closed."));
        }
        assertThat(countApprovalRequests(voteId)).isEqualTo(1);
    }

    @Test
    void resultStaysTheSameWhenApartmentsChangeAfterClosing() throws Exception {
        int voteId = createAndGetId();
        cast(resident, voteId, firstOption(voteId)).andExpect(status().isCreated());
        Long removed = createApartment(associationId, "4");
        results(voteId).andExpect(jsonPath("$.eligible").value(3));

        close(voteId).andExpect(status().isOk());
        send(delete("/apartments/" + removed), administrator, associationId, null).andExpect(status().isNoContent());
        createApartment(associationId, "5");
        createApartment(associationId, "6");

        results(voteId)
                .andExpect(jsonPath("$.eligible").value(3))
                .andExpect(jsonPath("$.ballots").value(1))
                .andExpect(jsonPath("$.turnout").value(33.3))
                .andExpect(jsonPath("$.thresholdMet").value(false))
                .andExpect(jsonPath("$.status").value("CLOSED"));
        send(delete("/apartments/" + apartmentId), administrator, associationId, null)
                .andExpect(status().isConflict());
    }

    @Test
    void finishedDemoVoteKeepsItsResult() {
        assertThat(jdbc.queryForObject(
                "SELECT eligible_apartments FROM votes WHERE title = 'Replacing the intercom'", Integer.class))
                .isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM votes WHERE title = 'Repainting the staircase' "
                + "AND eligible_apartments IS NULL", Integer.class)).isEqualTo(1);
    }

    @Test
    void ballotSentWhileTheVoteIsClosingIsRefused() throws Exception {
        int voteId = createAndGetId();
        int option = firstOption(voteId);
        try (ExecutorService threads = Executors.newSingleThreadExecutor()) {
            Future<Integer> ballot = transactionTemplate.execute(transaction -> {
                jdbc.queryForObject("SELECT id FROM votes WHERE id = ? FOR UPDATE", Integer.class, voteId);
                Future<Integer> sent = threads.submit(() -> statusOf(cast(resident, voteId, option)));
                waitFor(Duration.ofSeconds(1));
                jdbc.update("UPDATE votes SET status = 'CLOSED' WHERE id = ?", voteId);
                return sent;
            });
            assertThat(ballot.get()).isEqualTo(409);
        }
        results(voteId).andExpect(jsonPath("$.ballots").value(0));
    }

    @Test
    void closingTwiceAtOnceCreatesOneRequest() throws Exception {
        int voteId = createAndGetId();
        Callable<Integer> closing = () -> statusOf(close(voteId));
        try (ExecutorService threads = Executors.newFixedThreadPool(3)) {
            List<Future<Integer>> answers = threads.invokeAll(List.of(closing, closing, closing));
            assertThat(List.of(answers.get(0).get(), answers.get(1).get(), answers.get(2).get()))
                    .containsExactlyInAnyOrder(200, 409, 409);
        }
        assertThat(countApprovalRequests(voteId)).isEqualTo(1);
    }

    @Test
    void anotherAssociationsVoteCannotBeClosed() throws Exception {
        int voteId = createAndGetId();

        send(post("/votes/" + voteId + "/close"), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Vote not found."));
        send(post("/votes/" + voteId + "/close"), otherAdministrator, associationId, null)
                .andExpect(status().isForbidden());
        send(post("/votes"), otherAdministrator, associationId, body("New lift", YES_OR_NO, tomorrow, 50))
                .andExpect(status().isForbidden());
        close(999999).andExpect(status().isNotFound());
        send(post("/votes"), administrator, null, body("New lift", YES_OR_NO, tomorrow, 50))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
    }

    @Test
    void onlyAdministratorsCreateAndCloseVotes() throws Exception {
        int voteId = createAndGetId();

        for (String token : List.of(resident, president)) {
            send(post("/votes"), token, null, body("New lift", YES_OR_NO, tomorrow, 50))
                    .andExpect(status().isForbidden());
            send(post("/votes/" + voteId + "/close"), token, null, null).andExpect(status().isForbidden());
        }
        mvc.perform(post("/votes")).andExpect(status().isUnauthorized());
        mvc.perform(post("/votes/" + voteId + "/close")).andExpect(status().isUnauthorized());
    }

    private static void waitFor(Duration duration) {
        try {
            Thread.sleep(duration);
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    private static int statusOf(ResultActions answer) {
        return answer.andReturn().getResponse().getStatus();
    }

    private static String body(String title, String options, Instant deadline, int threshold) {
        return "{\"title\":\"" + title + "\",\"description\":\" Which one? \",\"options\":[" + options
                + "],\"deadline\":\"" + deadline + "\",\"validationThreshold\":" + threshold + "}";
    }

    private ResultActions create(String body) throws Exception {
        return send(post("/votes"), administrator, associationId, body);
    }

    private int createAndGetId() throws Exception {
        return JsonPath.read(create(body("New lift", YES_OR_NO, tomorrow, 50)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private ResultActions close(int voteId) throws Exception {
        return send(post("/votes/" + voteId + "/close"), administrator, associationId, null);
    }

    private ResultActions cast(String token, int voteId, int optionId) throws Exception {
        return send(post("/votes/" + voteId + "/ballots"), token, null, "{\"optionId\":" + optionId + "}");
    }

    private ResultActions results(int voteId) throws Exception {
        return send(get("/votes/" + voteId + "/results"), administrator, associationId, null);
    }

    private ResultActions notifications(String token) throws Exception {
        return send(get("/notifications"), token, null, null);
    }

    private int firstOption(int voteId) {
        return jdbc.queryForObject("SELECT MIN(id) FROM vote_options WHERE vote_id = ?", Integer.class, voteId);
    }

    private int countApprovalRequests(int voteId) {
        return jdbc.queryForObject(
                "SELECT COUNT(*) FROM approval_requests WHERE vote_id = ?", Integer.class, voteId);
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String token, Long selectedAssociation,
            String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(request);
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

    private User createUser(Long userAssociationId, Long userApartmentId, Set<Role> roles) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", roles);
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ?, apartment_id = ? WHERE id = ?",
                userAssociationId, userApartmentId, user.getId());
        return user;
    }

    private String login(User user) throws Exception {
        String answer = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(answer, "$.token");
    }
}
