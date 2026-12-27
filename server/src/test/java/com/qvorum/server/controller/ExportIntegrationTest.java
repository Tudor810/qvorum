package com.qvorum.server.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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
import java.time.ZoneId;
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
class ExportIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String PAYMENTS_HEADER =
            "\uFEFFPaid on;Receipt number;Apartment;Paid by;Bill;Method;Amount (RON)\r\n";
    private static final String ARREARS_HEADER =
            "\uFEFFApartment;Resident;Amount due (RON);Days late;Penalties (RON);Total (RON)\r\n";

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

    private final LocalDate today = LocalDate.now(ZoneId.of("Europe/Bucharest"));
    private final String receipt = UUID.randomUUID().toString().substring(0, 8);
    private Long associationId;
    private Long otherAssociationId;
    private Long apartment1;
    private Long apartment2;
    private Long apartment10;
    private Long bill;
    private Long item1;
    private String administrator;
    private String otherAdministrator;
    private String resident;
    private String president;

    @BeforeEach
    void createPublishedBill() throws Exception {
        User administratorUser = createUser("Boss", "One", null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser("Boss", "Two", null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        president = login(createUser("P", "P", associationId, null, Role.PRESIDENT));
        apartment10 = createApartment("10");
        apartment1 = createApartment("1");
        apartment2 = createApartment("2");
        resident = login(createUser("Ștefan", "Țurcanu", associationId, apartment1, Role.RESIDENT));
        createUser("=cmd", "Pop;Ana", associationId, apartment2, Role.RESIDENT);
        bill = createBill("2026-03-01", "PUBLISHED", today.minusDays(40));
        Long water = createInvoice("Cold water");
        Long cleaning = createInvoice("Cleaning");
        Long moreCleaning = createInvoice("cleaning");
        item1 = createItem(bill, apartment1, 1000, 50, 22050, "PAID");
        addLines(item1, water, 15000, cleaning, 4000, moreCleaning, 2000);
        Long item2 = createItem(bill, apartment2, 0, 0, 16005, "UNPAID");
        addLines(item2, water, 9005, cleaning, 4000, moreCleaning, 3000);
        Long item10 = createItem(bill, apartment10, 0, 0, 9000, "UNPAID");
        addLines(item10, water, 6000, cleaning, 2000, moreCleaning, 1000);
    }

    @Test
    void billHasAColumnPerCategoryAndATotalRow() throws Exception {
        export("bill?month=2026-03")
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/csv;charset=UTF-8"))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"qvorum-bill-2026-03.csv\""))
                .andExpect(content().string(
                        "\uFEFFStaircase;Apartment;Resident;Cold water;Cleaning;Arrears;Penalties;Total;Status\r\n"
                                + "A;1;Ștefan Țurcanu;150,00;60,00;10,00;0,50;220,50;PAID\r\n"
                                + "A;2;\"'=cmd Pop;Ana\";90,05;70,00;0,00;0,00;160,05;UNPAID\r\n"
                                + "A;10;;60,00;30,00;0,00;0,00;90,00;UNPAID\r\n"
                                + "TOTAL;;;300,05;160,00;10,00;0,50;470,55;\r\n"));
    }

    @Test
    void onlyPublishedMonthsHaveABillToExport() throws Exception {
        createBill("2026-04-01", "DRAFT", today);

        for (String month : List.of("2026-04", "2026-05")) {
            export("bill?month=" + month)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.message").value("There is no bill for this month."));
        }
        export("bill?month=March").andExpect(status().isBadRequest());
        export("bill").andExpect(status().isBadRequest());
    }

    @Test
    void successfulPaymentsAreListedByDateInRomanianTime() throws Exception {
        createPayment("CARD", "SUCCEEDED", "b", "2026-04-30 20:59:59", "Ana Pop");
        createPayment("CASH", "SUCCEEDED", "a", "2026-03-31 21:00:00", "=Trick");
        createPayment("CASH", "SUCCEEDED", "early", "2026-03-31 20:59:59", "Too Early");
        createPayment("CASH", "SUCCEEDED", "late", "2026-04-30 21:00:00", "Too Late");
        createPayment("CARD", "FAILED", null, null, "Failed");

        export("payments?from=2026-04-01&to=2026-04-30")
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition",
                        "attachment; filename=\"qvorum-payments-2026-04-01-2026-04-30.csv\""))
                .andExpect(content().string(PAYMENTS_HEADER
                        + "2026-04-01;" + receipt + "a;1;'=Trick;2026-03;CASH;220,50\r\n"
                        + "2026-04-30;" + receipt + "b;1;Ana Pop;2026-03;CARD;220,50\r\n"));
        export("payments?from=2026-05-02&to=2026-05-02").andExpect(content().string(PAYMENTS_HEADER));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "", "?from=2026-04-01", "?to=2026-04-01", "?from=2026-04-02&to=2026-04-01", "?from=1999-12-31&to=2026-01-01",
        "?from=2026-01-01&to=2100-01-02"
    })
    void invalidPeriodGets400(String period) throws Exception {
        export("payments" + period)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The period is invalid."));
    }

    @Test
    void arrearsAreTheOnesOfTheArrearsPage() throws Exception {
        String two = "2;\"'=cmd Pop;Ana\";160,05;40;3,20;163,25\r\n";
        export("arrears")
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition",
                        "attachment; filename=\"qvorum-arrears-" + today + ".csv\""))
                .andExpect(content().string(ARREARS_HEADER + two + "10;;90,00;40;1,80;91,80\r\n"));
        export("arrears?date=" + today.minusDays(60)).andExpect(content().string(ARREARS_HEADER));
        export("arrears?date=yesterday").andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {"bill?month=2026-03", "payments?from=2026-01-01&to=2026-12-31", "arrears"})
    void onlyTheAdministratorOfTheAssociationExports(String path) throws Exception {
        String url = "/exports/" + path;
        for (String token : List.of(president, resident)) {
            send(get(url), token, null, null).andExpect(status().isForbidden());
        }
        send(get(url), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(get(url), administrator, null, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
        mvc.perform(get(url)).andExpect(status().isUnauthorized());
    }

    @Test
    void anotherAssociationsDataIsNotExported() throws Exception {
        createPayment("CASH", "SUCCEEDED", "x", "2026-04-15 10:00:00", "Ana Pop");

        send(get("/exports/bill?month=2026-03"), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(get("/exports/payments?from=2026-01-01&to=2026-12-31"), otherAdministrator, otherAssociationId, null)
                .andExpect(content().string(PAYMENTS_HEADER));
        send(get("/exports/arrears"), otherAdministrator, otherAssociationId, null)
                .andExpect(content().string(ARREARS_HEADER));
    }

    @Test
    void errorsAreJsonAlsoWhenACsvIsAskedFor() throws Exception {
        mvc.perform(get("/exports/bill?month=2020-01").accept("text/csv")
                        .header("Authorization", "Bearer " + administrator)
                        .header("X-Association-Id", associationId))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("There is no bill for this month."));
    }

    private ResultActions export(String path) throws Exception {
        return send(get("/exports/" + path), administrator, associationId, null);
    }

    private Long createBill(String month, String status, LocalDate dueDate) {
        return jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                + "VALUES (?, ?, ?, ?) RETURNING id",
                Long.class, associationId, LocalDate.parse(month), status, dueDate);
    }

    private Long createItem(Long billId, Long apartmentId, long arrears, long penalties, long total, String status) {
        return jdbc.queryForObject("INSERT INTO bill_items (bill_id, apartment_id, arrears, penalties, total, status) "
                + "VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
                Long.class, billId, apartmentId, arrears, penalties, total, status);
    }

    private Long createInvoice(String category) {
        return jdbc.queryForObject("INSERT INTO invoices (association_id, supplier, number, issue_date, month, "
                + "category, amount, split_method, status) VALUES (?, 'S', '1', '2026-04-01', '2026-03-01', ?, 100, "
                + "'SHARE', 'VALID') RETURNING id", Long.class, associationId, category);
    }

    private void addLines(Long itemId, long... invoicesAndAmounts) {
        for (int i = 0; i < invoicesAndAmounts.length; i += 2) {
            jdbc.update("INSERT INTO bill_lines (bill_item_id, invoice_id, amount) VALUES (?, ?, ?)",
                    itemId, invoicesAndAmounts[i], invoicesAndAmounts[i + 1]);
        }
    }

    private void createPayment(String method, String status, String suffix, String paidAt, String payer) {
        jdbc.update("INSERT INTO payments (bill_item_id, amount, method, status, receipt_number, paid_at, payer_name) "
                + "VALUES (?, 22050, ?, ?, ?, ?::timestamp, ?)",
                item1, method, status, suffix == null ? null : receipt + suffix, paidAt, payer);
    }

    private Long createApartment(String number) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                associationId);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "SELECT association_id, id, ?, 0, 50, 0.5 FROM staircases WHERE association_id = ? RETURNING id",
                Long.class, number, associationId);
    }

    private User createUser(String firstName, String lastName, Long userAssociationId, Long userApartmentId, Role role) {
        User user = new User(firstName, lastName, UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ?, apartment_id = ? WHERE id = ?",
                userAssociationId, userApartmentId, user.getId());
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
