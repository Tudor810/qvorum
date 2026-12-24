package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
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
import java.net.URI;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

@SpringBootTest(properties = "qvorum.upload-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class IssueIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 7};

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
        resident = login(createUser(associationId, createApartment(associationId, "7"), Role.RESIDENT));
        neighbour = login(createUser(associationId, createApartment(associationId, "8"), Role.RESIDENT));
        otherResident = login(createUser(
                otherAssociationId, createApartment(otherAssociationId, "7"), Role.RESIDENT));
        president = login(createUser(associationId, null, Role.PRESIDENT));
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
    }

    @Test
    void reportedIssueStartsAsNew() throws Exception {
        String body = report(resident, "PLUMBING", "  The pipe leaks. ", null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.apartmentNumber").value("7"))
                .andExpect(jsonPath("$.category").value("PLUMBING"))
                .andExpect(jsonPath("$.description").value("The pipe leaks."))
                .andExpect(jsonPath("$.photoUrl").hasJsonPath())
                .andExpect(jsonPath("$.photoUrl").isEmpty())
                .andExpect(jsonPath("$.status").value("NEW"))
                .andExpect(jsonPath("$.serviceCompany").hasJsonPath())
                .andExpect(jsonPath("$.serviceCompany").isEmpty())
                .andExpect(jsonPath("$.history.length()").value(1))
                .andExpect(jsonPath("$.history[0].status").value("NEW"))
                .andExpect(jsonPath("$.history[0].comment").isEmpty())
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(body, "$.createdAt")).endsWith("Z")
                .isEqualTo(JsonPath.read(body, "$.history[0].changedAt"));
    }

    @Test
    void onlyTheAdministratorOfTheBuildingIsNotified() throws Exception {
        int id = reportAndGetId(resident, "The pipe leaks.");

        view("/notifications", administrator, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("ISSUE_UPDATE"))
                .andExpect(jsonPath("$[0].title").value("New issue report from apartment 7"))
                .andExpect(jsonPath("$[0].message").value("The pipe leaks."))
                .andExpect(jsonPath("$[0].referenceId").value(id));
        for (String token : new String[] {otherAdministrator, resident, neighbour, president}) {
            view("/notifications", token, null).andExpect(jsonPath("$.length()").value(0));
        }
    }

    @Test
    void photoIsSavedAndOpensWithItsLink() throws Exception {
        String body = report(resident, "ELEVATOR", "Stuck.", PNG)
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        mvc.perform(get(URI.create(JsonPath.read(body, "$.photoUrl"))))
                .andExpect(status().isOk())
                .andExpect(content().bytes(PNG));
    }

    @Test
    void emptyPhotoFieldCountsAsNoPhoto() throws Exception {
        report(resident, "OTHER", "Noise.", new byte[0])
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.photoUrl").isEmpty());
    }

    @Test
    void fileThatIsNotAPhotoGets400AndNothingIsSaved() throws Exception {
        report(resident, "OTHER", "Noise.", new byte[] {1, 2, 3, 4})
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Only JPEG and PNG photos are accepted."));

        view("/issues", resident, null).andExpect(jsonPath("$.length()").value(0));
        view("/notifications", administrator, null).andExpect(jsonPath("$.length()").value(0));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   "})
    void descriptionIsRequired(String description) throws Exception {
        report(resident, "PLUMBING", description, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The description is required."));
    }

    @Test
    void missingFieldsGet400() throws Exception {
        mvc.perform(multipart("/issues").header("Authorization", "Bearer " + resident))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.category").value("Choose a category."));
        mvc.perform(multipart("/issues").param("category", "OTHER").header("Authorization", "Bearer " + resident))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The description is required."));
    }

    @Test
    void unknownCategoryGets400() throws Exception {
        report(resident, "PARTY", "Loud music.", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.category").value("Choose a category."));
    }

    @Test
    void listShowsOnlyMyApartmentsIssuesNewestFirst() throws Exception {
        int first = reportAndGetId(resident, "First.");
        int second = reportAndGetId(resident, "Second.");
        reportAndGetId(neighbour, "Not mine.");

        view("/issues", resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(second))
                .andExpect(jsonPath("$[1].id").value(first))
                .andExpect(jsonPath("$[1].history.length()").value(1));
    }

    @Test
    void detailsShowTheCompanyAndTheHistoryOldestFirst() throws Exception {
        int id = reportAndGetId(resident, "The pipe leaks.");
        startWork(id);

        for (String path : new String[] {"/issues/" + id, "/issues"}) {
            String issue = path.equals("/issues") ? "$[0]" : "$";
            view(path, resident, null)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath(issue + ".status").value("IN_PROGRESS"))
                    .andExpect(jsonPath(issue + ".serviceCompany.name").value("AquaFix"))
                    .andExpect(jsonPath(issue + ".serviceCompany.domain").value("PLUMBING"))
                    .andExpect(jsonPath(issue + ".history.length()").value(2))
                    .andExpect(jsonPath(issue + ".history[0].status").value("NEW"))
                    .andExpect(jsonPath(issue + ".history[1].status").value("IN_PROGRESS"))
                    .andExpect(jsonPath(issue + ".history[1].comment").value("On Monday."));
        }
    }

    @Test
    void administratorAndPresidentOfTheBuildingSeeTheDetails() throws Exception {
        int id = reportAndGetId(resident, "The pipe leaks.");

        view("/issues/" + id, administrator, associationId).andExpect(status().isOk());
        view("/issues/" + id, president, null).andExpect(status().isOk());
    }

    @Test
    void othersCannotSeeTheDetails() throws Exception {
        int id = reportAndGetId(resident, "The pipe leaks.");

        view("/issues/" + id, neighbour, null).andExpect(status().isForbidden());
        view("/issues/" + id, otherResident, null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Issue not found."));
        view("/issues/" + id, otherAdministrator, otherAssociationId).andExpect(status().isNotFound());
        view("/issues/" + id, otherAdministrator, associationId).andExpect(status().isForbidden());
        view("/issues/999999", resident, null).andExpect(status().isNotFound());
    }

    @Test
    void onlyResidentsWithAnApartmentCanReport() throws Exception {
        report(administrator, "OTHER", "Noise.", null).andExpect(status().isForbidden());
        report(president, "OTHER", "Noise.", null).andExpect(status().isForbidden());

        String withoutApartment = login(createUser(associationId, null, Role.RESIDENT));
        report(withoutApartment, "OTHER", "Noise.", null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Your account is not linked to an apartment."));
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get("/issues")).andExpect(status().isUnauthorized());
        mvc.perform(get("/issues/1")).andExpect(status().isUnauthorized());
        mvc.perform(multipart("/issues")).andExpect(status().isUnauthorized());
    }

    private void startWork(int issueId) {
        Long companyId = jdbc.queryForObject("INSERT INTO service_companies (association_id, name, domain, email) "
                + "VALUES (?, 'AquaFix', 'PLUMBING', 'office@aquafix.test') RETURNING id", Long.class, associationId);
        jdbc.update("UPDATE issue_reports SET status = 'IN_PROGRESS', service_company_id = ? WHERE id = ?",
                companyId, issueId);
        jdbc.update("INSERT INTO issue_status_changes (issue_id, status, comment) "
                + "VALUES (?, 'IN_PROGRESS', 'On Monday.')", issueId);
    }

    private ResultActions report(String token, String category, String description, byte[] photo) throws Exception {
        MockMultipartHttpServletRequestBuilder request = multipart("/issues");
        if (photo != null) {
            request.file(new MockMultipartFile("photo", "issue.png", "image/png", photo));
        }
        request.param("category", category).param("description", description);
        request.header("Authorization", "Bearer " + token);
        return mvc.perform(request);
    }

    private int reportAndGetId(String token, String description) throws Exception {
        return JsonPath.read(report(token, "PLUMBING", description, null)
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private ResultActions view(String path, String token, Long selectedAssociation) throws Exception {
        var request = get(path).header("Authorization", "Bearer " + token);
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        return mvc.perform(request);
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

    private String login(User user) throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
