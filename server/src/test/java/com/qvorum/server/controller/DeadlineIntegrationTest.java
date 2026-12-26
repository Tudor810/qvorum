package com.qvorum.server.controller;

import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import com.qvorum.server.service.management.DeadlineReminders;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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

@SpringBootTest(properties = "qvorum.deadlines.first-check=PT24H")
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class DeadlineIntegrationTest {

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

    @Autowired
    DeadlineReminders reminders;

    private final LocalDate today = LocalDate.now(ZoneId.of("Europe/Bucharest"));
    private final LocalDate dueDate = today.plusDays(20);
    private Long associationId;
    private Long otherAssociationId;
    private String administrator;
    private String otherAdministrator;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        jdbc.update("DELETE FROM deadlines");
        User administratorUser = createUser(null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
    }

    @Test
    void addedDeadlineHasTheContractFields() throws Exception {
        add(body(" Lift check ", "\" Call the firm. \"", dueDate, "INSPECTION", 5))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.title").value("Lift check"))
                .andExpect(jsonPath("$.description").value("Call the firm."))
                .andExpect(jsonPath("$.dueDate").value(dueDate.toString()))
                .andExpect(jsonPath("$.type").value("INSPECTION"))
                .andExpect(jsonPath("$.remindDaysBefore").value(5))
                .andExpect(jsonPath("$.length()").value(6));
        add(body("Insurance", "null", dueDate, "CONTRACT", 0))
                .andExpect(jsonPath("$.description").hasJsonPath())
                .andExpect(jsonPath("$.description").isEmpty());
    }

    @Test
    void listIsChronologicalAndIncludesBothEnds() throws Exception {
        int last = addAndGetId(dueDate.plusDays(2), 1);
        int first = addAndGetId(dueDate, 1);
        int middle = addAndGetId(dueDate.plusDays(1), 1);
        addAndGetId(dueDate.plusDays(3), 1);

        list("?from=" + dueDate + "&to=" + dueDate.plusDays(2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", contains(first, middle, last)));
        list("?from=2020-01-01&to=2020-01-31").andExpect(jsonPath("$.length()").value(0));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "", "?from=2026-01-01", "?to=2026-01-01", "?from=2026-01-02&to=2026-01-01", "?from=1999-12-31&to=2026-01-01"
    })
    void invalidPeriodGets400(String period) throws Exception {
        list(period).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The period is invalid."));
    }

    @Test
    void dateMustBeInTheFuture() throws Exception {
        for (LocalDate past : List.of(today, today.minusDays(1))) {
            add(body("Lift check", "null", past, "OTHER", 0))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("The date must be in the future."));
        }
        add(body("Lift check", "null", LocalDate.of(2100, 1, 1), "OTHER", 0)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a date before the year 2100."));
        add(body("Lift check", "null", today.plusDays(1), "OTHER", 0)).andExpect(status().isCreated());
    }

    @Test
    void invalidFieldsGet400() throws Exception {
        add("{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.title").value("Enter a title."))
                .andExpect(jsonPath("$.fields.dueDate").value("Choose a date."))
                .andExpect(jsonPath("$.fields.type").value("Choose a type."))
                .andExpect(jsonPath("$.fields.remindDaysBefore").value("Enter the number of days."));
        for (int days : new int[] {-1, 91}) {
            add(body("Lift check", "null", dueDate, "OTHER", days))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fields.remindDaysBefore")
                            .value("Choose a number of days between 0 and 90."));
        }
        add(body("t".repeat(151), "\"" + "d".repeat(1001) + "\"", dueDate, "OTHER", 1))
                .andExpect(jsonPath("$.fields.title").value("Use at most 150 characters."))
                .andExpect(jsonPath("$.fields.description").value("Use at most 1000 characters."));
        add(body("Lift check", "null", dueDate, "PARTY", 1)).andExpect(status().isBadRequest());
    }

    @Test
    void editAndDelete() throws Exception {
        int id = addAndGetId(dueDate, 5);

        edit(id, body("Roof check", "\"New\"", dueDate.plusDays(1), "OTHER", 7))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.title").value("Roof check"))
                .andExpect(jsonPath("$.dueDate").value(dueDate.plusDays(1).toString()))
                .andExpect(jsonPath("$.remindDaysBefore").value(7));
        edit(id, body("Roof check", "null", today, "OTHER", 7)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The date must be in the future."));

        remove(id).andExpect(status().isNoContent());
        remove(id).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Deadline not found."));
        edit(id, body("Roof check", "null", dueDate, "OTHER", 7)).andExpect(status().isNotFound());
    }

    @Test
    void textOfAPastDeadlineCanBeCorrected() throws Exception {
        int id = addAndGetId(dueDate, 5);
        LocalDate past = today.minusDays(3);
        jdbc.update("UPDATE deadlines SET due_date = ? WHERE id = ?", past, id);

        edit(id, body("Corrected", "null", past, "OTHER", 5))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Corrected"));
    }

    @Test
    void reminderIsSentOnceAtNineOnTheChosenDay() throws Exception {
        int id = addAndGetId(dueDate, 5);
        LocalDate reminderDay = dueDate.minusDays(5);

        reminders.sendDueReminders(reminderDay.minusDays(1).atTime(23, 59));
        reminders.sendDueReminders(reminderDay.atTime(8, 59));
        notifications().andExpect(jsonPath("$.length()").value(0));

        reminders.sendDueReminders(reminderDay.atTime(9, 0));
        reminders.sendDueReminders(reminderDay.atTime(9, 10));
        reminders.sendDueReminders(dueDate.atTime(12, 0));

        notifications()
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("DEADLINE"))
                .andExpect(jsonPath("$[0].title").value("Deadline: Lift check"))
                .andExpect(jsonPath("$[0].message").value("Due on "
                        + DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH).format(dueDate) + ", Test."))
                .andExpect(jsonPath("$[0].referenceId").value(id));
        send(get("/notifications"), otherAdministrator, null, null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void missedReminderIsSentLaterButNotAfterTheDeadline() throws Exception {
        addAndGetId(dueDate, 5);
        addAndGetId(dueDate.plusDays(10), 0);

        reminders.sendDueReminders(dueDate.atTime(18, 0));
        notifications().andExpect(jsonPath("$.length()").value(1));

        reminders.sendDueReminders(dueDate.plusDays(11).atTime(9, 0));
        notifications().andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void lateDeadlineIsRemindedRightAway() throws Exception {
        addAndGetId(today.plusDays(2), 5);

        reminders.sendDueReminders(today.atTime(15, 0));

        notifications().andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void onlyANewDateOrReminderDayRemindsAgain() throws Exception {
        int id = addAndGetId(dueDate, 5);
        LocalDateTime reminderTime = dueDate.minusDays(5).atTime(9, 0);
        reminders.sendDueReminders(reminderTime);

        edit(id, body("Only the text", "null", dueDate, "OTHER", 5)).andExpect(status().isOk());
        reminders.sendDueReminders(reminderTime);
        notifications().andExpect(jsonPath("$.length()").value(1));

        edit(id, body("Only the text", "null", dueDate.plusDays(1), "OTHER", 5)).andExpect(status().isOk());
        reminders.sendDueReminders(reminderTime);
        notifications().andExpect(jsonPath("$.length()").value(1));
        reminders.sendDueReminders(reminderTime.plusDays(1));
        notifications().andExpect(jsonPath("$.length()").value(2));

        edit(id, body("Only the text", "null", dueDate.plusDays(1), "OTHER", 2)).andExpect(status().isOk());
        reminders.sendDueReminders(dueDate.plusDays(1).minusDays(2).atTime(9, 0));
        notifications().andExpect(jsonPath("$.length()").value(3));
    }

    @Test
    void deletedDeadlineIsNotReminded() throws Exception {
        remove(addAndGetId(dueDate, 5)).andExpect(status().isNoContent());

        reminders.sendDueReminders(dueDate.atTime(9, 0));

        notifications().andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void checksAtTheSameTimeRemindOnce() throws Exception {
        addAndGetId(dueDate, 5);
        Callable<Boolean> check = () -> {
            reminders.sendDueReminders(dueDate.atTime(9, 0));
            return true;
        };
        try (ExecutorService threads = Executors.newFixedThreadPool(4)) {
            for (Future<Boolean> done : threads.invokeAll(List.of(check, check, check, check))) {
                done.get();
            }
        }
        notifications().andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void anotherAssociationCannotBeReached() throws Exception {
        int id = addAndGetId(dueDate, 5);
        String body = body("X", "null", dueDate, "OTHER", 1);
        String period = "/deadlines?from=" + today + "&to=" + dueDate;

        send(get(period), otherAdministrator, otherAssociationId, null).andExpect(jsonPath("$.length()").value(0));
        send(put("/deadlines/" + id), otherAdministrator, otherAssociationId, body).andExpect(status().isNotFound());
        send(delete("/deadlines/" + id), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(get(period), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(post("/deadlines"), otherAdministrator, associationId, body).andExpect(status().isForbidden());
        send(get(period), administrator, null, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
    }

    @Test
    void onlyAdministratorsHaveAccess() throws Exception {
        int id = addAndGetId(dueDate, 5);
        for (Role role : List.of(Role.PRESIDENT, Role.RESIDENT)) {
            String token = login(createUser(associationId, role));
            send(get("/deadlines?from=" + today + "&to=" + dueDate), token, null, null)
                    .andExpect(status().isForbidden());
            send(post("/deadlines"), token, null, body("X", "null", dueDate, "OTHER", 1))
                    .andExpect(status().isForbidden());
            send(delete("/deadlines/" + id), token, null, null).andExpect(status().isForbidden());
        }
        mvc.perform(get("/deadlines")).andExpect(status().isUnauthorized());
        mvc.perform(post("/deadlines")).andExpect(status().isUnauthorized());
        mvc.perform(put("/deadlines/" + id)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/deadlines/" + id)).andExpect(status().isUnauthorized());
    }

    private static String body(String title, String quotedDescription, LocalDate date, String type, int days) {
        return "{\"title\":\"" + title + "\",\"description\":" + quotedDescription + ",\"dueDate\":\"" + date
                + "\",\"type\":\"" + type + "\",\"remindDaysBefore\":" + days + "}";
    }

    private ResultActions add(String body) throws Exception {
        return send(post("/deadlines"), administrator, associationId, body);
    }

    private int addAndGetId(LocalDate date, int days) throws Exception {
        return JsonPath.read(add(body("Lift check", "null", date, "INSPECTION", days))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private ResultActions edit(int id, String body) throws Exception {
        return send(put("/deadlines/" + id), administrator, associationId, body);
    }

    private ResultActions remove(int id) throws Exception {
        return send(delete("/deadlines/" + id), administrator, associationId, null);
    }

    private ResultActions list(String period) throws Exception {
        return send(get("/deadlines" + period), administrator, associationId, null);
    }

    private ResultActions notifications() throws Exception {
        return send(get("/notifications"), administrator, null, null);
    }

    private User createUser(Long userAssociationId, Role role) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ? WHERE id = ?", userAssociationId, user.getId());
        return user;
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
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
        String answer = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(answer, "$.token");
    }
}
