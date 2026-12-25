package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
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
import java.util.List;
import java.util.Set;
import java.util.UUID;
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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class BillIntegrationTest {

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
    private Long emptyApartmentId;
    private Long septemberItem;
    private Long octoberItem;
    private String resident;
    private String neighbour;
    private String president;
    private String administrator;
    private String otherAdministrator;
    private String otherPresident;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        apartmentId = createApartment("1");
        emptyApartmentId = createApartment("9");
        resident = login(createUser(associationId, apartmentId, Role.RESIDENT));
        neighbour = login(createUser(associationId, createApartment("2"), Role.RESIDENT));
        president = login(createUser(associationId, createApartment("3"), Role.PRESIDENT, Role.RESIDENT));
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        otherPresident = login(createUser(otherAssociationId, null, Role.PRESIDENT));

        septemberItem = createItem(createBill("2026-09-01", "PUBLISHED"), 0, 0, 20000, "PAID");
        octoberItem = createItem(createBill("2026-10-01", "PUBLISHED"), 20000, 640, 32985, "UNPAID");
        createLine(octoberItem, "Cold water", "CONSUMPTION", 7345);
        createLine(octoberItem, "Cleaning", "SHARE", 5000);
        createItem(createBill("2026-11-01", "DRAFT"), 0, 0, 999, "UNPAID");
    }

    @Test
    void publishedBillsAreListedNewestFirst() throws Exception {
        view(bills(apartmentId), resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].month").value("2026-10"))
                .andExpect(jsonPath("$[1].month").value("2026-09"))
                .andExpect(jsonPath("$[1].status").value("PAID"))
                .andExpect(jsonPath("$[1].lines.length()").value(0));
    }

    @Test
    void billShowsEveryAmount() throws Exception {
        view(bills(apartmentId) + "/2026-10", resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(octoberItem))
                .andExpect(jsonPath("$.billId").isNumber())
                .andExpect(jsonPath("$.apartmentId").value(apartmentId))
                .andExpect(jsonPath("$.apartmentNumber").value("1"))
                .andExpect(jsonPath("$.lines.length()").value(2))
                .andExpect(jsonPath("$.lines[0].category").value("Cold water"))
                .andExpect(jsonPath("$.lines[0].splitMethod").value("CONSUMPTION"))
                .andExpect(jsonPath("$.lines[0].amount").value(7345))
                .andExpect(jsonPath("$.lines[1].category").value("Cleaning"))
                .andExpect(jsonPath("$.arrears").value(20000))
                .andExpect(jsonPath("$.penalties").value(640))
                .andExpect(jsonPath("$.total").value(32985))
                .andExpect(jsonPath("$.dueDate").value("2026-11-20"))
                .andExpect(jsonPath("$.status").value("UNPAID"));
    }

    @Test
    void draftAndMissingBillsGet404EvenForTheAdministrator() throws Exception {
        for (String month : List.of("2026-11", "2026-01")) {
            view(bills(apartmentId) + "/" + month, resident, null)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.message").value("The bill is not published yet."));
        }
        view(bills(apartmentId) + "/2026-11", administrator, associationId).andExpect(status().isNotFound());
        view(bills(apartmentId) + "/2026-13", resident, null).andExpect(status().isBadRequest());
    }

    @Test
    void paymentHistoryShowsFailedPaymentsToo() throws Exception {
        createPayment("CARD", "FAILED", null);
        Long cash = createPayment("CASH", "SUCCEEDED", "R-" + UUID.randomUUID().toString().substring(0, 8));

        view(payments(apartmentId), resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(cash))
                .andExpect(jsonPath("$[0].billItemId").value(septemberItem))
                .andExpect(jsonPath("$[0].month").value("2026-09"))
                .andExpect(jsonPath("$[0].amount").value(20000))
                .andExpect(jsonPath("$[0].method").value("CASH"))
                .andExpect(jsonPath("$[0].paidAt").value("2026-10-18T10:15:00Z"))
                .andExpect(jsonPath("$[1].status").value("FAILED"))
                .andExpect(jsonPath("$[1].receiptNumber").isEmpty())
                .andExpect(jsonPath("$[1].paidAt").isEmpty());
        view(payments(emptyApartmentId), administrator, associationId)
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void receiptHasTheContractFields() throws Exception {
        String receiptNumber = "R-" + UUID.randomUUID().toString().substring(0, 8);
        Long payment = createPayment("CASH", "SUCCEEDED", receiptNumber);

        view(receipt(payment), resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receiptNumber").value(receiptNumber))
                .andExpect(jsonPath("$.associationName").value("Test association"))
                .andExpect(jsonPath("$.fiscalCode").isNotEmpty())
                .andExpect(jsonPath("$.apartmentNumber").value("1"))
                .andExpect(jsonPath("$.payerName").value("Paying Tenant"))
                .andExpect(jsonPath("$.month").value("2026-09"))
                .andExpect(jsonPath("$.amount").value(20000))
                .andExpect(jsonPath("$.method").value("CASH"))
                .andExpect(jsonPath("$.paidAt").value("2026-10-18T10:15:00Z"));
    }

    @Test
    void onlySuccessfulPaymentsHaveAReceipt() throws Exception {
        for (Long payment : List.of(
                createPayment("CARD", "FAILED", null), createPayment("CARD", "PENDING", null), 999999L)) {
            view(receipt(payment), resident, null)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.message").value("Receipt not found."));
        }
    }

    @Test
    void receiptKeepsThePayerWhenTheTenantChanges() throws Exception {
        Long payment = createPayment("CASH", "SUCCEEDED", "R-" + UUID.randomUUID().toString().substring(0, 8));
        jdbc.update("UPDATE users SET first_name = 'New', last_name = 'Tenant' WHERE apartment_id = ?", apartmentId);

        view(receipt(payment), resident, null).andExpect(jsonPath("$.payerName").value("Paying Tenant"));
    }

    @Test
    void demoPaymentsGotThePayerShownBeforeTheMigration() {
        assertThat(jdbc.queryForList("SELECT payer_name FROM payments WHERE receipt_number IN ('DEMO-1', 'DEMO-4') "
                + "ORDER BY receipt_number", String.class)).containsExactly("Ana Popescu", "Apartment 4");
    }

    @Test
    void historyIsExportedAsCsv() throws Exception {
        createPayment("CARD", "FAILED", null);
        String receiptNumber = "R-" + UUID.randomUUID().toString().substring(0, 8);
        createPayment("CASH", "SUCCEEDED", receiptNumber);

        mvc.perform(get(payments(apartmentId) + "/export").accept("text/csv")
                        .header("Authorization", "Bearer " + resident))
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/csv;charset=UTF-8"))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"qvorum-payments.csv\""))
                .andExpect(content().string("\uFEFFMonth;Amount (RON);Method;Status;Receipt number;Paid at\r\n"
                        + "2026-09;200.00;CASH;SUCCEEDED;" + receiptNumber + ";2026-10-18T10:15:00Z\r\n"
                        + "2026-09;200.00;CARD;FAILED;;\r\n"));
    }

    @Test
    void exportErrorsAreStillJson() throws Exception {
        mvc.perform(get(payments(apartmentId) + "/export").accept("text/csv")
                        .header("Authorization", "Bearer " + neighbour))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("You can only access your own apartment."));
    }

    @Test
    void neighboursSeeNothing() throws Exception {
        Long payment = createPayment("CASH", "SUCCEEDED", "R-" + UUID.randomUUID().toString().substring(0, 8));

        for (String path : protectedPaths(payment)) {
            view(path, neighbour, null).andExpect(status().isForbidden());
        }
    }

    @Test
    void administratorAndPresidentSeeOnlyTheirBuilding() throws Exception {
        Long payment = createPayment("CASH", "SUCCEEDED", "R-" + UUID.randomUUID().toString().substring(0, 8));

        for (String path : protectedPaths(payment)) {
            view(path, administrator, associationId).andExpect(status().isOk());
            view(path, president, null).andExpect(status().isOk());
            view(path, administrator, null).andExpect(status().isBadRequest());
            view(path, otherAdministrator, otherAssociationId).andExpect(status().isNotFound());
            view(path, otherAdministrator, associationId).andExpect(status().isForbidden());
            view(path, otherPresident, null).andExpect(status().isNotFound());
        }
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        for (String path : protectedPaths(1L)) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
        }
    }

    @Test
    void demoBillsAddUpToTheLastBan() throws Exception {
        Long demo = jdbc.queryForObject("SELECT id FROM associations WHERE fiscal_code = 'RO12345678'", Long.class);

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM bill_items bi JOIN maintenance_bills b "
                + "ON b.id = bi.bill_id WHERE b.association_id = ?", Integer.class, demo)).isEqualTo(16);
        assertThat(jdbc.queryForList("SELECT bi.id FROM bill_items bi JOIN maintenance_bills b ON b.id = bi.bill_id "
                + "WHERE b.association_id = ? AND bi.total <> bi.arrears + bi.penalties + "
                + "(SELECT SUM(amount) FROM bill_lines WHERE bill_item_id = bi.id)", demo)).isEmpty();
        assertThat(jdbc.queryForList("SELECT i.id FROM invoices i WHERE i.association_id = ? AND i.amount <> "
                + "(SELECT SUM(amount) FROM bill_lines WHERE invoice_id = i.id)", demo)).isEmpty();
        assertThat(jdbc.queryForList("SELECT bi.id FROM bill_items bi "
                + "JOIN maintenance_bills b ON b.id = bi.bill_id "
                + "JOIN maintenance_bills pb ON pb.association_id = b.association_id "
                + "AND pb.month = b.month - INTERVAL '1 month' "
                + "JOIN bill_items p ON p.bill_id = pb.id AND p.apartment_id = bi.apartment_id "
                + "WHERE b.association_id = ? "
                + "AND bi.arrears <> CASE p.status WHEN 'UNPAID' THEN p.total ELSE 0 END", demo)).isEmpty();
    }

    @Test
    void demoResidentHasBillsAndPayments() throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"resident@qvorum.test\",\"password\":\"Test1234!\"}"))
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");
        Long demoApartment = ((Number) JsonPath.read(body, "$.user.apartmentId")).longValue();

        view(bills(demoApartment), token, null)
                .andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$[0].status").value("UNPAID"))
                .andExpect(jsonPath("$[0].lines.length()").value(5))
                .andExpect(jsonPath("$[3].status").value("PAID"));
        view(payments(demoApartment), token, null)
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].status").value("SUCCEEDED"))
                .andExpect(jsonPath("$[1].status").value("FAILED"));
    }

    private List<String> protectedPaths(Long paymentId) {
        return List.of(bills(apartmentId), bills(apartmentId) + "/2026-10", payments(apartmentId),
                payments(apartmentId) + "/export", receipt(paymentId));
    }

    private static String bills(Long id) {
        return "/apartments/" + id + "/bills";
    }

    private static String payments(Long id) {
        return "/apartments/" + id + "/payments";
    }

    private static String receipt(Long paymentId) {
        return "/payments/" + paymentId + "/receipt";
    }

    private ResultActions view(String path, String token, Long selectedAssociation) throws Exception {
        var request = get(path).header("Authorization", "Bearer " + token);
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        return mvc.perform(request);
    }

    private Long createBill(String month, String status) {
        LocalDate firstDay = LocalDate.parse(month);
        return jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                        + "VALUES (?, ?, ?, ?) RETURNING id",
                Long.class, associationId, firstDay, status, firstDay.plusMonths(1).withDayOfMonth(20));
    }

    private Long createItem(Long billId, long arrears, long penalties, long total, String status) {
        return createItem(billId, apartmentId, arrears, penalties, total, status);
    }

    private Long createItem(Long billId, Long itemApartmentId, long arrears, long penalties, long total,
            String status) {
        return jdbc.queryForObject("INSERT INTO bill_items (bill_id, apartment_id, arrears, penalties, total, status) "
                        + "VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
                Long.class, billId, itemApartmentId, arrears, penalties, total, status);
    }

    private void createLine(Long itemId, String category, String splitMethod, long amount) {
        Long invoiceId = jdbc.queryForObject("INSERT INTO invoices (association_id, supplier, number, issue_date, "
                        + "month, category, amount, split_method, status) "
                        + "VALUES (?, 'Supplier', '1', '2026-11-01', '2026-10-01', ?, ?, ?, 'VALID') RETURNING id",
                Long.class, associationId, category, amount, splitMethod);
        jdbc.update("INSERT INTO bill_lines (bill_item_id, invoice_id, amount) VALUES (?, ?, ?)",
                itemId, invoiceId, amount);
    }

    private Long createPayment(String method, String status, String receiptNumber) {
        return createPayment(septemberItem, method, status, receiptNumber);
    }

    private Long createPayment(Long itemId, String method, String status, String receiptNumber) {
        return jdbc.queryForObject("INSERT INTO payments (bill_item_id, amount, method, status, receipt_number, "
                        + "paid_at, payer_name) VALUES (?, 20000, ?, ?, ?, ?::timestamp, 'Paying Tenant') RETURNING id",
                Long.class, itemId, method, status, receiptNumber,
                receiptNumber == null ? null : "2026-10-18 10:15:00");
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test association", "Test street",
                fiscalCode, "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private Long createApartment(String number) {
        Long staircaseId = jdbc.queryForObject(
                "INSERT INTO staircases (association_id, name) VALUES (?, ?) RETURNING id",
                Long.class, associationId, "S" + number);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                + "VALUES (?, ?, ?, 0, 50, 0.25) RETURNING id", Long.class, associationId, staircaseId, number);
    }

    private User createUser(Long userAssociationId, Long userApartmentId, Role... roles) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(roles));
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
