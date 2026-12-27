package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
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
class IssueManagementIntegrationTest {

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

    @MockitoBean
    EmailService emailService;

    private Long associationId;
    private Long otherAssociationId;
    private String administrator;
    private String otherAdministrator;
    private String president;
    private String resident;
    private int issue;
    private int company;

    @BeforeEach
    void reportAnIssue() throws Exception {
        User administratorUser = createUser("Boss", null, null, Set.of(Role.ADMINISTRATOR));
        User otherAdministratorUser = createUser("Other", null, null, Set.of(Role.ADMINISTRATOR));
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        president = login(createUser("Pres", associationId, null, Set.of(Role.PRESIDENT)));
        resident = login(createUser("Secretname", associationId, createApartment("7"), Set.of(Role.RESIDENT)));
        issue = report(resident, "PLUMBING", "The pipe leaks.");
        company = addCompany("AquaFix");
    }

    @Test
    void assignedIssueIsInProgressAndTheCompanyIsEmailed() throws Exception {
        assign(issue, company, " Call first. ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(issue))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.serviceCompany.id").value(company))
                .andExpect(jsonPath("$.serviceCompany.name").value("AquaFix"))
                .andExpect(jsonPath("$.history[*].status", contains("NEW", "IN_PROGRESS")))
                .andExpect(jsonPath("$.history[1].comment").value("Assigned to AquaFix. Call first."));

        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(emailService).send(eq("office@aquafix.test"), eq("Issue report: Plumbing"), body.capture());
        assertThat(body.getValue())
                .contains("Hello AquaFix", "Test street", "Apartment: 7 (staircase A, floor 3)", "The pipe leaks.",
                        "Note: Call first.", "Boss User, 0722000111, ")
                .doesNotContain("Secretname", "0733000222");
        view("/issues/" + issue, resident)
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.history.length()").value(2));
    }

    @Test
    void residentIsNotifiedAboutEachStep() throws Exception {
        assign(issue, company, null).andExpect(status().isOk());
        changeStatus(issue, "RESOLVED", "Pipe replaced.")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.serviceCompany.name").value("AquaFix"))
                .andExpect(jsonPath("$.history[2].comment").value("Pipe replaced."));

        view("/notifications", resident)
                .andExpect(jsonPath("$[*].title", contains("Your issue is resolved", "Your issue is in progress")))
                .andExpect(jsonPath("$[*].type", contains("ISSUE_UPDATE", "ISSUE_UPDATE")))
                .andExpect(jsonPath("$[*].message", contains("Pipe replaced.", "Assigned to AquaFix.")))
                .andExpect(jsonPath("$[0].referenceId").value(issue));
        view("/notifications", president).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void workCanStartWithoutACompanyAndWithoutAComment() throws Exception {
        changeStatus(issue, "IN_PROGRESS", " ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.serviceCompany").isEmpty())
                .andExpect(jsonPath("$.history[1].comment").isEmpty());

        verifyNoInteractions(emailService);
        view("/notifications", resident).andExpect(jsonPath("$[0].message").value("The pipe leaks."));
    }

    @Test
    void statusOnlyMovesForwardOneStep() throws Exception {
        for (String refused : List.of("NEW", "RESOLVED")) {
            changeStatus(issue, refused, null)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("This status change is not allowed."));
        }
        changeStatus(issue, "IN_PROGRESS", null).andExpect(status().isOk());
        for (String refused : List.of("NEW", "IN_PROGRESS")) {
            changeStatus(issue, refused, null).andExpect(status().isConflict());
        }
        changeStatus(issue, "RESOLVED", null).andExpect(status().isOk());
        for (String refused : List.of("NEW", "IN_PROGRESS", "RESOLVED")) {
            changeStatus(issue, refused, null).andExpect(status().isConflict());
        }
        assign(issue, company, null).andExpect(status().isConflict());
        verifyNoInteractions(emailService);
    }

    @Test
    void companyCanBeReplacedUntilTheIssueIsResolved() throws Exception {
        assign(issue, company, null).andExpect(status().isOk());
        int better = addCompany("BetterFix");

        assign(issue, better, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.serviceCompany.name").value("BetterFix"))
                .andExpect(jsonPath("$.history[*].comment",
                        contains(null, "Assigned to AquaFix.", "Assigned to BetterFix.")));
        verify(emailService).send(eq("office@betterfix.test"), anyString(), anyString());
    }

    @Test
    void failedEmailUndoesTheAssignment() throws Exception {
        doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "SMTP is down."))
                .when(emailService).send(any(), any(), any());

        assign(issue, company, null)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.message").value("The email to the company could not be sent."));

        view("/issues/" + issue, resident)
                .andExpect(jsonPath("$.status").value("NEW"))
                .andExpect(jsonPath("$.serviceCompany").isEmpty())
                .andExpect(jsonPath("$.history.length()").value(1));
        view("/notifications", resident).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void invalidRequestsGet400() throws Exception {
        manage(put("/issues/" + issue + "/assignment"), "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.serviceCompanyId").value("Choose a company."));
        manage(put("/issues/" + issue + "/status"), "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.status").value("Choose a status."));
        changeStatus(issue, "LOST", null).andExpect(status().isBadRequest());
        changeStatus(issue, "IN_PROGRESS", "c".repeat(501))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.comment").value("Use at most 500 characters."));
        assign(issue, company, "n".repeat(501))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.note").value("Use at most 500 characters."));
    }

    @Test
    void wholeBuildingIsListedWithFilters() throws Exception {
        String neighbour = login(createUser("N", associationId, createApartment("8"), Set.of(Role.RESIDENT)));
        int elevator = report(neighbour, "ELEVATOR", "Stuck.");
        int pipe = report(neighbour, "PLUMBING", "Drip.");
        changeStatus(pipe, "IN_PROGRESS", null).andExpect(status().isOk());

        for (String token : List.of(administrator, president)) {
            issues(token, "").andExpect(status().isOk())
                    .andExpect(jsonPath("$[*].id", contains(pipe, elevator, issue)))
                    .andExpect(jsonPath("$[*].apartmentNumber", contains("8", "8", "7")));
            issues(token, "?status=NEW").andExpect(jsonPath("$[*].id", contains(elevator, issue)));
            issues(token, "?category=PLUMBING").andExpect(jsonPath("$[*].id", contains(pipe, issue)));
            issues(token, "?category=PLUMBING&status=IN_PROGRESS").andExpect(jsonPath("$[*].id", contains(pipe)));
            issues(token, "?mine=true").andExpect(status().isForbidden());
        }
        issues(administrator, "?status=LOST").andExpect(status().isBadRequest());
        issues(resident, "").andExpect(jsonPath("$[*].id", contains(issue)));
        issues(resident, "?status=RESOLVED").andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void presidentWithAnApartmentCanAskForTheirOwnIssues() throws Exception {
        String presidentInTheBuilding = login(createUser(
                "P", associationId, createApartment("9"), Set.of(Role.PRESIDENT, Role.RESIDENT)));
        int own = report(presidentInTheBuilding, "OTHER", "Noise.");

        issues(presidentInTheBuilding, "").andExpect(jsonPath("$[*].id", contains(own, issue)));
        issues(presidentInTheBuilding, "?mine=true").andExpect(jsonPath("$[*].id", contains(own)));
    }

    @Test
    void companiesAreListedByNameAndCanBeEdited() throws Exception {
        int lift = addCompany("abc Lift");
        manage(get("/service-companies"), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains("abc Lift", "AquaFix")));

        manage(put("/service-companies/" + lift), companyBody("Zeta", "new@zeta.test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(lift))
                .andExpect(jsonPath("$.name").value("Zeta"))
                .andExpect(jsonPath("$.domain").value("PLUMBING"))
                .andExpect(jsonPath("$.email").value("new@zeta.test"))
                .andExpect(jsonPath("$.phone").value("0264 123 456"));
    }

    @Test
    void invalidCompanyGets400() throws Exception {
        manage(post("/service-companies"), "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Enter the name of the company."))
                .andExpect(jsonPath("$.fields.domain").value("Choose a domain."))
                .andExpect(jsonPath("$.fields.email").value("Enter the email address."))
                .andExpect(jsonPath("$.fields.phone").value("Enter the phone number."));
        manage(post("/service-companies"), companyBody("X", "wrong"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.email").value("Enter a valid email address."));
    }

    @Test
    void companyWithWorkInProgressIsNotDeleted() throws Exception {
        assign(issue, company, null).andExpect(status().isOk());

        manage(delete("/service-companies/" + company), null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The company has issues in progress."));

        changeStatus(issue, "RESOLVED", null).andExpect(status().isOk());
        manage(delete("/service-companies/" + company), null).andExpect(status().isNoContent());
        view("/issues/" + issue, resident)
                .andExpect(jsonPath("$.serviceCompany").isEmpty())
                .andExpect(jsonPath("$.history[1].comment").value("Assigned to AquaFix."));
        manage(delete("/service-companies/" + company), null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Company not found."));
    }

    @Test
    void simultaneousChangesCountOnce() throws Exception {
        Callable<Integer> start = () -> statusOf(changeStatus(issue, "IN_PROGRESS", null));
        try (ExecutorService threads = Executors.newFixedThreadPool(3)) {
            List<Future<Integer>> answers = threads.invokeAll(List.of(start, start, start));
            assertThat(List.of(answers.get(0).get(), answers.get(1).get(), answers.get(2).get()))
                    .containsExactlyInAnyOrder(200, 409, 409);
        }
        view("/issues/" + issue, resident).andExpect(jsonPath("$.history.length()").value(2));
    }

    @Test
    void companyDeletedWhileAssignedNeverLeavesAnIssueInProgressWithoutIt() throws Exception {
        for (int round = 0; round < 5; round++) {
            int target = report(resident, "PLUMBING", "Round " + round);
            int candidate = addCompany("Round" + round);
            Callable<Integer> assign = () -> statusOf(assign(target, candidate, null));
            Callable<Integer> remove = () -> statusOf(manage(delete("/service-companies/" + candidate), null));
            try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
                List<Future<Integer>> answers = threads.invokeAll(List.of(assign, remove));
                assertThat(List.of(answers.get(0).get(), answers.get(1).get()))
                        .isIn(List.of(200, 409), List.of(404, 204));
            }
        }
    }

    @Test
    void anotherAssociationCannotBeReached() throws Exception {
        String assignment = "{\"serviceCompanyId\":" + company + ",\"note\":null}";
        String newStatus = "{\"status\":\"IN_PROGRESS\",\"comment\":null}";
        int otherCompany = JsonPath.read(send(post("/service-companies"), otherAdministrator, otherAssociationId,
                companyBody("Foreign", "f@foreign.test")).andReturn().getResponse().getContentAsString(), "$.id");

        assign(issue, otherCompany, null).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Company not found."));
        send(put("/issues/" + issue + "/assignment"), otherAdministrator, otherAssociationId, assignment)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Issue not found."));
        send(put("/issues/" + issue + "/status"), otherAdministrator, otherAssociationId, newStatus)
                .andExpect(status().isNotFound());
        send(put("/service-companies/" + company), otherAdministrator, otherAssociationId,
                companyBody("X", "x@x.test")).andExpect(status().isNotFound());
        send(delete("/service-companies/" + company), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(get("/issues"), otherAdministrator, otherAssociationId, null)
                .andExpect(jsonPath("$.length()").value(0));
        send(get("/issues"), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(get("/service-companies"), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(get("/issues"), administrator, null, null).andExpect(status().isBadRequest());
    }

    @Test
    void onlyTheAdministratorManages() throws Exception {
        String assignment = "{\"serviceCompanyId\":" + company + ",\"note\":null}";
        String newStatus = "{\"status\":\"IN_PROGRESS\",\"comment\":null}";
        for (String token : List.of(president, resident)) {
            send(put("/issues/" + issue + "/assignment"), token, null, assignment).andExpect(status().isForbidden());
            send(put("/issues/" + issue + "/status"), token, null, newStatus).andExpect(status().isForbidden());
            send(get("/service-companies"), token, null, null).andExpect(status().isForbidden());
            send(post("/service-companies"), token, null, companyBody("X", "x@x.test"))
                    .andExpect(status().isForbidden());
            send(delete("/service-companies/" + company), token, null, null).andExpect(status().isForbidden());
        }
        mvc.perform(put("/issues/1/assignment")).andExpect(status().isUnauthorized());
        mvc.perform(put("/issues/1/status")).andExpect(status().isUnauthorized());
        mvc.perform(get("/service-companies")).andExpect(status().isUnauthorized());
    }

    private static int statusOf(ResultActions answer) {
        return answer.andReturn().getResponse().getStatus();
    }

    private ResultActions manage(MockHttpServletRequestBuilder request, String body) throws Exception {
        return send(request, administrator, associationId, body);
    }

    private ResultActions view(String path, String token) throws Exception {
        return send(get(path), token, null, null);
    }

    private ResultActions issues(String token, String query) throws Exception {
        return send(get("/issues" + query), token, associationId, null);
    }

    private ResultActions assign(int issueId, int companyId, String note) throws Exception {
        String quotedNote = note == null ? "null" : "\"" + note + "\"";
        return manage(put("/issues/" + issueId + "/assignment"),
                "{\"serviceCompanyId\":" + companyId + ",\"note\":" + quotedNote + "}");
    }

    private ResultActions changeStatus(int issueId, String newStatus, String comment) throws Exception {
        String quotedComment = comment == null ? "null" : "\"" + comment + "\"";
        return manage(put("/issues/" + issueId + "/status"),
                "{\"status\":\"" + newStatus + "\",\"comment\":" + quotedComment + "}");
    }

    private int addCompany(String name) throws Exception {
        String email = "office@" + name.toLowerCase().replace(" ", "") + ".test";
        return JsonPath.read(manage(post("/service-companies"), companyBody(name, email))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private static String companyBody(String name, String email) {
        return "{\"name\":\"" + name + "\",\"domain\":\"PLUMBING\",\"email\":\"" + email
                + "\",\"phone\":\"0264 123 456\"}";
    }

    private int report(String token, String category, String description) throws Exception {
        return JsonPath.read(mvc.perform(multipart("/issues").param("category", category)
                        .param("description", description).header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private Long createApartment(String number) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                associationId);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "SELECT association_id, id, ?, 3, 50, 0.5 FROM staircases WHERE association_id = ? RETURNING id",
                Long.class, number, associationId);
    }

    private User createUser(String firstName, Long userAssociationId, Long userApartmentId, Set<Role> roles) {
        User user = new User(firstName, "User", UUID.randomUUID() + "@qvorum.test", "", roles);
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ?, apartment_id = ?, phone = ? WHERE id = ?",
                userAssociationId, userApartmentId, userApartmentId == null ? "0722000111" : "0733000222",
                user.getId());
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
