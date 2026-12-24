package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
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
class OccupancyIntegrationTest {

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
    private Long apartmentId;
    private Long neighbourApartmentId;
    private String resident;
    private String neighbour;
    private String president;
    private String administrator;
    private String otherAdministrator;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        apartmentId = createApartment("1");
        neighbourApartmentId = createApartment("2");
        resident = login(createUser(associationId, apartmentId, Role.RESIDENT));
        neighbour = login(createUser(associationId, neighbourApartmentId, Role.RESIDENT));
        president = login(createUser(associationId, null, Role.PRESIDENT));
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
    }

    @Test
    void apartmentWithoutADeclarationGets404() throws Exception {
        view(apartmentId, resident)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("The number of occupants was not declared yet."));
    }

    @Test
    void declarationIsSavedAndShown() throws Exception {
        declare(resident, 3, "2027-01-01")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.apartmentId").value(apartmentId))
                .andExpect(jsonPath("$.occupants").value(3))
                .andExpect(jsonPath("$.validFrom").value("2027-01-01"));

        String body = view(apartmentId, resident)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.occupants").value(3))
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(body, "$.declaredAt")).endsWith("Z");
        view(neighbourApartmentId, neighbour).andExpect(status().isNotFound());
    }

    @Test
    void lastDeclarationIsShownAndTheOlderOnesAreKept() throws Exception {
        declare(resident, 3, "2027-02-01").andExpect(status().isOk());
        declare(resident, 0, "2027-01-01").andExpect(status().isOk());

        view(apartmentId, resident)
                .andExpect(jsonPath("$.occupants").value(0))
                .andExpect(jsonPath("$.validFrom").value("2027-01-01"));
        assertThat(savedDeclarations()).isEqualTo(2);
    }

    @Test
    void negativeNumberGets400() throws Exception {
        declare(resident, -1, "2027-01-01")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The number of occupants cannot be negative."));
        assertThat(savedDeclarations()).isZero();
    }

    @Test
    void dateMustBeTheFirstDayOfAMonth() throws Exception {
        declare(resident, 2, "2027-01-02")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose the first day of a month."));
    }

    @Test
    void missingFieldsGet400() throws Exception {
        send(put(path(apartmentId)), resident, null, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.occupants").value("Enter the number of occupants."))
                .andExpect(jsonPath("$.fields.validFrom").value("Choose the first day of a month."));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"occupants\":2.5,\"validFrom\":\"2027-01-01\"}",
            "{\"occupants\":99999999999,\"validFrom\":\"2027-01-01\"}",
            "{\"occupants\":2,\"validFrom\":\"2027-13-01\"}"})
    void impossibleValuesGet400(String body) throws Exception {
        send(put(path(apartmentId)), resident, null, body).andExpect(status().isBadRequest());
        assertThat(savedDeclarations()).isZero();
    }

    @Test
    void billedMonthsCannotBeChanged() throws Exception {
        createBill(associationId, "2026-11-01", "PUBLISHED");
        createBill(associationId, "2026-12-01", "DRAFT");
        createBill(otherAssociationId, "2027-05-01", "PUBLISHED");

        for (String billedMonth : new String[] {"2026-10-01", "2026-11-01"}) {
            declare(resident, 2, billedMonth)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("This month is already billed."));
        }
        declare(resident, 2, "2026-12-01").andExpect(status().isOk());
    }

    @Test
    void residentsReachOnlyTheirOwnApartment() throws Exception {
        declare(resident, 3, "2027-01-01").andExpect(status().isOk());

        view(apartmentId, neighbour).andExpect(status().isForbidden());
        view(999999L, resident).andExpect(status().isForbidden());
        send(put(path(apartmentId)), neighbour, null, body(9, "2027-01-01")).andExpect(status().isForbidden());

        view(apartmentId, resident).andExpect(jsonPath("$.occupants").value(3));
    }

    @Test
    void administratorSeesOnlyApartmentsOfManagedAssociationsAndCannotDeclare() throws Exception {
        declare(resident, 3, "2027-01-01").andExpect(status().isOk());

        send(get(path(apartmentId)), administrator, associationId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.occupants").value(3));
        send(get(path(apartmentId)), administrator, null, null).andExpect(status().isBadRequest());
        send(get(path(apartmentId)), otherAdministrator, otherAssociationId, null).andExpect(status().isNotFound());
        send(get(path(apartmentId)), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(put(path(apartmentId)), administrator, associationId, body(1, "2027-01-01"))
                .andExpect(status().isForbidden());
    }

    @Test
    void presidentWhoIsNotAResidentHasNoAccess() throws Exception {
        view(apartmentId, president).andExpect(status().isForbidden());
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get(path(apartmentId))).andExpect(status().isUnauthorized());
        mvc.perform(put(path(apartmentId))).andExpect(status().isUnauthorized());
    }

    private ResultActions declare(String token, int occupants, String validFrom) throws Exception {
        return send(put(path(apartmentId)), token, null, body(occupants, validFrom));
    }

    private ResultActions view(Long id, String token) throws Exception {
        return send(get(path(id)), token, null, null);
    }

    private static String path(Long id) {
        return "/apartments/" + id + "/occupancy";
    }

    private static String body(int occupants, String validFrom) {
        return "{\"occupants\":" + occupants + ",\"validFrom\":\"" + validFrom + "\"}";
    }

    private int savedDeclarations() {
        return jdbc.queryForObject(
                "SELECT COUNT(*) FROM occupancy_declarations WHERE apartment_id = ?", Integer.class, apartmentId);
    }

    private void createBill(Long billAssociationId, String month, String status) {
        jdbc.update("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                + "VALUES (?, ?::date, ?, ?::date)", billAssociationId, month, status, month);
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 5, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private Long createApartment(String number) {
        Long staircaseId = jdbc.queryForObject(
                "INSERT INTO staircases (association_id, name) VALUES (?, ?) RETURNING id",
                Long.class, associationId, "S" + number);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                + "VALUES (?, ?, ?, 0, 50, 0.5) RETURNING id", Long.class, associationId, staircaseId, number);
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
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
