package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class ApprovalIntegrationTest {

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
    void presidentSeesPendingRequestsWithTheResults() throws Exception {
        int voteId = createAndGetId();
        cast(resident, voteId, firstOption(voteId)).andExpect(status().isCreated());
        close(voteId).andExpect(status().isOk());
        int newer = createAndClose();

        String answer = approvals(president, null, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].voteResults.voteId", contains(newer, voteId)))
                .andExpect(jsonPath("$[1].id").value(requestOf(voteId)))
                .andExpect(jsonPath("$[1].type").value("VOTE_RESULT"))
                .andExpect(jsonPath("$[1].invoice").hasJsonPath())
                .andExpect(jsonPath("$[1].invoice").isEmpty())
                .andExpect(jsonPath("$[1].voteResults.eligible").value(2))
                .andExpect(jsonPath("$[1].voteResults.ballots").value(1))
                .andExpect(jsonPath("$[1].voteResults.thresholdMet").value(true))
                .andExpect(jsonPath("$[1].voteResults.status").value("CLOSED"))
                .andExpect(jsonPath("$[1].status").value("PENDING"))
                .andExpect(jsonPath("$[1].reason").hasJsonPath())
                .andExpect(jsonPath("$[1].reason").isEmpty())
                .andExpect(jsonPath("$[1].decidedAt").hasJsonPath())
                .andExpect(jsonPath("$[1].decidedAt").isEmpty())
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(answer, "$[1].createdAt")).endsWith("Z");
        approvals(administrator, associationId, "").andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void approvedVoteIsFinalAndEveryoneIsNotified() throws Exception {
        int voteId = createAndClose();
        int requestId = requestOf(voteId);

        decide(requestId, "APPROVED", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(requestId))
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.reason").isEmpty())
                .andExpect(jsonPath("$.decidedAt").isNotEmpty())
                .andExpect(jsonPath("$.voteResults.status").value("APPROVED"));

        results(voteId).andExpect(jsonPath("$.status").value("APPROVED"));
        notifications(resident)
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].type").value("NEW_VOTE"))
                .andExpect(jsonPath("$[0].title").value("Approved: New lift"))
                .andExpect(jsonPath("$[0].message").value("The president approved the result of this vote."))
                .andExpect(jsonPath("$[0].referenceId").value(voteId));
        notifications(administrator)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("APPROVAL_RESULT"))
                .andExpect(jsonPath("$[0].title").value("Approved: New lift"))
                .andExpect(jsonPath("$[0].referenceId").value(requestId));
        notifications(otherResident).andExpect(jsonPath("$.length()").value(0));
        notifications(otherAdministrator).andExpect(jsonPath("$.length()").value(0));
        approvals(president, null, "").andExpect(jsonPath("$.length()").value(0));
        approvals(president, null, "?status=APPROVED").andExpect(jsonPath("$.length()").value(1));
        close(voteId).andExpect(status().isConflict());
    }

    @Test
    void rejectionReasonIsSavedAndSentToEveryone() throws Exception {
        int voteId = createAndClose();

        decide(requestOf(voteId), "REJECTED", "  Too few offers. ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.reason").value("Too few offers."))
                .andExpect(jsonPath("$.voteResults.status").value("REJECTED"));

        String message = "The president rejected the result of this vote. Reason: Too few offers.";
        notifications(resident)
                .andExpect(jsonPath("$[0].title").value("Rejected: New lift"))
                .andExpect(jsonPath("$[0].message").value(message));
        notifications(administrator).andExpect(jsonPath("$[0].message").value(message));
        approvals(administrator, associationId, "?status=REJECTED")
                .andExpect(jsonPath("$[0].reason").value("Too few offers."));
    }

    @Test
    void rejectionNeedsAReason() throws Exception {
        int voteId = createAndClose();

        for (String reason : new String[] {null, "  "}) {
            decide(requestOf(voteId), "REJECTED", reason)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("A reason is required when rejecting."));
        }
        results(voteId).andExpect(jsonPath("$.status").value("CLOSED"));
        notifications(administrator).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void invalidDecisionGets400() throws Exception {
        int requestId = requestOf(createAndClose());

        send(put("/approvals/" + requestId), president, null, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.decision").value("Choose to approve or reject."));
        decide(requestId, "PENDING", "x")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose to approve or reject."));
        decide(requestId, "MAYBE", "x").andExpect(status().isBadRequest());
        decide(requestId, "REJECTED", "r".repeat(501))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.reason").value("Use at most 500 characters."));
        approvals(president, null, "?status=MAYBE").andExpect(status().isBadRequest());
    }

    @Test
    void decidedRequestCannotChange() throws Exception {
        int voteId = createAndClose();
        decide(requestOf(voteId), "APPROVED", "Good").andExpect(status().isOk());

        decide(requestOf(voteId), "REJECTED", "Changed my mind")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This request is already decided."));
        results(voteId).andExpect(jsonPath("$.status").value("APPROVED"));
        approvals(president, null, "?status=APPROVED").andExpect(jsonPath("$[0].reason").value("Good"));
    }

    @Test
    void onlyOneOfTwoSimultaneousDecisionsCounts() throws Exception {
        int requestId = requestOf(createAndClose());
        Callable<Integer> approve = () -> statusOf(decide(requestId, "APPROVED", null));
        Callable<Integer> reject = () -> statusOf(decide(requestId, "REJECTED", "No"));
        try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
            List<Future<Integer>> answers = threads.invokeAll(List.of(approve, reject));
            assertThat(List.of(answers.get(0).get(), answers.get(1).get())).containsExactlyInAnyOrder(200, 409);
        }
        notifications(administrator).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void voteUnderTheThresholdCanBeApproved() throws Exception {
        int voteId = createAndClose();
        approvals(president, null, "").andExpect(jsonPath("$[0].voteResults.thresholdMet").value(false));

        decide(requestOf(voteId), "APPROVED", null).andExpect(status().isOk());
    }

    @Test
    void anotherBuildingsRequestsCannotBeReached() throws Exception {
        int requestId = requestOf(createAndClose());
        String otherPresident = login(createUser(otherAssociationId, null, Set.of(Role.PRESIDENT)));

        approvals(otherPresident, null, "").andExpect(jsonPath("$.length()").value(0));
        approvals(otherPresident, associationId, "").andExpect(jsonPath("$.length()").value(0));
        approvals(otherAdministrator, associationId, "").andExpect(status().isForbidden());
        approvals(administrator, null, "").andExpect(status().isBadRequest());
        send(put("/approvals/" + requestId), otherPresident, null, decision("APPROVED", null))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Request not found."));
        decide(999999, "APPROVED", null).andExpect(status().isNotFound());
    }

    @Test
    void onlyThePresidentDecidesAndResidentsSeeNothing() throws Exception {
        int requestId = requestOf(createAndClose());

        send(put("/approvals/" + requestId), administrator, associationId, decision("APPROVED", null))
                .andExpect(status().isForbidden());
        send(put("/approvals/" + requestId), resident, null, decision("APPROVED", null))
                .andExpect(status().isForbidden());
        approvals(resident, null, "").andExpect(status().isForbidden());
        mvc.perform(get("/approvals")).andExpect(status().isUnauthorized());
        mvc.perform(put("/approvals/" + requestId)).andExpect(status().isUnauthorized());
    }

    private int createAndClose() throws Exception {
        int voteId = createAndGetId();
        close(voteId).andExpect(status().isOk());
        return voteId;
    }

    private int requestOf(int voteId) {
        return jdbc.queryForObject("SELECT id FROM approval_requests WHERE vote_id = ?", Integer.class, voteId);
    }

    private ResultActions approvals(String token, Long selectedAssociation, String query) throws Exception {
        return send(get("/approvals" + query), token, selectedAssociation, null);
    }

    private ResultActions decide(int requestId, String decision, String reason) throws Exception {
        return send(put("/approvals/" + requestId), president, null, decision(decision, reason));
    }

    private static String decision(String decision, String reason) {
        String quotedReason = reason == null ? "null" : "\"" + reason + "\"";
        return "{\"decision\":\"" + decision + "\",\"reason\":" + quotedReason + "}";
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
