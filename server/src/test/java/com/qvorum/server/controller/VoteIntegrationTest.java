package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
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
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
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
class VoteIntegrationTest {

    private static final String PASSWORD = "Current123";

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

    private Long associationId;
    private Long otherAssociationId;
    private Long voteId;
    private Long yes;
    private Long no;
    private String resident;
    private String neighbour;
    private String president;
    private String administrator;
    private String otherAdministrator;
    private String otherResident;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        resident = login(createUser(associationId, createApartment(associationId, "1"), Role.RESIDENT));
        neighbour = login(createUser(associationId, createApartment(associationId, "2"), Role.RESIDENT));
        createApartment(associationId, "3");
        otherResident = login(createUser(
                otherAssociationId, createApartment(otherAssociationId, "1"), Role.RESIDENT));
        president = login(createUser(associationId, null, Role.PRESIDENT));
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        voteId = createVote(associationId, "Painting", "ACTIVE", 1, 60);
        yes = createOption(voteId, "Yes");
        no = createOption(voteId, "No");
    }

    @Test
    void listShowsTheBuildingsVotesNewestFirstWithMyBallot() throws Exception {
        Long newer = createVote(associationId, "Bicycles", "ACTIVE", 1, 50);
        createVote(otherAssociationId, "Not mine", "ACTIVE", 1, 50);
        cast(resident, voteId, no).andExpect(status().isCreated());

        String body = list(resident, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(newer))
                .andExpect(jsonPath("$[0].myOptionId").hasJsonPath())
                .andExpect(jsonPath("$[0].myOptionId").isEmpty())
                .andExpect(jsonPath("$[1].title").value("Painting"))
                .andExpect(jsonPath("$[1].validationThreshold").value(60))
                .andExpect(jsonPath("$[1].options.length()").value(2))
                .andExpect(jsonPath("$[1].options[0].text").value("Yes"))
                .andExpect(jsonPath("$[1].options[1].id").value(no))
                .andExpect(jsonPath("$[1].myOptionId").value(no))
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(body, "$[0].deadline")).endsWith("Z");
        list(neighbour, "").andExpect(jsonPath("$[1].myOptionId").isEmpty());
    }

    @Test
    void listCanBeFilteredByStatus() throws Exception {
        createVote(associationId, "Old", "APPROVED", -5, 50);

        list(resident, "?status=APPROVED")
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Old"));
        list(resident, "?status=CLOSED").andExpect(jsonPath("$.length()").value(0));
        list(resident, "?status=MAYBE").andExpect(status().isBadRequest());
    }

    @Test
    void castBallotReturnsTheVoteWithMyOption() throws Exception {
        cast(resident, voteId, yes)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(voteId))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.myOptionId").value(yes));
    }

    @Test
    void apartmentVotesOnlyOnce() throws Exception {
        cast(resident, voteId, yes).andExpect(status().isCreated());

        cast(resident, voteId, no)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Your apartment has already voted."));

        list(resident, "").andExpect(jsonPath("$[0].myOptionId").value(yes));
    }

    @Test
    void onlyOneOfSeveralSimultaneousBallotsCounts() throws Exception {
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            Long option = i % 2 == 0 ? yes : no;
            attempts.add(() -> cast(resident, voteId, option).andReturn().getResponse().getStatus());
        }
        List<Integer> statuses = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(attempts.size())) {
            for (Future<Integer> attempt : pool.invokeAll(attempts)) {
                statuses.add(attempt.get());
            }
        }

        assertThat(statuses).containsExactlyInAnyOrder(201, 409, 409, 409, 409, 409);
        results(resident, null).andExpect(jsonPath("$.ballots").value(1));
    }

    @Test
    void finishedVotesCannotBeVotedOn() throws Exception {
        Long pastDeadline = createVote(associationId, "Late", "ACTIVE", -1, 50);
        Long closedEarly = createVote(associationId, "Closed", "CLOSED", 1, 50);

        for (Long finished : List.of(pastDeadline, closedEarly)) {
            cast(resident, finished, createOption(finished, "Yes"))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("The vote is closed."));
        }
    }

    @Test
    void optionMustBelongToTheVote() throws Exception {
        Long anotherVotesOption = createOption(createVote(associationId, "Other", "ACTIVE", 1, 50), "Yes");

        cast(resident, voteId, anotherVotesOption)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This option does not exist."));
        send(post("/votes/" + voteId + "/ballots"), resident, null, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.optionId").value("Choose an option."));
        results(resident, null).andExpect(jsonPath("$.ballots").value(0));
    }

    @Test
    void resultsCountBallotsAndTurnout() throws Exception {
        cast(resident, voteId, yes).andExpect(status().isCreated());

        results(resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.voteId").value(voteId))
                .andExpect(jsonPath("$.eligible").value(3))
                .andExpect(jsonPath("$.ballots").value(1))
                .andExpect(jsonPath("$.turnout").value(33.3))
                .andExpect(jsonPath("$.thresholdMet").value(false))
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        cast(neighbour, voteId, no).andExpect(status().isCreated());

        results(president, null)
                .andExpect(jsonPath("$.turnout").value(66.7))
                .andExpect(jsonPath("$.thresholdMet").value(true))
                .andExpect(jsonPath("$.options[0].text").value("Yes"))
                .andExpect(jsonPath("$.options[0].ballots").value(1))
                .andExpect(jsonPath("$.options[0].percent").value(50.0));
    }

    @Test
    void roundedTurnoutDoesNotReachTheThreshold() throws Exception {
        Long strict = createVote(associationId, "Strict", "ACTIVE", 1, 67);
        Long option = createOption(strict, "Yes");
        cast(resident, strict, option).andExpect(status().isCreated());
        cast(neighbour, strict, option).andExpect(status().isCreated());

        send(get("/votes/" + strict + "/results"), resident, null, null)
                .andExpect(jsonPath("$.turnout").value(66.7))
                .andExpect(jsonPath("$.thresholdMet").value(false));
    }

    @Test
    void voteWithoutBallotsHasZeroPercent() throws Exception {
        results(resident, null)
                .andExpect(jsonPath("$.turnout").value(0.0))
                .andExpect(jsonPath("$.options[0].percent").value(0.0));
    }

    @Test
    void anotherBuildingsVoteGets404() throws Exception {
        cast(otherResident, voteId, yes)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Vote not found."));
        results(otherResident, null).andExpect(status().isNotFound());
        results(otherAdministrator, otherAssociationId).andExpect(status().isNotFound());
        results(otherAdministrator, associationId).andExpect(status().isForbidden());
        cast(resident, 999999L, yes).andExpect(status().isNotFound());
    }

    @Test
    void onlyResidentsWithAnApartmentVote() throws Exception {
        cast(president, voteId, yes).andExpect(status().isForbidden());
        send(post("/votes/" + voteId + "/ballots"), administrator, associationId, "{\"optionId\":" + yes + "}")
                .andExpect(status().isForbidden());
        cast(login(createUser(associationId, null, Role.RESIDENT)), voteId, yes).andExpect(status().isForbidden());

        results(administrator, associationId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ballots").value(0));
        send(get("/votes"), administrator, associationId, null).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void demoVotesAreReadyToUse() throws Exception {
        String seededResident = login("resident@qvorum.test", "Test1234!");

        list(seededResident, "")
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].title").value("Repainting the staircase"))
                .andExpect(jsonPath("$[0].options.length()").value(3))
                .andExpect(jsonPath("$[0].options[0].text").value("Repaint in spring"))
                .andExpect(jsonPath("$[0].status").value("ACTIVE"))
                .andExpect(jsonPath("$[0].myOptionId").isEmpty())
                .andExpect(jsonPath("$[2].status").value("APPROVED"))
                .andExpect(jsonPath("$[2].myOptionId").isNumber());
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get("/votes")).andExpect(status().isUnauthorized());
        mvc.perform(get("/votes/1/results")).andExpect(status().isUnauthorized());
        mvc.perform(post("/votes/1/ballots")).andExpect(status().isUnauthorized());
    }

    private ResultActions list(String token, String query) throws Exception {
        return send(get("/votes" + query), token, null, null);
    }

    private ResultActions results(String token, Long selectedAssociation) throws Exception {
        return send(get("/votes/" + voteId + "/results"), token, selectedAssociation, null);
    }

    private ResultActions cast(String token, Long id, Long optionId) throws Exception {
        return send(post("/votes/" + id + "/ballots"), token, null, "{\"optionId\":" + optionId + "}");
    }

    private Long createVote(Long voteAssociationId, String title, String status, int deadlineDays, int threshold) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        return jdbc.queryForObject("INSERT INTO votes (association_id, title, description, deadline, "
                        + "validation_threshold, status, created_at) VALUES (?, ?, 'Text', ?, ?, ?, ?) RETURNING id",
                Long.class, voteAssociationId, title, now.plusDays(deadlineDays), threshold, status, now);
    }

    private Long createOption(Long optionVoteId, String text) {
        return jdbc.queryForObject("INSERT INTO vote_options (vote_id, text) VALUES (?, ?) RETURNING id",
                Long.class, optionVoteId, text);
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private Long createApartment(Long apartmentAssociationId, String number) {
        Long staircaseId = jdbc.queryForObject(
                "INSERT INTO staircases (association_id, name) VALUES (?, ?) RETURNING id",
                Long.class, apartmentAssociationId, "S" + number);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "VALUES (?, ?, ?, 0, 50, 0.5) RETURNING id",
                Long.class, apartmentAssociationId, staircaseId, number);
    }

    private User createUser(Long userAssociationId, Long userApartmentId, Role role) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ?, apartment_id = ? WHERE id = ?",
                userAssociationId, userApartmentId, user.getId());
        return user;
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

    private String login(User user) throws Exception {
        return login(user.getEmail(), PASSWORD);
    }

    private String login(String email, String password) throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
