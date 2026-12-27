package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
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
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class AnnouncementIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String WATER_OFF =
            "{\"title\":\" Water off \",\"content\":\"No water on Monday.\",\"type\":\"PLANNED_WORK\","
                    + "\"eventDate\":\"2027-01-11\"}";
    private static final String WATER_OFF_TUESDAY =
            "{\"title\":\"Water off\",\"content\":\"No water on Tuesday.\",\"type\":\"PLANNED_WORK\","
                    + "\"eventDate\":\"2027-01-12\"}";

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
    private User resident;
    private String administrator;
    private String otherAdministrator;
    private String president;
    private String residentToken;
    private String otherResident;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        resident = createUser(associationId, Role.RESIDENT);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        president = login(createUser(associationId, Role.PRESIDENT));
        residentToken = login(resident);
        otherResident = login(createUser(otherAssociationId, Role.RESIDENT));
    }

    @Test
    void publishedAnnouncementIsReturnedAndNotifiesOnlyTheResidentsOfTheBuilding() throws Exception {
        String body = publish(WATER_OFF)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Water off"))
                .andExpect(jsonPath("$.type").value("PLANNED_WORK"))
                .andExpect(jsonPath("$.eventDate").value("2027-01-11"))
                .andExpect(jsonPath("$.read").value(false))
                .andExpect(jsonPath("$.readCount").value(0))
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(body, "$.publishedAt")).endsWith("Z");
        int id = JsonPath.read(body, "$.id");

        notificationsOf(residentToken)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("NEW_ANNOUNCEMENT"))
                .andExpect(jsonPath("$[0].title").value("Water off"))
                .andExpect(jsonPath("$[0].message").value("No water on Monday."))
                .andExpect(jsonPath("$[0].referenceId").value(id));
        notificationsOf(otherResident).andExpect(jsonPath("$.length()").value(0));
        notificationsOf(president).andExpect(jsonPath("$.length()").value(0));
        notificationsOf(administrator).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void eventDateIsOptional() throws Exception {
        publish("{\"title\":\"Hello\",\"content\":\"Text\",\"type\":\"ANNOUNCEMENT\",\"eventDate\":null}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.eventDate").hasJsonPath())
                .andExpect(jsonPath("$.eventDate").isEmpty());
    }

    @Test
    void editedAnnouncementNotifiesTheResidentsAgain() throws Exception {
        int id = publishAndGetId();

        send(put("/announcements/" + id), administrator, associationId, askingAgain(WATER_OFF_TUESDAY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.content").value("No water on Tuesday."))
                .andExpect(jsonPath("$.eventDate").value("2027-01-12"));

        notificationsOf(residentToken)
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].type").value("NEW_ANNOUNCEMENT"))
                .andExpect(jsonPath("$[0].title").value("Updated: Water off"))
                .andExpect(jsonPath("$[0].message").value("No water on Tuesday."))
                .andExpect(jsonPath("$[0].referenceId").value(id));
        notificationsOf(otherResident).andExpect(jsonPath("$.length()").value(0));
        view(id, residentToken).andExpect(jsonPath("$.content").value("No water on Tuesday."));
    }

    @Test
    void correctionWithoutANewConfirmationDoesNotNotify() throws Exception {
        int id = publishAndGetId();

        send(put("/announcements/" + id), administrator, associationId, correcting(WATER_OFF_TUESDAY))
                .andExpect(status().isOk());

        notificationsOf(residentToken).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void longTextsAreShortenedInTheNotification() throws Exception {
        String title = "t".repeat(150);
        String content = "\uD83D\uDCA7".repeat(300);
        String body = "{\"title\":\"" + title + "\",\"content\":\"%s\",\"type\":\"ANNOUNCEMENT\",\"eventDate\":null}";
        int id = JsonPath.read(publish(body.formatted("short")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");

        send(put("/announcements/" + id), administrator, associationId, askingAgain(body.formatted(content)))
                .andExpect(status().isOk());

        notificationsOf(residentToken)
                .andExpect(jsonPath("$[0].title").value("Updated: " + "t".repeat(140) + "…"))
                .andExpect(jsonPath("$[0].message").value("\uD83D\uDCA7".repeat(199) + "…"));
    }

    @Test
    void deletedAnnouncementDisappearsEvenIfSomeoneReadIt() throws Exception {
        int id = publishAndGetId();
        confirmRead(id, resident);

        send(delete("/announcements/" + id), administrator, associationId, null).andExpect(status().isNoContent());

        view(id, residentToken)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Announcement not found."));
        send(delete("/announcements/" + id), administrator, associationId, null).andExpect(status().isNotFound());
        notificationsOf(residentToken).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void readsShowWhoConfirmedForTheAdministratorAndThePresident() throws Exception {
        int id = publishAndGetId();
        createUser(associationId, Role.RESIDENT);
        confirmRead(id, resident);

        for (String token : new String[] {administrator, president}) {
            send(get("/announcements/" + id + "/reads"), token, associationId, null)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.totalResidents").value(2))
                    .andExpect(jsonPath("$.reads.length()").value(1))
                    .andExpect(jsonPath("$.reads[0].userId").value(resident.getId()))
                    .andExpect(jsonPath("$.reads[0].name").value("Test User"))
                    .andExpect(jsonPath("$.reads[0].readAt").isNotEmpty());
        }
        send(get("/announcements/" + id + "/reads"), residentToken, null, null).andExpect(status().isForbidden());
    }

    @Test
    void readsIncludeTheApartmentNumber() throws Exception {
        String seededAdministrator = login("admin@qvorum.test", "Test1234!");
        User seededResident = userRepository.findByEmail("resident@qvorum.test").orElseThrow();
        Long seededAssociation = seededResident.getAssociation().getId();
        int id = JsonPath.read(send(post("/announcements"), seededAdministrator, seededAssociation, WATER_OFF)
                .andReturn().getResponse().getContentAsString(), "$.id");
        confirmRead(id, seededResident);

        send(get("/announcements/" + id + "/reads"), seededAdministrator, seededAssociation, null)
                .andExpect(jsonPath("$.reads[0].name").value("Ana Popescu"))
                .andExpect(jsonPath("$.reads[0].apartmentNumber").value("1"));
    }

    @Test
    void listShowsTheBuildingsAnnouncementsNewestFirstWithReadState() throws Exception {
        int first = publishAndGetId();
        int second = publishAndGetId();
        confirmRead(first, resident);

        list(residentToken, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(second))
                .andExpect(jsonPath("$[0].read").value(false))
                .andExpect(jsonPath("$[1].id").value(first))
                .andExpect(jsonPath("$[1].read").value(true));
        list(administrator, associationId)
                .andExpect(jsonPath("$[1].read").value(false))
                .andExpect(jsonPath("$[1].readCount").value(1));
        list(president, null).andExpect(jsonPath("$.length()").value(2));
        list(otherResident, null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void residentsCannotReachAnotherBuildingEvenWithTheHeader() throws Exception {
        int id = publishAndGetId();

        list(otherResident, associationId).andExpect(jsonPath("$.length()").value(0));
        send(get("/announcements/" + id), otherResident, associationId, null).andExpect(status().isNotFound());
    }

    @Test
    void anotherAdministratorCannotReachTheAnnouncement() throws Exception {
        int id = publishAndGetId();

        send(post("/announcements"), otherAdministrator, associationId, WATER_OFF).andExpect(status().isForbidden());
        send(put("/announcements/" + id), otherAdministrator, associationId, askingAgain(WATER_OFF_TUESDAY))
                .andExpect(status().isForbidden());
        send(put("/announcements/" + id), otherAdministrator, otherAssociationId, askingAgain(WATER_OFF_TUESDAY))
                .andExpect(status().isNotFound());
        send(delete("/announcements/" + id), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(get("/announcements/" + id + "/reads"), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());

        view(id, residentToken).andExpect(jsonPath("$.content").value("No water on Monday."));
    }

    @Test
    void administratorMustSelectAnAssociation() throws Exception {
        list(administrator, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
        mvc.perform(get("/announcements").header("Authorization", "Bearer " + administrator)
                        .header("X-Association-Id", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
        list(administrator, 999999L).andExpect(status().isForbidden());
    }

    @Test
    void residentsAndPresidentsCannotChangeAnnouncements() throws Exception {
        int id = publishAndGetId();

        for (String token : new String[] {residentToken, president}) {
            send(post("/announcements"), token, associationId, WATER_OFF).andExpect(status().isForbidden());
            send(put("/announcements/" + id), token, associationId, askingAgain(WATER_OFF_TUESDAY))
                    .andExpect(status().isForbidden());
            send(delete("/announcements/" + id), token, associationId, null).andExpect(status().isForbidden());
        }
        view(id, residentToken).andExpect(status().isOk());
    }

    @Test
    void invalidFieldsGet400AndNobodyIsNotified() throws Exception {
        publish("{\"title\":\" \",\"content\":null,\"type\":null,\"eventDate\":null}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.title").value("Enter a title."))
                .andExpect(jsonPath("$.fields.content").value("Enter the content."))
                .andExpect(jsonPath("$.fields.type").value("Choose a type."));
        publish("{\"title\":\"" + "t".repeat(151) + "\",\"content\":\"x\",\"type\":\"ANNOUNCEMENT\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.title").value("Use at most 150 characters."));

        notificationsOf(residentToken).andExpect(jsonPath("$.length()").value(0));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"title\":\"A\",\"content\":\"B\",\"type\":\"PARTY\"}",
            "{\"title\":\"A\",\"content\":\"B\",\"type\":\"ANNOUNCEMENT\",\"eventDate\":\"2027-02-30\"}"})
    void unknownTypeOrDateGets400(String body) throws Exception {
        publish(body).andExpect(status().isBadRequest());
    }

    @Test
    void listCanBeFilteredByType() throws Exception {
        publishAndGetId();
        publish("{\"title\":\"New door\",\"content\":\"Text\",\"type\":\"BUILDING_CHANGE\",\"eventDate\":null}")
                .andExpect(status().isCreated());

        send(get("/announcements?type=BUILDING_CHANGE"), residentToken, null, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("New door"));
        send(get("/announcements?type=ANNOUNCEMENT"), residentToken, null, null)
                .andExpect(jsonPath("$.length()").value(0));
        send(get("/announcements?type=BUILDING_CHANGE"), otherResident, null, null)
                .andExpect(jsonPath("$.length()").value(0));
        send(get("/announcements?type=PARTY"), residentToken, null, null).andExpect(status().isBadRequest());
    }

    @Test
    void confirmingTwiceKeepsTheFirstDate() throws Exception {
        int id = publishAndGetId();

        confirm(id, residentToken).andExpect(status().isNoContent());
        String firstDate = readDate(id);
        confirm(id, residentToken).andExpect(status().isNoContent());

        assertThat(readDate(id)).isEqualTo(firstDate).endsWith("Z");
        assertThat(Duration.between(Instant.parse(firstDate), Instant.now()).abs())
                .isLessThan(Duration.ofMinutes(1));
        view(id, residentToken).andExpect(jsonPath("$.read").value(true));
        send(get("/announcements/" + id), administrator, associationId, null)
                .andExpect(jsonPath("$.read").value(false))
                .andExpect(jsonPath("$.readCount").value(1));
    }

    @Test
    void onlyResidentsOfTheBuildingCanConfirm() throws Exception {
        int id = publishAndGetId();

        send(post("/announcements/" + id + "/read"), administrator, associationId, null)
                .andExpect(status().isForbidden());
        confirm(id, president).andExpect(status().isForbidden());
        confirm(id, otherResident)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Announcement not found."));
        confirm(999999, residentToken).andExpect(status().isNotFound());
        mvc.perform(post("/announcements/" + id + "/read")).andExpect(status().isUnauthorized());

        send(get("/announcements/" + id), administrator, associationId, null)
                .andExpect(jsonPath("$.readCount").value(0));
    }

    @Test
    void changingAnAnnouncementAsksForANewConfirmation() throws Exception {
        int id = publishAndGetId();
        int untouched = publishAndGetId();
        confirm(id, residentToken).andExpect(status().isNoContent());
        confirm(untouched, residentToken).andExpect(status().isNoContent());

        send(put("/announcements/" + id), administrator, associationId, correcting(WATER_OFF_TUESDAY))
                .andExpect(jsonPath("$.content").value("No water on Tuesday."))
                .andExpect(jsonPath("$.readCount").value(1));
        view(id, residentToken)
                .andExpect(jsonPath("$.content").value("No water on Tuesday."))
                .andExpect(jsonPath("$.read").value(true));

        send(put("/announcements/" + id), administrator, associationId, askingAgain(WATER_OFF_TUESDAY))
                .andExpect(jsonPath("$.content").value("No water on Tuesday."))
                .andExpect(jsonPath("$.readCount").value(0));
        view(id, residentToken)
                .andExpect(jsonPath("$.content").value("No water on Tuesday."))
                .andExpect(jsonPath("$.read").value(false));
        view(untouched, residentToken).andExpect(jsonPath("$.read").value(true));

        confirm(id, residentToken).andExpect(status().isNoContent());
        view(id, residentToken).andExpect(jsonPath("$.read").value(true));
    }

    @Test
    void editMustSayWhetherToAskAgain() throws Exception {
        int id = publishAndGetId();

        send(put("/announcements/" + id), administrator, associationId, WATER_OFF_TUESDAY)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.askToConfirmAgain")
                        .value("Choose whether residents must confirm again."));
        view(id, residentToken).andExpect(jsonPath("$.content").value("No water on Monday."));
    }

    @Test
    void unknownAnnouncementGets404() throws Exception {
        view(999999, residentToken).andExpect(status().isNotFound());
        send(put("/announcements/999999"), administrator, associationId, askingAgain(WATER_OFF))
                .andExpect(status().isNotFound());
        send(get("/announcements/999999/reads"), administrator, associationId, null)
                .andExpect(status().isNotFound());
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get("/announcements")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/announcements/1")).andExpect(status().isUnauthorized());
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 5, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private User createUser(Long userAssociationId, Role role) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ? WHERE id = ?", userAssociationId, user.getId());
        return user;
    }

    private ResultActions confirm(int id, String token) throws Exception {
        return send(post("/announcements/" + id + "/read"), token, null, null);
    }

    private String readDate(int id) throws Exception {
        String body = send(get("/announcements/" + id + "/reads"), administrator, associationId, null)
                .andExpect(jsonPath("$.reads.length()").value(1))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.reads[0].readAt");
    }

    private static String askingAgain(String body) {
        return body.replaceFirst("\\{", "{\"askToConfirmAgain\":true,");
    }

    private static String correcting(String body) {
        return body.replaceFirst("\\{", "{\"askToConfirmAgain\":false,");
    }

    private void confirmRead(int announcementId, User user) {
        jdbc.update("INSERT INTO announcement_reads (announcement_id, user_id) VALUES (?, ?)",
                announcementId, user.getId());
    }

    private ResultActions publish(String body) throws Exception {
        return send(post("/announcements"), administrator, associationId, body);
    }

    private int publishAndGetId() throws Exception {
        return JsonPath.read(publish(WATER_OFF).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private ResultActions view(int id, String token) throws Exception {
        return send(get("/announcements/" + id), token, null, null);
    }

    private ResultActions list(String token, Long selectedAssociation) throws Exception {
        return send(get("/announcements"), token, selectedAssociation, null);
    }

    private ResultActions notificationsOf(String token) throws Exception {
        return send(get("/notifications"), token, null, null);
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
