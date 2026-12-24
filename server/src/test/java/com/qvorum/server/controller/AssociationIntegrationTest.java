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
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.UserRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class AssociationIntegrationTest {

    private static final String PASSWORD = "Current123";

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Autowired
    JdbcTemplate jdbc;

    private final String fiscalCode = randomFiscalCode();
    private String administrator;
    private String otherAdministrator;

    @BeforeEach
    void createTwoAdministrators() throws Exception {
        administrator = login(createUser(Role.ADMINISTRATOR));
        otherAdministrator = login(createUser(Role.ADMINISTRATOR));
    }

    @Test
    void addedAssociationIsReturnedWithAllItsSettings() throws Exception {
        add(body(fiscalCode.toLowerCase(), "\"10\", \"2\""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.name").value("Bloc M3"))
                .andExpect(jsonPath("$.address").value("Str. Test 1"))
                .andExpect(jsonPath("$.fiscalCode").value(fiscalCode))
                .andExpect(jsonPath("$.iban").value("RO49AAAA1B31007593840000"))
                .andExpect(jsonPath("$.dueDay").value(20))
                .andExpect(jsonPath("$.readingStartDay").value(1))
                .andExpect(jsonPath("$.readingEndDay").value(5))
                .andExpect(jsonPath("$.penaltyRate").value(0.15))
                .andExpect(jsonPath("$.graceDays").value(30))
                .andExpect(jsonPath("$.approvalThreshold").value(500000))
                .andExpect(jsonPath("$.staircases[*].name", contains("2", "10")))
                .andExpect(jsonPath("$.staircases[0].id").isNumber());
    }

    @Test
    void administratorSeesOnlyTheirAssociationsNewestFirst() throws Exception {
        Long first = addAndGetId();
        Long second = addAndGetId();
        send(post("/associations"), otherAdministrator, body(randomFiscalCode(), "\"A\""))
                .andExpect(status().isCreated());

        list(administrator).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", contains(second.intValue(), first.intValue())))
                .andExpect(jsonPath("$[1].staircases[*].name", contains("A", "B")));
    }

    @Test
    void newAdministratorHasAnEmptyList() throws Exception {
        list(administrator).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void newAssociationCanBeSelectedRightAway() throws Exception {
        Long id = addAndGetId();

        mvc.perform(get("/apartments").header("Authorization", "Bearer " + administrator)
                .header("X-Association-Id", id)).andExpect(status().isOk());
    }

    @Test
    void usedFiscalCodeGets409() throws Exception {
        add(body(fiscalCode, "\"A\"")).andExpect(status().isCreated());
        Long second = addAndGetId();

        send(post("/associations"), otherAdministrator, body(fiscalCode.substring(2), "\"A\""))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This fiscal code is already registered."));
        edit(second, body(fiscalCode, "\"A\"")).andExpect(status().isConflict());
    }

    @Test
    void editChangesTheSettingsAndTheStaircases() throws Exception {
        Long id = addAndGetId();
        Long staircaseA = staircaseId(id, "A");
        String changed = body(fiscalCode, staircase(staircaseA, "A1") + "," + staircase(null, "C"))
                .replace("Bloc M3", "Bloc M4").replace("\"dueDay\": 20", "\"dueDay\": 28")
                .replace("\"penaltyRate\": 0.15", "\"penaltyRate\": 0.2");

        edit(id, changed)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.name").value("Bloc M4"))
                .andExpect(jsonPath("$.fiscalCode").value(fiscalCode))
                .andExpect(jsonPath("$.dueDay").value(28))
                .andExpect(jsonPath("$.penaltyRate").value(0.2))
                .andExpect(jsonPath("$.staircases[*].name", contains("A1", "C")))
                .andExpect(jsonPath("$.staircases[0].id").value(staircaseA));
        list(administrator).andExpect(jsonPath("$[0].name").value("Bloc M4"))
                .andExpect(jsonPath("$[0].staircases[*].name", contains("A1", "C")));
        edit(id, changed.replace(staircase(null, "C"), staircase(staircaseId(id, "C"), "C")))
                .andExpect(status().isOk());
    }

    @Test
    void staircasesCanSwapTheirNames() throws Exception {
        Long id = addAndGetId();
        Long staircaseA = staircaseId(id, "A");
        Long staircaseB = staircaseId(id, "B");

        edit(id, body(fiscalCode, staircase(staircaseA, "B") + "," + staircase(staircaseB, "A")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.staircases[*].id",
                        contains(staircaseB.intValue(), staircaseA.intValue())));
    }

    @Test
    void staircaseWithApartmentsCannotBeRemoved() throws Exception {
        Long id = addAndGetId();
        Long staircaseA = staircaseId(id, "A");
        Long staircaseB = staircaseId(id, "B");
        jdbc.update("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                + "VALUES (?, ?, '1', 0, 50, 0.5)", id, staircaseA);

        edit(id, body(fiscalCode, staircase(staircaseB, "B")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Staircase A still has apartments."));
        edit(id, body(fiscalCode, staircase(staircaseA, "A")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.staircases[*].name", contains("A")));
    }

    @Test
    void staircaseOfAnotherAssociationOrSentTwiceGets400() throws Exception {
        Long id = addAndGetId();
        Long foreign = staircaseId(addAndGetId(), "A");
        Long own = staircaseId(id, "A");

        edit(id, body(fiscalCode, staircase(foreign, "A")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This staircase does not belong to the association."));
        edit(id, body(fiscalCode, staircase(own, "A") + "," + staircase(own, "C")))
                .andExpect(status().isBadRequest());
        add(body(randomFiscalCode(), staircase(own, "A"))).andExpect(status().isBadRequest());
        list(administrator).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[1].staircases[*].name", contains("A", "B")));
    }

    @Test
    void anotherAdministratorsAssociationGets403() throws Exception {
        Long id = addAndGetId();

        send(put("/associations/" + id), otherAdministrator, body(fiscalCode, "\"A\""))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("You are not allowed to do this."));
        edit(999999L, body(fiscalCode, "\"A\"")).andExpect(status().isForbidden());
    }

    @ParameterizedTest
    @CsvSource({
        "penaltyRate, 0.201, The penalty cannot exceed 0.2% per day.",
        "readingStartDay, 6, The reading period cannot end before it starts."
    })
    void brokenRuleGets400(String field, String value, String message) throws Exception {
        String body = body(fiscalCode, "\"A\"").replaceAll("\"" + field + "\": [^,]+", "\"" + field + "\": " + value);

        add(body).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(message));
        edit(addAndGetId(), body).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @CsvSource({
        "name, '\" \"', Enter the name of the association.",
        "address, null, Enter the address.",
        "fiscalCode, '\"RO0123\"', Enter a valid fiscal code.",
        "fiscalCode, '\"RO12345678901\"', Enter a valid fiscal code.",
        "iban, '\"RO49AAAA1B31007593840001\"', Enter a valid Romanian IBAN.",
        "iban, '\"DE89370400440532013000\"', Enter a valid Romanian IBAN.",
        "dueDay, 29, Choose a day between 1 and 28.",
        "dueDay, 0, Choose a day between 1 and 28.",
        "readingEndDay, 32, Choose a day between 1 and 31.",
        "penaltyRate, -0.1, The penalty cannot be negative.",
        "graceDays, -1, The number of grace days cannot be negative.",
        "approvalThreshold, -1, The approval threshold cannot be negative.",
        "staircases, [], Add at least one staircase."
    })
    void invalidFieldGets400(String field, String value, String message) throws Exception {
        String body = body(fiscalCode, "\"A\"")
                .replaceAll("\"" + field + "\": (\"[^\"]*\"|\\[[^]]*]|[^,]+)", "\"" + field + "\": " + value);

        add(body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid data."))
                .andExpect(jsonPath("$.fields." + field).value(message));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "\"A\", \" \"             | Enter the name of the staircase.",
        "\"A\", \"123456789012345678901\" | Use at most 20 characters."
    })
    void invalidStaircaseGets400(String staircases, String message) throws Exception {
        add(body(fiscalCode, staircases)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['staircases[1].name']").value(message));
    }

    @Test
    void repeatedOrEmptyStaircaseNamesGet400() throws Exception {
        add(body(fiscalCode, "\"A\", \" a \"")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Each staircase needs a different name."));
        add(body(fiscalCode, "null")).andExpect(status().isBadRequest());
    }

    @Test
    void onlyAdministratorsHaveAccess() throws Exception {
        Long id = addAndGetId();
        for (Role role : List.of(Role.PRESIDENT, Role.RESIDENT)) {
            String token = login(createUser(role));
            list(token).andExpect(status().isForbidden());
            send(post("/associations"), token, body(randomFiscalCode(), "\"A\"")).andExpect(status().isForbidden());
            send(put("/associations/" + id), token, body(fiscalCode, "\"A\"")).andExpect(status().isForbidden());
        }
        mvc.perform(get("/associations")).andExpect(status().isUnauthorized());
        mvc.perform(post("/associations")).andExpect(status().isUnauthorized());
        mvc.perform(put("/associations/" + id)).andExpect(status().isUnauthorized());
    }

    @Test
    void sameAssociationSentTwiceAtOnceIsSavedOnce() throws Exception {
        List<Future<Integer>> answers = new ArrayList<>();
        try (ExecutorService threads = Executors.newFixedThreadPool(3)) {
            for (int i = 0; i < 3; i++) {
                answers.add(threads.submit(() ->
                        add(body(fiscalCode, "\"A\"")).andReturn().getResponse().getStatus()));
            }
        }
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> answer : answers) {
            statuses.add(answer.get());
        }
        assertThat(statuses).containsExactlyInAnyOrder(201, 409, 409);
    }

    private ResultActions list(String token) throws Exception {
        return send(get("/associations"), token, null);
    }

    private ResultActions add(String body) throws Exception {
        return send(post("/associations"), administrator, body);
    }

    private Long addAndGetId() throws Exception {
        String answer = add(body(randomFiscalCode(), "\"A\", \"B\"")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(answer, "$.id")).longValue();
    }

    private ResultActions edit(Long id, String body) throws Exception {
        return send(put("/associations/" + id), administrator, body);
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String token, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(request);
    }

    private Long staircaseId(Long associationId, String name) {
        return jdbc.queryForObject("SELECT id FROM staircases WHERE association_id = ? AND name = ?",
                Long.class, associationId, name);
    }

    private static String staircase(Long id, String name) {
        return "{\"id\": " + id + ", \"name\": \"" + name + "\"}";
    }

    private static String randomFiscalCode() {
        return "RO" + ThreadLocalRandom.current().nextInt(100_000_000, 999_999_999);
    }

    private static String body(String code, String staircases) {
        return """
                {"name": "Bloc M3", "address": "Str. Test 1", "fiscalCode": "%s",
                 "iban": "ro49 AAAA 1B31 0075 9384 0000", "dueDay": 20, "readingStartDay": 1,
                 "readingEndDay": 5, "penaltyRate": 0.15, "graceDays": 30,
                 "approvalThreshold": 500000, "staircases": [%s]}""".formatted(code, staircases);
    }

    private User createUser(Role role) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        return userRepository.save(user);
    }

    private String login(User user) throws Exception {
        String answer = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(answer, "$.token");
    }
}
