package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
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
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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
class InvoiceIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final long THRESHOLD = 500000;
    private static final String CLEANING = body("2026-10", "Cleaning", 30000, "SHARE");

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
    private String administrator;
    private String otherAdministrator;
    private String president;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        president = login(createUser(associationId, Role.PRESIDENT));
    }

    @Test
    void addedInvoiceHasTheContractFieldsAndIsListed() throws Exception {
        int id = JsonPath.read(add(CLEANING)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.supplier").value("Clean House"))
                .andExpect(jsonPath("$.number").value("F-1"))
                .andExpect(jsonPath("$.issueDate").value("2026-11-03"))
                .andExpect(jsonPath("$.month").value("2026-10"))
                .andExpect(jsonPath("$.category").value("Cleaning"))
                .andExpect(jsonPath("$.amount").value(30000))
                .andExpect(jsonPath("$.splitMethod").value("SHARE"))
                .andExpect(jsonPath("$.status").value("VALID"))
                .andReturn().getResponse().getContentAsString(), "$.id");
        int september = addAndGetId(body("2026-09", "Cleaning", 100, "SHARE"));
        int newer = addAndGetId(body("2026-10", "Repairs", 100, "SHARE"));

        list("").andExpect(status().isOk()).andExpect(jsonPath("$[*].id", contains(newer, id, september)));
        list("?month=2026-09").andExpect(jsonPath("$[*].id", contains(september)));
        list("?month=2026-08").andExpect(jsonPath("$.length()").value(0));
        list("?month=october").andExpect(status().isBadRequest());
        send(get("/invoices"), president, null, null).andExpect(jsonPath("$.length()").value(3));
    }

    @ParameterizedTest
    @CsvSource({"cold water, Cold water", "HOT WATER, Hot water", "' gas ', Gas"})
    void consumptionNeedsACategoryWithMeters(String category, String saved) throws Exception {
        add(body("2026-10", category, 100, "CONSUMPTION"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value(saved));
    }

    @Test
    void consumptionOfSomethingWithoutMetersGets400() throws Exception {
        add(body("2026-10", "Water", 100, "CONSUMPTION"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("For a split by consumption, choose Cold water, Hot water or Gas."));
        add(body("2026-10", "Water", 100, "OCCUPANTS")).andExpect(status().isCreated());
    }

    @Test
    void invalidFieldsGet400() throws Exception {
        add("{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.supplier").value("Enter the supplier."))
                .andExpect(jsonPath("$.fields.number").value("Enter the invoice number."))
                .andExpect(jsonPath("$.fields.issueDate").value("Enter the issue date."))
                .andExpect(jsonPath("$.fields.month").value("Choose the month."))
                .andExpect(jsonPath("$.fields.category").value("Enter a category."))
                .andExpect(jsonPath("$.fields.amount").value("Enter the amount."))
                .andExpect(jsonPath("$.fields.splitMethod").value("Choose how the invoice is split."));
        add(body("2026-10", "c".repeat(31), 0, "SHARE")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.category").value("Use at most 30 characters."))
                .andExpect(jsonPath("$.fields.amount").value("The amount must be greater than 0."));
    }

    @ParameterizedTest
    @ValueSource(strings = {"\"amount\":1.5", "\"month\":\"2026-13\"", "\"splitMethod\":\"EQUALLY\""})
    void unreadableValuesGet400(String field) throws Exception {
        String name = field.substring(0, field.indexOf(':'));
        add(CLEANING.replaceAll(name + ":(\"[^\"]*\"|[^,}]+)", field)).andExpect(status().isBadRequest());
    }

    @Test
    void onlyAmountsAboveTheThresholdNeedApproval() throws Exception {
        add(body("2026-10", "Repairs", THRESHOLD, "SHARE")).andExpect(jsonPath("$.status").value("VALID"));
        approvals("").andExpect(jsonPath("$.length()").value(0));

        int id = addAndGetId(body("2026-10", "Repairs", THRESHOLD + 1, "SHARE"));

        approvals("")
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("EXPENSE"))
                .andExpect(jsonPath("$[0].status").value("PENDING"))
                .andExpect(jsonPath("$[0].voteResults").hasJsonPath())
                .andExpect(jsonPath("$[0].voteResults").isEmpty())
                .andExpect(jsonPath("$[0].invoice.id").value(id))
                .andExpect(jsonPath("$[0].invoice.amount").value(THRESHOLD + 1))
                .andExpect(jsonPath("$[0].invoice.status").value("PENDING_APPROVAL"));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "APPROVED | null          | VALID    | Approved | The president approved this invoice.",
        "REJECTED | \"Too much.\" | REJECTED | Rejected | The president rejected this invoice. Reason: Too much."
    })
    void decisionChangesTheInvoiceAndNotifiesTheAdministrator(
            String decision, String reason, String invoiceStatus, String title, String message) throws Exception {
        String resident = login(createUser(associationId, Role.RESIDENT));
        int id = addAndGetId(body("2026-10", "Repairs", THRESHOLD + 1, "SHARE"));
        int requestId = requestOf(id);

        decide(requestId, decision, reason)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(decision))
                .andExpect(jsonPath("$.invoice.status").value(invoiceStatus));

        list("").andExpect(jsonPath("$[0].status").value(invoiceStatus));
        send(get("/notifications"), administrator, null, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("APPROVAL_RESULT"))
                .andExpect(jsonPath("$[0].title").value(title + ": Clean House, invoice F-1"))
                .andExpect(jsonPath("$[0].message").value(message))
                .andExpect(jsonPath("$[0].referenceId").value(requestId));
        send(get("/notifications"), resident, null, null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void changedInvoiceNeedsANewDecision() throws Exception {
        int id = addAndGetId(body("2026-10", "Repairs", THRESHOLD + 1, "SHARE"));
        int firstRequest = requestOf(id);
        decide(firstRequest, "APPROVED", "null").andExpect(status().isOk());

        edit(id, body("2026-10", "Repairs", THRESHOLD + 1, "SHARE")).andExpect(jsonPath("$.status").value("VALID"));
        assertThat(requestOf(id)).isEqualTo(firstRequest);

        edit(id, body("2026-10", "Repairs", THRESHOLD + 2, "SHARE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amount").value(THRESHOLD + 2))
                .andExpect(jsonPath("$.status").value("PENDING_APPROVAL"));
        assertThat(requestOf(id)).isNotEqualTo(firstRequest);
        decide(firstRequest, "APPROVED", "null").andExpect(status().isNotFound());

        edit(id, body("2026-10", "Repairs", 100, "SHARE")).andExpect(jsonPath("$.status").value("VALID"));
        approvals("").andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void rejectedInvoiceCanBeCorrectedOrDeleted() throws Exception {
        int id = addAndGetId(body("2026-10", "Repairs", THRESHOLD + 1, "SHARE"));
        decide(requestOf(id), "REJECTED", "\"No\"").andExpect(status().isOk());

        edit(id, body("2026-10", "Repairs", THRESHOLD, "SHARE")).andExpect(jsonPath("$.status").value("VALID"));
        int another = addAndGetId(body("2026-10", "Repairs", THRESHOLD + 1, "SHARE"));
        remove(another).andExpect(status().isNoContent());

        list("").andExpect(jsonPath("$[*].id", contains(id)));
        approvals("").andExpect(jsonPath("$.length()").value(0));
        remove(another).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Invoice not found."));
    }

    @Test
    void invoicesOfPublishedMonthsCannotChange() throws Exception {
        int september = addAndGetId(body("2026-09", "Cleaning", 100, "SHARE"));
        int november = addAndGetId(body("2026-11", "Cleaning", 100, "SHARE"));
        createBill("2026-10-01", "PUBLISHED");

        for (ResultActions refused : List.of(
                add(CLEANING),
                add(body("2026-09", "Cleaning", 100, "SHARE")),
                edit(september, body("2026-11", "Cleaning", 100, "SHARE")),
                edit(november, CLEANING),
                remove(september))) {
            refused.andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("The bill for this month is already published."));
        }
        edit(november, body("2026-12", "Cleaning", 100, "SHARE")).andExpect(status().isOk());
        list("").andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void anyChangeRemovesTheDraftOfThatMonthOnly() throws Exception {
        createBill("2026-09-01", "DRAFT");
        createBill("2026-10-01", "DRAFT");

        int id = addAndGetId(CLEANING);
        assertThat(months()).containsExactly(LocalDate.of(2026, 9, 1));

        addBillLine(createBill("2026-10-01", "DRAFT"), id);
        edit(id, CLEANING).andExpect(status().isOk());
        assertThat(months()).hasSize(2);

        edit(id, body("2026-10", "Cleaning", 40000, "SHARE")).andExpect(status().isOk());
        assertThat(months()).containsExactly(LocalDate.of(2026, 9, 1));

        addBillLine(createBill("2026-10-01", "DRAFT"), id);
        edit(id, body("2026-09", "Cleaning", 40000, "SHARE")).andExpect(status().isOk());
        assertThat(months()).isEmpty();

        addBillLine(createBill("2026-09-01", "DRAFT"), id);
        remove(id).andExpect(status().isNoContent());
        assertThat(months()).isEmpty();
    }

    @Test
    void decisionAndEditAtTheSameTimeNeverApproveTheNewAmount() throws Exception {
        for (int round = 0; round < 5; round++) {
            int id = addAndGetId(body("2026-10", "Repairs", THRESHOLD + 1, "SHARE"));
            int requestId = requestOf(id);
            Callable<Integer> approve = () -> statusOf(decide(requestId, "APPROVED", "null"));
            Callable<Integer> edit = () -> statusOf(edit(id, body("2026-10", "Repairs", THRESHOLD * 2, "SHARE")));
            try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
                List<Future<Integer>> answers = threads.invokeAll(List.of(approve, edit));
                assertThat(answers.get(0).get()).isIn(200, 404);
                assertThat(answers.get(1).get()).isEqualTo(200);
            }
            assertThat(jdbc.queryForObject("SELECT status FROM invoices WHERE id = ?", String.class, id))
                    .isEqualTo("PENDING_APPROVAL");
            assertThat(requestOf(id)).isNotEqualTo(requestId);
        }
    }

    @Test
    void anotherAssociationsInvoicesCannotBeReached() throws Exception {
        int id = addAndGetId(CLEANING);

        send(put("/invoices/" + id), otherAdministrator, otherAssociationId, CLEANING)
                .andExpect(status().isNotFound());
        send(delete("/invoices/" + id), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(get("/invoices"), otherAdministrator, otherAssociationId, null)
                .andExpect(jsonPath("$.length()").value(0));
        send(get("/invoices"), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(post("/invoices"), otherAdministrator, associationId, CLEANING).andExpect(status().isForbidden());
        send(post("/invoices"), administrator, null, CLEANING)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
    }

    @Test
    void presidentOnlyReadsAndResidentsHaveNoAccess() throws Exception {
        int id = addAndGetId(CLEANING);
        String resident = login(createUser(associationId, Role.RESIDENT));

        for (String token : List.of(president, resident)) {
            send(post("/invoices"), token, null, CLEANING).andExpect(status().isForbidden());
            send(put("/invoices/" + id), token, null, CLEANING).andExpect(status().isForbidden());
            send(delete("/invoices/" + id), token, null, null).andExpect(status().isForbidden());
        }
        send(get("/invoices"), resident, null, null).andExpect(status().isForbidden());
        mvc.perform(get("/invoices")).andExpect(status().isUnauthorized());
        mvc.perform(post("/invoices")).andExpect(status().isUnauthorized());
        mvc.perform(put("/invoices/" + id)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/invoices/" + id)).andExpect(status().isUnauthorized());
    }

    private static int statusOf(ResultActions answer) {
        return answer.andReturn().getResponse().getStatus();
    }

    private static String body(String month, String category, long amount, String splitMethod) {
        return "{\"supplier\":\" Clean House \",\"number\":\"F-1\",\"issueDate\":\"2026-11-03\",\"month\":\"" + month
                + "\",\"category\":\"" + category + "\",\"amount\":" + amount + ",\"splitMethod\":\"" + splitMethod
                + "\"}";
    }

    private ResultActions list(String query) throws Exception {
        return send(get("/invoices" + query), administrator, associationId, null);
    }

    private ResultActions add(String body) throws Exception {
        return send(post("/invoices"), administrator, associationId, body);
    }

    private int addAndGetId(String body) throws Exception {
        return JsonPath.read(add(body).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private ResultActions edit(int id, String body) throws Exception {
        return send(put("/invoices/" + id), administrator, associationId, body);
    }

    private ResultActions remove(int id) throws Exception {
        return send(delete("/invoices/" + id), administrator, associationId, null);
    }

    private ResultActions approvals(String query) throws Exception {
        return send(get("/approvals" + query), president, null, null);
    }

    private ResultActions decide(int requestId, String decision, String quotedReason) throws Exception {
        return send(put("/approvals/" + requestId), president, null,
                "{\"decision\":\"" + decision + "\",\"reason\":" + quotedReason + "}");
    }

    private int requestOf(int invoiceId) {
        return jdbc.queryForObject(
                "SELECT id FROM approval_requests WHERE invoice_id = ?", Integer.class, invoiceId);
    }

    private Long createBill(String month, String billStatus) {
        return jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                        + "VALUES (?, ?, ?, '2026-12-20') RETURNING id",
                Long.class, associationId, LocalDate.parse(month), billStatus);
    }

    private void addBillLine(Long billId, int invoiceId) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                associationId);
        jdbc.update("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                + "SELECT association_id, id, '1', 0, 50, 1 FROM staircases WHERE association_id = ? "
                + "ON CONFLICT DO NOTHING", associationId);
        jdbc.update("WITH item AS (INSERT INTO bill_items (bill_id, apartment_id, total, status) "
                + "SELECT ?, id, 100, 'UNPAID' FROM apartments WHERE association_id = ? RETURNING id) "
                + "INSERT INTO bill_lines (bill_item_id, invoice_id, amount) SELECT id, ?, 100 FROM item",
                billId, associationId, invoiceId);
    }

    private List<LocalDate> months() {
        return jdbc.queryForList("SELECT month FROM maintenance_bills WHERE association_id = ? ORDER BY month",
                LocalDate.class, associationId);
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

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, THRESHOLD)).getId();
    }

    private User createUser(Long userAssociationId, Role role) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ? WHERE id = ?", userAssociationId, user.getId());
        return user;
    }

    private String login(User user) throws Exception {
        String answer = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(answer, "$.token");
    }
}
