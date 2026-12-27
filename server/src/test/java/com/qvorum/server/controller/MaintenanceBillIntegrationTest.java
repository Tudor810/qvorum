package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.PaymentGateway;
import com.qvorum.server.integration.PaymentGateway.CardPayment;
import com.qvorum.server.integration.PaymentGateway.CardStatus;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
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
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(properties = "qvorum.upload-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class MaintenanceBillIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final String CHANGED = "Something changed since the preview. Generate the bill again.";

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
    PaymentGateway gateway;

    private final LocalDate today = LocalDate.now(ZoneId.of("Europe/Bucharest"));
    private final LocalDate thisMonth = today.withDayOfMonth(1);
    private final LocalDate month = thisMonth.minusMonths(1);
    private final LocalDate dueDate = thisMonth.withDayOfMonth(20);
    private Long associationId;
    private Long otherAssociationId;
    private Long apartment1;
    private Long apartment2;
    private Long apartment3;
    private Long meter1;
    private String administrator;
    private String otherAdministrator;
    private String resident;
    private String president;

    @BeforeEach
    void createBuildingWithInvoices() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        apartment1 = createApartment("1", "0.4", 2);
        apartment2 = createApartment("2", "0.4", 3);
        apartment3 = createApartment("10", "0.2", 1);
        meter1 = createMeter(apartment1, "COLD_WATER", "5");
        createMeter(apartment2, "COLD_WATER", "3");
        createMeter(apartment3, "COLD_WATER", "2");
        resident = login(createUser(associationId, apartment1, Role.RESIDENT));
        president = login(createUser(associationId, null, Role.PRESIDENT));
        createInvoice("Cold water", 30000, "CONSUMPTION", "VALID");
        createInvoice("Waste", 6000, "OCCUPANTS", "VALID");
        createInvoice("Cleaning", 10000, "SHARE", "VALID");
    }

    @Test
    void previewSplitsEveryInvoiceAndAddsUpExactly() throws Exception {
        generate()
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.month").value(YearMonth.from(month).toString()))
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.dueDate").value(dueDate.toString()))
                .andExpect(jsonPath("$.publishedAt").hasJsonPath())
                .andExpect(jsonPath("$.publishedAt").isEmpty())
                .andExpect(jsonPath("$.items[*].apartmentNumber", contains("1", "2", "10")))
                .andExpect(jsonPath("$.items[*].total", contains(21000, 16000, 9000)))
                .andExpect(jsonPath("$.items[0].lines[*].category", contains("Cold water", "Waste", "Cleaning")))
                .andExpect(jsonPath("$.items[0].lines[*].amount", contains(15000, 2000, 4000)))
                .andExpect(jsonPath("$.items[1].lines[*].amount", contains(9000, 3000, 4000)))
                .andExpect(jsonPath("$.items[2].lines[*].amount", contains(6000, 1000, 2000)))
                .andExpect(jsonPath("$.items[0].arrears").value(0))
                .andExpect(jsonPath("$.items[0].penalties").value(0))
                .andExpect(jsonPath("$.items[0].status").value("UNPAID"));

        for (String token : List.of(administrator, president)) {
            send(get("/bills/" + YearMonth.from(month)), token, associationId, null)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items[*].total", contains(21000, 16000, 9000)))
                    .andExpect(jsonPath("$.items[0].lines[*].amount", contains(15000, 2000, 4000)));
        }
        myBills().andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void remainingBaniGoToTheLargestLostFractions() throws Exception {
        jdbc.update("DELETE FROM invoices WHERE association_id = ?", associationId);
        jdbc.update("UPDATE apartments SET share = 0.3333 WHERE association_id = ?", associationId);
        createInvoice("Cleaning", 10000, "SHARE", "VALID");

        generate().andExpect(jsonPath("$.items[*].total", contains(3334, 3333, 3333)));
    }

    @Test
    void generatingAgainReplacesTheDraft() throws Exception {
        int first = generateAndGetId();
        createInvoice("Repairs", 1000, "SHARE", "VALID");

        int second = generateAndGetId();

        assertThat(second).isNotEqualTo(first);
        view().andExpect(jsonPath("$.items[*].total", contains(21400, 16400, 9200)));
        publish(first).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Bill not found."));
    }

    @Test
    void unpaidMonthsBecomeArrearsWithPenalties() throws Exception {
        Long older = createPublishedBill(month.minusMonths(2), today.minusDays(40));
        createItem(older, apartment1, 0, 0, 20000, "UNPAID");
        createItem(older, apartment2, 0, 0, 20000, "PAID");
        Long newer = createPublishedBill(month.minusMonths(1), today.minusDays(5));
        createItem(newer, apartment1, 20000, 100, 30100, "UNPAID");
        createItem(newer, apartment2, 0, 0, 7000, "UNPAID");

        generate()
                .andExpect(jsonPath("$.items[*].arrears", contains(30000, 7000, 0)))
                .andExpect(jsonPath("$.items[*].penalties", contains(400, 0, 0)))
                .andExpect(jsonPath("$.items[*].total", contains(51400, 23000, 9000)));
    }

    @Test
    void removedMeterStillCountsForTheMonthItWasReadIn() throws Exception {
        jdbc.update("UPDATE meters SET removed_at = NOW() WHERE id = ?", meter1);
        createMeter(apartment1, "COLD_WATER", "0");
        Long withoutReading = createMeter(apartment2, "COLD_WATER", null);
        jdbc.update("UPDATE meters SET removed_at = NOW() WHERE id = ?", withoutReading);

        generate().andExpect(jsonPath("$.items[*].total", contains(21000, 16000, 9000)));
    }

    @Test
    void missingReadingsAreListedOnlyForTheMetersAnInvoiceNeeds() throws Exception {
        createMeter(apartment1, "GAS", null);
        generate().andExpect(status().isCreated());

        jdbc.update("DELETE FROM meter_readings WHERE meter_id IN (SELECT id FROM meters WHERE apartment_id IN (?, ?))",
                apartment3, apartment2);
        generate()
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.message").value("Some apartments have no meter readings."))
                .andExpect(jsonPath("$.apartments", contains("2", "10")));
        createInvoice("Gas", 1000, "CONSUMPTION", "VALID");
        generate().andExpect(jsonPath("$.apartments", contains("1", "2", "10")));
    }

    @Test
    void pendingInvoicesStopTheBillAndRejectedOnesAreIgnored() throws Exception {
        createInvoice("Lift", 900000, "SHARE", "REJECTED");
        generate().andExpect(jsonPath("$.items[*].total", contains(21000, 16000, 9000)));

        createInvoice("Roof", 900000, "SHARE", "PENDING_APPROVAL");
        generate().andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Some expenses are waiting for approval."));
    }

    @Test
    void monthWithoutInvoicesGets409() throws Exception {
        jdbc.update("UPDATE invoices SET status = 'REJECTED' WHERE association_id = ?", associationId);

        generate().andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("There are no invoices for this month."));
    }

    @Test
    void invoiceThatCannotBeSplitIsNamed() throws Exception {
        jdbc.update("UPDATE meter_readings SET consumption = 0 WHERE meter_id IN (SELECT m.id FROM meters m "
                + "JOIN apartments a ON a.id = m.apartment_id WHERE a.association_id = ?)", associationId);

        generate().andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Invoice F-1 (Cold water) cannot be split this way, "
                        + "because the total is 0. Choose another split method."));
        view().andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("There is no bill for this month."));
    }

    @Test
    void onlyMonthsAfterTheLastPublishedOneCanBeGenerated() throws Exception {
        generate(thisMonth.plusMonths(1)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This month has not started yet."));
        send(post("/bills"), administrator, associationId, "{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.month").value("Choose the month."));
        createPublishedBill(thisMonth, dueDate);

        for (LocalDate published : List.of(thisMonth, month)) {
            generate(published).andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("This month is already published."));
        }
    }

    @Test
    void publishedBillReachesTheResidents() throws Exception {
        int billId = generateAndGetId();

        publish(billId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(billId))
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.publishedAt").isNotEmpty())
                .andExpect(jsonPath("$.items[*].total", contains(21000, 16000, 9000)));

        myBills()
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].total").value(21000))
                .andExpect(jsonPath("$[0].status").value("UNPAID"));
        DateTimeFormatter monthName = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH);
        DateTimeFormatter day = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH);
        send(get("/notifications"), resident, null, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("DUE_DATE"))
                .andExpect(jsonPath("$[0].title").value("The bill for " + monthName.format(month) + " was published"))
                .andExpect(jsonPath("$[0].message").value("Please pay 210.00 RON by " + day.format(dueDate) + "."))
                .andExpect(jsonPath("$[0].referenceId").value(billId));
        publish(billId).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The bill is already published."));
    }

    @Test
    void nothingToPayIsMarkedAsPaid() throws Exception {
        jdbc.update("DELETE FROM invoices WHERE association_id = ? AND category <> 'Cold water'", associationId);
        jdbc.update("UPDATE meter_readings SET consumption = 0 WHERE meter_id = ?", meter1);
        int billId = generateAndGetId();

        publish(billId)
                .andExpect(jsonPath("$.items[*].total", contains(0, 18000, 12000)))
                .andExpect(jsonPath("$.items[*].status", contains("PAID", "UNPAID", "UNPAID")));
        send(get("/notifications"), resident, null, null)
                .andExpect(jsonPath("$[0].message").value("You have nothing to pay."));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "UPDATE meter_readings SET consumption = 6 WHERE meter_id = (SELECT MIN(m.id) FROM meters m "
                + "JOIN apartments a ON a.id = m.apartment_id WHERE a.association_id = ?)",
        "UPDATE apartments SET share = 0.3 WHERE number = '1' AND association_id = ?",
        "UPDATE associations SET due_day = 21 WHERE id = ?",
        "INSERT INTO occupancy_declarations (apartment_id, occupants, valid_from) "
                + "SELECT id, 9, '2020-01-01' FROM apartments WHERE number = '1' AND association_id = ?",
        "INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                + "SELECT association_id, id, '11', 0, 50, 0 FROM staircases WHERE association_id = ?",
        "UPDATE invoices SET amount = amount + 1 WHERE category = 'Waste' AND association_id = ?"
    })
    void changeAfterThePreviewAsksForANewOne(String change) throws Exception {
        int billId = generateAndGetId();
        jdbc.update(change, associationId);

        publish(billId).andExpect(status().isConflict()).andExpect(jsonPath("$.message").value(CHANGED));
        view().andExpect(jsonPath("$.status").value("DRAFT"));
        send(get("/notifications"), resident, null, null).andExpect(jsonPath("$.length()").value(0));

        publish(generateAndGetId()).andExpect(status().isOk());
    }

    @Test
    void paymentMadeAfterThePreviewIsNotAskedForAgain() throws Exception {
        Long older = createPublishedBill(month.minusMonths(1), today.minusDays(5));
        Long olderItem = createItem(older, apartment1, 0, 0, 20000, "UNPAID");
        createPendingPayment(olderItem, 20000, "pi_paid");
        int billId = generateAndGetId();
        cardIs("pi_paid", CardStatus.SUCCEEDED);

        publish(billId).andExpect(status().isConflict()).andExpect(jsonPath("$.message").value(CHANGED));

        assertThat(statusOfItem(olderItem)).isEqualTo("PAID");
        publish(generateAndGetId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].arrears").value(0));
    }

    @Test
    void waitingCardPaymentOfAnOldAmountIsCanceled() throws Exception {
        Long older = createPublishedBill(month.minusMonths(1), today.minusDays(5));
        Long olderItem = createItem(older, apartment1, 0, 0, 20000, "UNPAID");
        Long payment = createPendingPayment(olderItem, 20000, "pi_waiting");
        cardIs("pi_waiting", CardStatus.WAITING);

        publish(generateAndGetId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].total").value(41000));

        verify(gateway).cancel("pi_waiting");
        assertThat(jdbc.queryForObject("SELECT status FROM payments WHERE id = ?", String.class, payment))
                .isEqualTo("FAILED");
    }

    @Test
    void unavailableGatewayStopsThePublishing() throws Exception {
        Long older = createPublishedBill(month.minusMonths(1), today.minusDays(5));
        createPendingPayment(createItem(older, apartment1, 0, 0, 20000, "UNPAID"), 20000, "pi_down");
        int billId = generateAndGetId();
        when(gateway.find("pi_down")).thenThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Not available."));

        publish(billId).andExpect(status().isBadGateway());

        view().andExpect(jsonPath("$.status").value("DRAFT"));
    }

    @Test
    void anotherBuildingsPaymentsAreLeftAlone() throws Exception {
        int billId = generateAndGetId();
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A')", otherAssociationId);
        Long otherApartment = jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, "
                + "area, share) SELECT association_id, id, '1', 0, 50, 1 FROM staircases WHERE association_id = ? "
                + "RETURNING id", Long.class, otherAssociationId);
        Long otherBill = jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                + "VALUES (?, ?, 'PUBLISHED', ?) RETURNING id", Long.class, otherAssociationId, month, dueDate);
        Long payment = createPendingPayment(
                createItem(otherBill, otherApartment, 0, 0, 20000, "UNPAID"), 20000, "pi_other");

        publish(billId).andExpect(status().isOk());

        verify(gateway, never()).cancel(any());
        assertThat(jdbc.queryForObject("SELECT status FROM payments WHERE id = ?", String.class, payment))
                .isEqualTo("PENDING");
    }

    @Test
    void payingTheNewBillPaysTheArrearsToo() throws Exception {
        Long older = createPublishedBill(month.minusMonths(1), today.minusDays(40));
        Long olderItem = createItem(older, apartment1, 0, 0, 20000, "UNPAID");
        publish(generateAndGetId()).andExpect(status().isOk());
        int item = JsonPath.read(myBills().andReturn().getResponse().getContentAsString(), "$[0].id");
        when(gateway.start(anyLong())).thenReturn(new CardPayment("pi_new", "secret", CardStatus.WAITING));

        int payment = JsonPath.read(send(post("/payments/online"), resident, null, "{\"billItemId\":" + item + "}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount").value(41400))
                .andReturn().getResponse().getContentAsString(), "$.paymentId");
        cardIs("pi_new", CardStatus.SUCCEEDED);
        send(post("/payments/" + payment + "/confirm"), resident, null, null)
                .andExpect(jsonPath("$.status").value("SUCCEEDED"));

        assertThat(statusOfItem(olderItem)).isEqualTo("PAID");
        myBills().andExpect(jsonPath("$[*].status", contains("PAID", "PAID")));
    }

    @Test
    void publishedMonthIsFrozen() throws Exception {
        createInvoiceFor(thisMonth, "Cleaning", 10000, "SHARE", "VALID");
        int billId = JsonPath.read(generate(thisMonth).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
        submitReading().andExpect(status().isCreated());
        publish(billId).andExpect(status().isOk());

        submitReading().andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This month is already billed."));
        send(put("/apartments/" + apartment1 + "/occupancy"), resident, null,
                "{\"occupants\":4,\"validFrom\":\"" + thisMonth + "\"}").andExpect(status().isConflict());
        send(post("/invoices"), administrator, associationId, "{\"supplier\":\"S\",\"number\":\"1\",\"issueDate\":\""
                + thisMonth + "\",\"month\":\"" + YearMonth.from(thisMonth)
                + "\",\"category\":\"C\",\"amount\":1,\"splitMethod\":\"SHARE\"}").andExpect(status().isConflict());
    }

    @Test
    void publishingTwiceAtOnceHappensOnce() throws Exception {
        int billId = generateAndGetId();
        Callable<Integer> publishing = () -> publish(billId).andReturn().getResponse().getStatus();
        try (ExecutorService threads = Executors.newFixedThreadPool(3)) {
            List<Future<Integer>> answers = threads.invokeAll(List.of(publishing, publishing, publishing));
            assertThat(List.of(answers.get(0).get(), answers.get(1).get(), answers.get(2).get()))
                    .containsExactlyInAnyOrder(200, 409, 409);
        }
        send(get("/notifications"), resident, null, null).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void anotherAssociationsBillCannotBeReached() throws Exception {
        int billId = generateAndGetId();

        send(post("/bills/" + billId + "/publish"), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(get("/bills/" + YearMonth.from(month)), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(post("/bills/" + billId + "/publish"), otherAdministrator, associationId, null)
                .andExpect(status().isForbidden());
        send(post("/bills"), administrator, null, "{\"month\":\"" + YearMonth.from(month) + "\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
    }

    @Test
    void onlyTheAdministratorGeneratesAndPublishes() throws Exception {
        int billId = generateAndGetId();

        for (String token : List.of(president, resident)) {
            send(post("/bills"), token, null, "{\"month\":\"" + YearMonth.from(month) + "\"}")
                    .andExpect(status().isForbidden());
            send(post("/bills/" + billId + "/publish"), token, null, null).andExpect(status().isForbidden());
        }
        send(get("/bills/" + YearMonth.from(month)), resident, null, null).andExpect(status().isForbidden());
        mvc.perform(post("/bills")).andExpect(status().isUnauthorized());
        mvc.perform(get("/bills/2026-01")).andExpect(status().isUnauthorized());
        mvc.perform(post("/bills/" + billId + "/publish")).andExpect(status().isUnauthorized());
    }

    private ResultActions generate() throws Exception {
        return generate(month);
    }

    private ResultActions generate(LocalDate billMonth) throws Exception {
        return send(post("/bills"), administrator, associationId,
                "{\"month\":\"" + YearMonth.from(billMonth) + "\"}");
    }

    private int generateAndGetId() throws Exception {
        return JsonPath.read(generate().andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private ResultActions publish(int billId) throws Exception {
        return send(post("/bills/" + billId + "/publish"), administrator, associationId, null);
    }

    private ResultActions view() throws Exception {
        return send(get("/bills/" + YearMonth.from(month)), administrator, associationId, null);
    }

    private ResultActions myBills() throws Exception {
        return send(get("/apartments/" + apartment1 + "/bills"), resident, null, null);
    }

    private ResultActions submitReading() throws Exception {
        byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1};
        return mvc.perform(multipart("/meters/" + meter1 + "/readings")
                .file(new MockMultipartFile("photo", "meter.jpg", "image/jpeg", jpeg))
                .param("value", "500").header("Authorization", "Bearer " + resident));
    }

    private void cardIs(String cardId, CardStatus status) {
        when(gateway.find(cardId)).thenReturn(new CardPayment(cardId, "secret", status));
    }

    private String statusOfItem(Long itemId) {
        return jdbc.queryForObject("SELECT status FROM bill_items WHERE id = ?", String.class, itemId);
    }

    private Long createPublishedBill(LocalDate billMonth, LocalDate billDueDate) {
        return jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                + "VALUES (?, ?, 'PUBLISHED', ?) RETURNING id", Long.class, associationId, billMonth, billDueDate);
    }

    private Long createItem(Long billId, Long apartmentId, long arrears, long penalties, long total, String status) {
        return jdbc.queryForObject("INSERT INTO bill_items (bill_id, apartment_id, arrears, penalties, total, status) "
                + "VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
                Long.class, billId, apartmentId, arrears, penalties, total, status);
    }

    private Long createPendingPayment(Long itemId, long amount, String cardId) {
        return jdbc.queryForObject("INSERT INTO payments (bill_item_id, amount, method, status, stripe_payment_id, "
                + "payer_name) VALUES (?, ?, 'CARD', 'PENDING', ?, 'Test User') RETURNING id",
                Long.class, itemId, amount, cardId);
    }

    private void createInvoice(String category, long amount, String splitMethod, String status) {
        createInvoiceFor(month, category, amount, splitMethod, status);
    }

    private void createInvoiceFor(
            LocalDate invoiceMonth, String category, long amount, String splitMethod, String status) {
        jdbc.update("INSERT INTO invoices (association_id, supplier, number, issue_date, month, category, amount, "
                + "split_method, status) VALUES (?, 'Supplier', 'F-1', ?, ?, ?, ?, ?, ?)",
                associationId, invoiceMonth, invoiceMonth, category, amount, splitMethod, status);
    }

    private Long createMeter(Long apartmentId, String type, String consumption) {
        Long meterId = jdbc.queryForObject(
                "INSERT INTO meters (apartment_id, type, serial_number) VALUES (?, ?, ?) RETURNING id",
                Long.class, apartmentId, type, UUID.randomUUID().toString());
        if (consumption != null) {
            jdbc.update("INSERT INTO meter_readings (meter_id, month, value, consumption) VALUES (?, ?, 100, ?)",
                    meterId, month, new BigDecimal(consumption));
        }
        return meterId;
    }

    private Long createApartment(String number, String share, int occupants) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                associationId);
        Long id = jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "SELECT association_id, id, ?, 0, 50, ? FROM staircases WHERE association_id = ? RETURNING id",
                Long.class, number, new BigDecimal(share), associationId);
        jdbc.update("INSERT INTO occupancy_declarations (apartment_id, occupants, valid_from) VALUES (?, ?, ?)",
                id, occupants, month);
        return id;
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
