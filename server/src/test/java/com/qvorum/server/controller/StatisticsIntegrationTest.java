package com.qvorum.server.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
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
import java.time.LocalDate;
import java.util.List;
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
class StatisticsIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String AUTUMN = "?from=2026-09&to=2026-11";
    private static final String COLD_WATER = AUTUMN + "&meterType=COLD_WATER";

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
    private Long apartment1;
    private Long apartment2;
    private Long otherApartment;
    private String administrator;
    private String otherAdministrator;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        apartment1 = createApartment(associationId, "1");
        apartment2 = createApartment(associationId, "2");
        otherApartment = createApartment(otherAssociationId, "1");
    }

    @Test
    void consumptionIsAddedUpPerMonthWithoutGaps() throws Exception {
        Long first = createMeter(apartment1, "COLD_WATER");
        Long second = createMeter(apartment2, "COLD_WATER");
        Long removed = createMeter(apartment2, "COLD_WATER");
        createReading(first, "2026-08", "99");
        createReading(first, "2026-09", "5.125");
        createReading(second, "2026-09", "3.5");
        createReading(removed, "2026-09", "1");
        jdbc.update("UPDATE meters SET removed_at = NOW() WHERE id = ?", removed);
        createReading(first, "2026-11", "4");
        createReading(first, "2026-12", "99");
        createReading(createMeter(apartment1, "GAS"), "2026-09", "50");
        createReading(createMeter(otherApartment, "COLD_WATER"), "2026-09", "50");

        statistics("consumption" + COLD_WATER)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].month", contains("2026-09", "2026-10", "2026-11")))
                .andExpect(jsonPath("$[0].value").value(9.625))
                .andExpect(jsonPath("$[1].value").value(0))
                .andExpect(jsonPath("$[2].value").value(4.0))
                .andExpect(jsonPath("$[*].unit", everyItem(is("m³"))));
        statistics("consumption" + AUTUMN + "&meterType=GAS").andExpect(jsonPath("$[0].value").value(50.0));
    }

    @Test
    void expensesAreGroupedByCategoryFromTheLargest() throws Exception {
        createInvoice(associationId, "2026-09", "Cold water", 60000, "VALID");
        createInvoice(associationId, "2026-11", "Cold water", 40000, "VALID");
        createInvoice(associationId, "2026-10", "Cleaning", 30000, "VALID");
        createInvoice(associationId, "2026-11", "cleaning", 10000, "VALID");
        createInvoice(associationId, "2026-10", "Repairs", 60000, "VALID");
        createInvoice(associationId, "2026-10", "Lift", 900000, "REJECTED");
        createInvoice(associationId, "2026-10", "Roof", 900000, "PENDING_APPROVAL");
        createInvoice(associationId, "2026-08", "Repairs", 900000, "VALID");
        createInvoice(associationId, "2026-12", "Repairs", 900000, "VALID");
        createInvoice(otherAssociationId, "2026-10", "Repairs", 900000, "VALID");

        statistics("expenses" + AUTUMN)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].amount", contains(100000, 60000, 40000)))
                .andExpect(jsonPath("$[*].percent", contains(50.0, 30.0, 20.0)))
                .andExpect(jsonPath("$[0].category").value("Cold water"))
                .andExpect(jsonPath("$[1].category").value("Repairs"));
        statistics("expenses?from=2020-01&to=2020-02").andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void percentagesHaveOneDecimal() throws Exception {
        for (String category : List.of("A", "B", "C")) {
            createInvoice(associationId, "2026-10", category, 100, "VALID");
        }

        statistics("expenses" + AUTUMN).andExpect(jsonPath("$[*].percent", contains(33.3, 33.3, 33.3)));
    }

    @Test
    void collectionsCountEachMonthsOwnCosts() throws Exception {
        Long september = createBill(associationId, "2026-09", "PUBLISHED");
        createItem(september, apartment1, 0, 0, 20000, "PAID");
        createItem(september, apartment2, 0, 0, 10000, "UNPAID");
        Long november = createBill(associationId, "2026-11", "PUBLISHED");
        createItem(november, apartment1, 0, 0, 7000, "PAID");
        createItem(november, apartment2, 10000, 300, 15300, "UNPAID");
        createItem(createBill(associationId, "2026-10", "DRAFT"), apartment1, 0, 0, 900, "UNPAID");
        createItem(createBill(otherAssociationId, "2026-09", "PUBLISHED"), otherApartment, 0, 0, 900, "PAID");

        statistics("collections" + AUTUMN)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].month", contains("2026-09", "2026-10", "2026-11")))
                .andExpect(jsonPath("$[*].collected", contains(20000, 0, 7000)))
                .andExpect(jsonPath("$[*].outstanding", contains(10000, 0, 5000)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"consumption", "expenses", "collections"})
    void invalidPeriodGets400(String statistic) throws Exception {
        String type = "&meterType=GAS";
        for (String period : List.of("?from=2026-11&to=2026-10", "?from=2026-11", "?to=2026-11", "?x=1")) {
            statistics(statistic + period + type)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("The period is invalid."));
        }
        statistics(statistic + "?from=2022-01&to=2027-01" + type)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a period of at most 60 months."));
        statistics(statistic + "?from=2022-01&to=2026-12" + type).andExpect(status().isOk());
        statistics(statistic + "?from=2026-10&to=2026-10" + type).andExpect(status().isOk());
        statistics(statistic + "?from=2026-13&to=2027-01" + type).andExpect(status().isBadRequest());
    }

    @Test
    void consumptionNeedsAMeterType() throws Exception {
        statistics("consumption" + AUTUMN)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a meter type."));
        statistics("consumption" + AUTUMN + "&meterType=STEAM").andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {"consumption", "expenses", "collections"})
    void onlyTheAdministratorAndThePresidentHaveAccess(String statistic) throws Exception {
        String path = "/statistics/" + statistic + COLD_WATER;
        String president = login(createUser(associationId, null, Role.PRESIDENT));
        String resident = login(createUser(associationId, apartment1, Role.RESIDENT));

        send(get(path), president, null, null).andExpect(status().isOk());
        send(get(path), resident, null, null).andExpect(status().isForbidden());
        send(get(path), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(get(path), administrator, null, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
    }

    private ResultActions statistics(String path) throws Exception {
        return send(get("/statistics/" + path), administrator, associationId, null);
    }

    private static LocalDate firstDay(String month) {
        return LocalDate.parse(month + "-01");
    }

    private Long createMeter(Long apartmentId, String type) {
        return jdbc.queryForObject(
                "INSERT INTO meters (apartment_id, type, serial_number) VALUES (?, ?, ?) RETURNING id",
                Long.class, apartmentId, type, UUID.randomUUID().toString());
    }

    private void createReading(Long meterId, String month, String consumption) {
        jdbc.update("INSERT INTO meter_readings (meter_id, month, value, consumption) VALUES (?, ?, 100, ?)",
                meterId, firstDay(month), new BigDecimal(consumption));
    }

    private void createInvoice(Long invoiceAssociation, String month, String category, long amount, String status) {
        jdbc.update("INSERT INTO invoices (association_id, supplier, number, issue_date, month, category, amount, "
                + "split_method, status) VALUES (?, 'Supplier', '1', ?, ?, ?, ?, 'SHARE', ?)",
                invoiceAssociation, firstDay(month), firstDay(month), category, amount, status);
    }

    private Long createBill(Long billAssociation, String month, String status) {
        return jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                + "VALUES (?, ?, ?, ?) RETURNING id",
                Long.class, billAssociation, firstDay(month), status, firstDay(month).plusDays(50));
    }

    private void createItem(Long billId, Long apartmentId, long arrears, long penalties, long total, String status) {
        jdbc.update("INSERT INTO bill_items (bill_id, apartment_id, arrears, penalties, total, status) "
                + "VALUES (?, ?, ?, ?, ?, ?)", billId, apartmentId, arrears, penalties, total, status);
    }

    private Long createApartment(Long apartmentAssociation, String number) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                apartmentAssociation);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "SELECT association_id, id, ?, 0, 50, 0.5 FROM staircases WHERE association_id = ? RETURNING id",
                Long.class, number, apartmentAssociation);
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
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
        String answer = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(answer, "$.token");
    }
}
