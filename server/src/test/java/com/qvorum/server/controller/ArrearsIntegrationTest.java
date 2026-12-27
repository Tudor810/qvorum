package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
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
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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
class ArrearsIntegrationTest {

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
    PaymentGateway gateway;

    private final LocalDate today = LocalDate.now(ZoneId.of("Europe/Bucharest"));
    private final Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    private Long associationId;
    private Long otherAssociationId;
    private Long apartment1;
    private Long apartment2;
    private Long oldBill;
    private Long lateBill;
    private Long newBill;
    private Long oldItem;
    private Long lateItem;
    private Long newItem;
    private String administrator;
    private String otherAdministrator;
    private String president;
    private String resident;

    @BeforeEach
    void createUnpaidMonths() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
        president = login(createUser(associationId, null, Role.PRESIDENT));
        apartment1 = createApartment("1");
        apartment2 = createApartment("2");
        resident = login(createUser(associationId, apartment1, Role.RESIDENT));
        oldBill = createBill("2026-01-01", "PUBLISHED", today.minusDays(40));
        lateBill = createBill("2026-02-01", "PUBLISHED", today.minusDays(5));
        newBill = createBill("2026-03-01", "PUBLISHED", today.plusDays(10));
        oldItem = createItem(oldBill, apartment1, 0, 0, 20000, "UNPAID");
        lateItem = createItem(lateBill, apartment1, 20000, 100, 30100, "UNPAID");
        newItem = createItem(newBill, apartment1, 30000, 300, 35300, "UNPAID");
        createItem(oldBill, apartment2, 0, 0, 20000, "PAID");
    }

    @Test
    void listShowsLateMonthsWithPenaltiesOfToday() throws Exception {
        arrears("")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].apartmentId").value(apartment1))
                .andExpect(jsonPath("$[0].apartmentNumber").value("1"))
                .andExpect(jsonPath("$[0].residentName").value("Test User"))
                .andExpect(jsonPath("$[0].amountDue").value(30000))
                .andExpect(jsonPath("$[0].daysLate").value(40))
                .andExpect(jsonPath("$[0].penalties").value(400))
                .andExpect(jsonPath("$[0].total").value(30400));
        send(get("/arrears"), president, null, null).andExpect(jsonPath("$[0].total").value(30400));
    }

    @Test
    void chosenDateChangesTheDaysAndThePenalties() throws Exception {
        arrears("?date=" + today.plusDays(35))
                .andExpect(jsonPath("$[0].amountDue").value(35000))
                .andExpect(jsonPath("$[0].daysLate").value(75))
                .andExpect(jsonPath("$[0].penalties").value(1800 + 200))
                .andExpect(jsonPath("$[0].total").value(37000));
        arrears("?date=" + today.minusDays(20))
                .andExpect(jsonPath("$[0].amountDue").value(20000))
                .andExpect(jsonPath("$[0].daysLate").value(20))
                .andExpect(jsonPath("$[0].penalties").value(0));
        arrears("?date=" + today.minusDays(40)).andExpect(jsonPath("$.length()").value(0));
        arrears("?date=tomorrow").andExpect(status().isBadRequest());
    }

    @Test
    void pastDateShowsWhatWasUnpaidThen() throws Exception {
        LocalDate paymentDay = today.minusDays(3);
        pay(newItem, startOf(paymentDay)).andExpect(status().isCreated());

        String dayBefore = "?date=" + paymentDay.minusDays(1);
        arrears(dayBefore)
                .andExpect(jsonPath("$[*].apartmentNumber", contains("1")))
                .andExpect(jsonPath("$[0].amountDue").value(30000))
                .andExpect(jsonPath("$[0].daysLate").value(36))
                .andExpect(jsonPath("$[0].penalties").value(240));
        details(apartment1, dayBefore)
                .andExpect(jsonPath("$[*].id", contains(lateItem.intValue(), oldItem.intValue())));
        send(get("/exports/arrears" + dayBefore), administrator, associationId, null)
                .andExpect(content().string(containsString("1;Test User;300,00;36;2,40;302,40")));
        for (LocalDate date : List.of(paymentDay, today, today.plusDays(35))) {
            arrears("?date=" + date).andExpect(jsonPath("$.length()").value(0));
            details(apartment1, "?date=" + date).andExpect(jsonPath("$.length()").value(0));
        }
    }

    @Test
    void laterPaymentDoesNotReopenAnEarlierPaidMonth() throws Exception {
        Long paidItem = createItem(lateBill, apartment2, 0, 0, 10000, "PAID");
        Long laterItem = createItem(newBill, apartment2, 0, 0, 5000, "PAID");
        createCashPayment(paidItem, today.minusDays(4));
        createCashPayment(laterItem, today.minusDays(1));

        arrears("?date=" + today.minusDays(2)).andExpect(jsonPath("$[*].apartmentNumber", contains("1")));
    }

    @Test
    void monthWithNothingToPayIsNeverInArrears() throws Exception {
        createItem(lateBill, apartment2, 0, 0, 0, "PAID");
        Long laterItem = createItem(newBill, apartment2, 0, 0, 5000, "PAID");
        jdbc.update("DELETE FROM bill_items WHERE bill_id = ? AND apartment_id = ?", oldBill, apartment2);
        createCashPayment(laterItem, today.minusDays(1));

        arrears("?date=" + today.minusDays(2)).andExpect(jsonPath("$[*].apartmentNumber", contains("1")));
    }

    @Test
    void failedPaymentDoesNotEndTheArrears() throws Exception {
        Long card = createPendingPayment(newItem, "pi_failed");
        jdbc.update("UPDATE payments SET status = 'FAILED' WHERE id = ?", card);

        arrears("?date=" + today.minusDays(1)).andExpect(jsonPath("$[0].amountDue").value(30000));
    }

    @Test
    void rowsAreOrderedAndApartmentsWithSimilarNumbersStaySeparate() throws Exception {
        for (String number : List.of("10", "07", "7")) {
            createItem(oldBill, createApartment(number), 0, 0, 1000, "UNPAID");
        }

        arrears("")
                .andExpect(jsonPath("$[*].apartmentNumber", contains("1", "07", "7", "10")))
                .andExpect(jsonPath("$[*].amountDue", contains(30000, 1000, 1000, 1000)))
                .andExpect(jsonPath("$[1].residentName").hasJsonPath())
                .andExpect(jsonPath("$[1].residentName").isEmpty());
    }

    @Test
    void draftsAreNotArrears() throws Exception {
        createItem(createBill("2025-12-01", "DRAFT", today.minusDays(60)), apartment2, 0, 0, 9000, "UNPAID");

        arrears("").andExpect(jsonPath("$[*].apartmentNumber", contains("1")));
    }

    @Test
    void detailsListEachMonthWithItsOwnCosts() throws Exception {
        addLine(oldItem, 20000);

        details(apartment1, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", contains(lateItem.intValue(), oldItem.intValue())))
                .andExpect(jsonPath("$[*].arrears", contains(0, 0)))
                .andExpect(jsonPath("$[*].penalties", contains(0, 400)))
                .andExpect(jsonPath("$[*].total", contains(10000, 20400)))
                .andExpect(jsonPath("$[1].month").value("2026-01"))
                .andExpect(jsonPath("$[1].dueDate").value(today.minusDays(40).toString()))
                .andExpect(jsonPath("$[1].lines[0].category").value("Cleaning"))
                .andExpect(jsonPath("$[1].lines[0].amount").value(20000));
        details(apartment1, "?date=" + today.plusDays(35)).andExpect(jsonPath("$.length()").value(3));
        details(apartment2, "").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        details(999999L, "").andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Apartment not found."));
    }

    @Test
    void cashPaysTheWholeBillAndIssuesAReceipt() throws Exception {
        int paymentId = JsonPath.read(pay(newItem, now)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.billItemId").value(newItem))
                .andExpect(jsonPath("$.amount").value(35300))
                .andExpect(jsonPath("$.method").value("CASH"))
                .andExpect(jsonPath("$.status").value("SUCCEEDED"))
                .andExpect(jsonPath("$.paidAt").value(now.toString()))
                .andReturn().getResponse().getContentAsString(), "$.id");

        for (Long item : List.of(oldItem, lateItem, newItem)) {
            assertThat(statusOfItem(item)).isEqualTo("PAID");
        }
        arrears("").andExpect(jsonPath("$.length()").value(0));
        send(get("/payments/" + paymentId + "/receipt"), resident, null, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receiptNumber").value("QV-" + paymentId))
                .andExpect(jsonPath("$.payerName").value("Test User"))
                .andExpect(jsonPath("$.amount").value(35300))
                .andExpect(jsonPath("$.method").value("CASH"));
        pay(newItem, now).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This bill is already paid."));
        verify(gateway, never()).find(any());
    }

    @Test
    void apartmentWithoutAnAccountIsNamedOnTheReceipt() throws Exception {
        Long item = createItem(newBill, apartment2, 0, 0, 100, "UNPAID");

        int paymentId = JsonPath.read(pay(item, now).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");

        send(get("/payments/" + paymentId + "/receipt"), administrator, associationId, null)
                .andExpect(jsonPath("$.payerName").value("Apartment 2"));
    }

    @Test
    void onlyTheNewestUnpaidBillCanBePaid() throws Exception {
        pay(lateItem, now).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This bill is included in a newer one."));
        Long draftItem = createItem(
                createBill("2026-04-01", "DRAFT", today.plusDays(40)), apartment1, 0, 0, 100, "UNPAID");
        for (Long unknown : List.of(draftItem, 999999L)) {
            pay(unknown, now).andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.message").value("Bill not found."));
        }
    }

    @Test
    void paymentDateMustBeBetweenThePublicationAndToday() throws Exception {
        Instant published = now.minus(3, ChronoUnit.DAYS);
        jdbc.update("UPDATE maintenance_bills SET published_at = ?::timestamptz AT TIME ZONE 'UTC' WHERE id = ?",
                published.toString(), newBill);

        pay(newItem, now.plus(1, ChronoUnit.DAYS)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The payment date cannot be in the future."));
        pay(newItem, published.minus(1, ChronoUnit.DAYS)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The payment cannot be older than the bill."));
        send(post("/payments/cash"), administrator, associationId, "{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.billItemId").value("Choose a bill."))
                .andExpect(jsonPath("$.fields.paidAt").value("Enter the payment date."));
        assertThat(statusOfItem(newItem)).isEqualTo("UNPAID");

        Instant startOfThatDay = LocalDate.ofInstant(published, ZoneId.of("Europe/Bucharest"))
                .atStartOfDay(ZoneId.of("Europe/Bucharest")).toInstant();
        pay(newItem, startOfThatDay).andExpect(status().isCreated());
    }

    @Test
    void waitingCardPaymentIsCanceledBeforeTheCashPayment() throws Exception {
        Long card = createPendingPayment(newItem, "pi_waiting");
        cardIs("pi_waiting", CardStatus.WAITING);

        pay(newItem, now).andExpect(status().isCreated());

        verify(gateway).cancel("pi_waiting");
        assertThat(statusOfPayment(card)).isEqualTo("FAILED");
    }

    @Test
    void cardThatWasAlreadyChargedStopsTheCashPayment() throws Exception {
        Long card = createPendingPayment(newItem, "pi_charged");
        cardIs("pi_charged", CardStatus.SUCCEEDED);

        pay(newItem, now).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This bill is already paid."));

        assertThat(statusOfPayment(card)).isEqualTo("SUCCEEDED");
        assertThat(successfulPayments()).isEqualTo(1);
    }

    @Test
    void refusedCashPaymentLeavesTheCardPaymentAlone() throws Exception {
        Long card = createPendingPayment(newItem, "pi_untouched");

        pay(newItem, now.plus(1, ChronoUnit.DAYS)).andExpect(status().isBadRequest());

        verify(gateway, never()).cancel(any());
        assertThat(statusOfPayment(card)).isEqualTo("PENDING");
    }

    @Test
    void unavailableGatewayStopsTheCashPayment() throws Exception {
        createPendingPayment(newItem, "pi_down");
        when(gateway.find("pi_down")).thenThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Not available."));

        pay(newItem, now).andExpect(status().isBadGateway());
        assertThat(statusOfItem(newItem)).isEqualTo("UNPAID");
    }

    @Test
    void cashAndOnlineAtTheSameTimeNeverPayTwice() throws Exception {
        when(gateway.start(anyLong())).thenReturn(new CardPayment("pi_race", "secret", CardStatus.WAITING));
        cardIs("pi_race", CardStatus.WAITING);
        Callable<Integer> cash = () -> statusOf(pay(newItem, now));
        Callable<Integer> online = () -> statusOf(
                send(post("/payments/online"), resident, null, "{\"billItemId\":" + newItem + "}"));
        try (ExecutorService threads = Executors.newFixedThreadPool(4)) {
            for (Future<Integer> answer : threads.invokeAll(List.of(cash, online, cash, online))) {
                assertThat(answer.get()).isIn(201, 409);
            }
        }
        pay(newItem, now);

        assertThat(statusOfItem(newItem)).isEqualTo("PAID");
        assertThat(successfulPayments()).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM payments WHERE bill_item_id = ? AND status = 'PENDING'",
                Integer.class, newItem)).isZero();
    }

    @Test
    void anotherAssociationCannotBeReached() throws Exception {
        send(get("/arrears"), otherAdministrator, otherAssociationId, null)
                .andExpect(jsonPath("$.length()").value(0));
        send(get("/arrears/" + apartment1), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(post("/payments/cash"), otherAdministrator, otherAssociationId, cashBody(newItem, now))
                .andExpect(status().isNotFound());
        send(get("/arrears"), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(post("/payments/cash"), otherAdministrator, associationId, cashBody(newItem, now))
                .andExpect(status().isForbidden());
        send(get("/arrears"), administrator, null, null).andExpect(status().isBadRequest());
        assertThat(statusOfItem(newItem)).isEqualTo("UNPAID");
    }

    @Test
    void presidentOnlyReadsAndResidentsHaveNoAccess() throws Exception {
        for (String token : List.of(president, resident)) {
            send(post("/payments/cash"), token, null, cashBody(newItem, now)).andExpect(status().isForbidden());
        }
        send(get("/arrears/" + apartment1), president, null, null).andExpect(status().isOk());
        send(get("/arrears"), resident, null, null).andExpect(status().isForbidden());
        send(get("/arrears/" + apartment1), resident, null, null).andExpect(status().isForbidden());
        mvc.perform(get("/arrears")).andExpect(status().isUnauthorized());
        mvc.perform(get("/arrears/1")).andExpect(status().isUnauthorized());
        mvc.perform(post("/payments/cash")).andExpect(status().isUnauthorized());
    }

    private static int statusOf(ResultActions answer) {
        return answer.andReturn().getResponse().getStatus();
    }

    private ResultActions arrears(String query) throws Exception {
        return send(get("/arrears" + query), administrator, associationId, null);
    }

    private ResultActions details(Long apartmentId, String query) throws Exception {
        return send(get("/arrears/" + apartmentId + query), administrator, associationId, null);
    }

    private ResultActions pay(Long itemId, Instant paidAt) throws Exception {
        return send(post("/payments/cash"), administrator, associationId, cashBody(itemId, paidAt));
    }

    private static String cashBody(Long itemId, Instant paidAt) {
        return "{\"billItemId\":" + itemId + ",\"paidAt\":\"" + paidAt + "\"}";
    }

    private String statusOfPayment(Long paymentId) {
        return jdbc.queryForObject("SELECT status FROM payments WHERE id = ?", String.class, paymentId);
    }

    private int successfulPayments() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM payments WHERE bill_item_id = ? AND status = 'SUCCEEDED'",
                Integer.class, newItem);
    }

    private Long createBill(String month, String billStatus, LocalDate dueDate) {
        return jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                + "VALUES (?, ?, ?, ?) RETURNING id",
                Long.class, associationId, LocalDate.parse(month), billStatus, dueDate);
    }

    private Long createItem(Long billId, Long apartmentId, long arrears, long penalties, long total, String status) {
        return jdbc.queryForObject("INSERT INTO bill_items (bill_id, apartment_id, arrears, penalties, total, status) "
                + "VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
                Long.class, billId, apartmentId, arrears, penalties, total, status);
    }

    private void addLine(Long itemId, long amount) {
        jdbc.update("WITH invoice AS (INSERT INTO invoices (association_id, supplier, number, issue_date, month, "
                + "category, amount, split_method, status) VALUES (?, 'S', '1', '2026-02-01', '2026-01-01', "
                + "'Cleaning', ?, 'SHARE', 'VALID') RETURNING id) INSERT INTO bill_lines (bill_item_id, invoice_id, "
                + "amount) SELECT ?, id, ? FROM invoice", associationId, amount, itemId, amount);
    }

    private static Instant startOf(LocalDate day) {
        return day.atStartOfDay(ZoneId.of("Europe/Bucharest")).toInstant();
    }

    private void createCashPayment(Long itemId, LocalDate paymentDay) {
        jdbc.update("INSERT INTO payments (bill_item_id, amount, method, status, receipt_number, paid_at, payer_name) "
                        + "SELECT id, total, 'CASH', 'SUCCEEDED', 'T-' || id, ?::timestamptz AT TIME ZONE 'UTC', "
                        + "'Test User' FROM bill_items WHERE id = ?",
                startOf(paymentDay).toString(), itemId);
    }

    private Long createPendingPayment(Long itemId, String cardId) {
        return jdbc.queryForObject("INSERT INTO payments (bill_item_id, amount, method, status, stripe_payment_id, "
                + "payer_name) VALUES (?, 35300, 'CARD', 'PENDING', ?, 'Test User') RETURNING id",
                Long.class, itemId, cardId);
    }

    private Long createApartment(String number) {
        jdbc.update("INSERT INTO staircases (association_id, name) VALUES (?, 'A') ON CONFLICT DO NOTHING",
                associationId);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                        + "SELECT association_id, id, ?, 0, 50, 0.5 FROM staircases WHERE association_id = ? RETURNING id",
                Long.class, number, associationId);
    }

    private void cardIs(String cardId, CardStatus status) {
        when(gateway.find(cardId)).thenReturn(new CardPayment(cardId, "secret", status));
    }

    private String statusOfItem(Long itemId) {
        return jdbc.queryForObject("SELECT status FROM bill_items WHERE id = ?", String.class, itemId);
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
