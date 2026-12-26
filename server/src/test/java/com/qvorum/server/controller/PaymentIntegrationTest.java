package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import com.qvorum.server.service.billing.PaymentSettlement;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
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
class PaymentIntegrationTest {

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

    @Autowired
    PaymentSettlement paymentSettlement;

    @MockitoBean
    PaymentGateway gateway;

    private Long associationId;
    private Long apartmentId;
    private Long septemberItem;
    private Long octoberItem;
    private Long draftItem;
    private String cardId;
    private String resident;
    private String neighbour;
    private String administrator;

    @BeforeEach
    void createUnpaidBills() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        apartmentId = createApartment("1");
        resident = login(createUser(associationId, apartmentId, Role.RESIDENT));
        neighbour = login(createUser(associationId, createApartment("2"), Role.RESIDENT));
        administrator = login(administratorUser);
        septemberItem = createItem("2026-09-01", "PUBLISHED", 20000);
        octoberItem = createItem("2026-10-01", "PUBLISHED", 32985);
        draftItem = createItem("2026-11-01", "DRAFT", 50000);
        jdbc.update("DELETE FROM payments WHERE status = 'PENDING'");
        cardId = "pi_" + UUID.randomUUID();
        when(gateway.start(anyLong())).thenReturn(card(CardStatus.WAITING));
        cardIs(CardStatus.WAITING);
    }

    @Test
    void startedPaymentWaitsForTheCard() throws Exception {
        start(resident, octoberItem)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentId").isNumber())
                .andExpect(jsonPath("$.clientSecret").value("secret-" + cardId))
                .andExpect(jsonPath("$.amount").value(32985));

        verify(gateway).start(32985);
        history()
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].status").value("PENDING"))
                .andExpect(jsonPath("$[0].method").value("CARD"))
                .andExpect(jsonPath("$[0].receiptNumber").isEmpty());
        assertThat(statusOf(octoberItem)).isEqualTo("UNPAID");
    }

    @Test
    void successfulPaymentPaysTheBillAndTheOlderOnesAndIssuesAReceipt() throws Exception {
        int paymentId = startAndGetId();
        cardIs(CardStatus.SUCCEEDED);

        confirm(resident, paymentId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(paymentId))
                .andExpect(jsonPath("$.status").value("SUCCEEDED"))
                .andExpect(jsonPath("$.amount").value(32985))
                .andExpect(jsonPath("$.receiptNumber").value("QV-" + paymentId))
                .andExpect(jsonPath("$.paidAt").isNotEmpty());

        assertThat(statusOf(octoberItem)).isEqualTo("PAID");
        assertThat(statusOf(septemberItem)).isEqualTo("PAID");
        assertThat(statusOf(draftItem)).isEqualTo("UNPAID");
        send(get("/payments/" + paymentId + "/receipt"), resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receiptNumber").value("QV-" + paymentId))
                .andExpect(jsonPath("$.amount").value(32985));
    }

    @Test
    void receiptNamesWhoStartedThePaymentEvenAfterTheyMoved() throws Exception {
        renameResident("First");
        int paymentId = startAndGetId();
        moveInNewResident();
        cardIs(CardStatus.SUCCEEDED);

        paymentSettlement.settleFinishedPayments();

        assertThat(payerOf(paymentId)).isEqualTo("First User");
    }

    @Test
    void newResidentWhoContinuesThePaymentBecomesThePayer() throws Exception {
        renameResident("First");
        int paymentId = startAndGetId();
        String newResident = moveInNewResident();

        start(newResident, octoberItem)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentId").value(paymentId));

        assertThat(payerOf(paymentId)).isEqualTo("Test User");
    }

    @Test
    void confirmingAgainChangesNothing() throws Exception {
        int paymentId = startAndGetId();
        cardIs(CardStatus.SUCCEEDED);
        String first = confirm(resident, paymentId).andReturn().getResponse().getContentAsString();

        String second = confirm(resident, paymentId)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(second).isEqualTo(first);
        verify(gateway, times(1)).find(cardId);
    }

    @Test
    void theServerDoesNotBelieveThePageWhenTheCardIsStillWaiting() throws Exception {
        int paymentId = startAndGetId();

        confirm(resident, paymentId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"));

        assertThat(statusOf(octoberItem)).isEqualTo("UNPAID");
    }

    @Test
    void declinedCardFailsThePaymentAndAllowsANewOne() throws Exception {
        int paymentId = startAndGetId();
        cardIs(CardStatus.DECLINED);

        confirm(resident, paymentId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FAILED"))
                .andExpect(jsonPath("$.receiptNumber").isEmpty());

        verify(gateway).cancel(cardId);
        assertThat(statusOf(octoberItem)).isEqualTo("UNPAID");
        assertThat(startAndGetId()).isNotEqualTo(paymentId);
    }

    @Test
    void canceledPaymentFails() throws Exception {
        int paymentId = startAndGetId();
        cardIs(CardStatus.CANCELED);

        confirm(resident, paymentId).andExpect(jsonPath("$.status").value("FAILED"));
        verify(gateway, never()).cancel(any());
    }

    @Test
    void startingAgainContinuesTheSamePayment() throws Exception {
        int first = startAndGetId();

        assertThat(startAndGetId()).isEqualTo(first);
        verify(gateway, times(1)).start(anyLong());
    }

    @Test
    void paymentMadeBeforeThePageWasClosedIsFoundInsteadOfChargingTwice() throws Exception {
        startAndGetId();
        cardIs(CardStatus.SUCCEEDED);

        start(resident, octoberItem)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This bill is already paid."));

        verify(gateway, times(1)).start(anyLong());
        assertThat(statusOf(octoberItem)).isEqualTo("PAID");
        history().andExpect(jsonPath("$[0].status").value("SUCCEEDED"));
    }

    @Test
    void simultaneousStartsCreateOnePayment() throws Exception {
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            attempts.add(this::startAndGetId);
        }
        List<Integer> paymentIds = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(attempts.size())) {
            for (Future<Integer> attempt : pool.invokeAll(attempts)) {
                paymentIds.add(attempt.get());
            }
        }

        assertThat(Set.copyOf(paymentIds)).hasSize(1);
        verify(gateway, times(1)).start(anyLong());
    }

    @Test
    void onlyTheNewestUnpaidBillCanBePaid() throws Exception {
        start(resident, septemberItem)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This bill is included in a newer one."));

        jdbc.update("UPDATE bill_items SET status = 'PAID' WHERE id = ?", octoberItem);
        start(resident, octoberItem)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This bill is already paid."));
        verify(gateway, never()).start(anyLong());
    }

    @Test
    void draftForeignAndUnknownBillsCannotBePaid() throws Exception {
        for (Long item : List.of(draftItem, 999999L)) {
            start(resident, item).andExpect(status().isForbidden());
        }
        start(neighbour, octoberItem)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("You can only pay the bills of your apartment."));
        send(post("/payments/online"), resident, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.billItemId").value("Choose a bill."));
    }

    @Test
    void neighbourCannotConfirmThePayment() throws Exception {
        int paymentId = startAndGetId();
        cardIs(CardStatus.SUCCEEDED);

        confirm(neighbour, paymentId)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Payment not found."));
        confirm(resident, 999999).andExpect(status().isNotFound());
        assertThat(statusOf(octoberItem)).isEqualTo("UNPAID");
    }

    @Test
    void unavailableGatewayGets502AndSavesNothing() throws Exception {
        ApiException unavailable = new ApiException(HttpStatus.BAD_GATEWAY, "Not available.");
        when(gateway.start(anyLong())).thenThrow(unavailable);

        start(resident, octoberItem).andExpect(status().isBadGateway());

        history().andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void unavailableGatewayWhileConfirmingKeepsThePaymentPending() throws Exception {
        int paymentId = startAndGetId();
        when(gateway.find(cardId)).thenThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Not available."));

        confirm(resident, paymentId).andExpect(status().isBadGateway());

        history().andExpect(jsonPath("$[0].status").value("PENDING"));
    }

    @Test
    void paidCardIsSettledEvenIfTheResidentNeverComesBack() throws Exception {
        int paymentId = startAndGetId();
        cardIs(CardStatus.SUCCEEDED);
        jdbc.update("UPDATE users SET apartment_id = NULL WHERE apartment_id = ?", apartmentId);

        paymentSettlement.settleFinishedPayments();

        assertThat(paymentStatusOf(paymentId)).isEqualTo("SUCCEEDED");
        assertThat(statusOf(octoberItem)).isEqualTo("PAID");
        assertThat(statusOf(septemberItem)).isEqualTo("PAID");
    }

    @Test
    void settlementLeavesWaitingAndDeclinedCardsToTheResident() throws Exception {
        int paymentId = startAndGetId();

        paymentSettlement.settleFinishedPayments();
        cardIs(CardStatus.DECLINED);
        paymentSettlement.settleFinishedPayments();

        assertThat(paymentStatusOf(paymentId)).isEqualTo("PENDING");
        verify(gateway, never()).cancel(any());
    }

    @Test
    void settlementSurvivesAnUnavailableGateway() throws Exception {
        int paymentId = startAndGetId();
        when(gateway.find(cardId)).thenThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Not available."));

        paymentSettlement.settleFinishedPayments();

        assertThat(paymentStatusOf(paymentId)).isEqualTo("PENDING");
    }

    @Test
    void billsUnderTheMinimumCannotBePaidOnline() throws Exception {
        jdbc.update("UPDATE bill_items SET total = 199 WHERE id = ?", octoberItem);
        start(resident, octoberItem)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Bills under 2.00 RON cannot be paid online."));
        verify(gateway, never()).start(anyLong());

        jdbc.update("UPDATE bill_items SET total = 200 WHERE id = ?", octoberItem);
        start(resident, octoberItem).andExpect(status().isCreated());
    }

    @Test
    void onlyResidentsPay() throws Exception {
        start(administrator, octoberItem).andExpect(status().isForbidden());
        confirm(administrator, 1).andExpect(status().isForbidden());
        mvc.perform(post("/payments/online")).andExpect(status().isUnauthorized());
        mvc.perform(post("/payments/1/confirm")).andExpect(status().isUnauthorized());
    }

    private CardPayment card(CardStatus status) {
        return new CardPayment(cardId, "secret-" + cardId, status);
    }

    private void cardIs(CardStatus status) {
        when(gateway.find(cardId)).thenReturn(card(status));
    }

    private ResultActions start(String token, Long billItemId) throws Exception {
        return send(post("/payments/online"), token, "{\"billItemId\":" + billItemId + "}");
    }

    private int startAndGetId() throws Exception {
        return JsonPath.read(start(resident, octoberItem).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.paymentId");
    }

    private ResultActions confirm(String token, int paymentId) throws Exception {
        return send(post("/payments/" + paymentId + "/confirm"), token, null);
    }

    private ResultActions history() throws Exception {
        return send(get("/apartments/" + apartmentId + "/payments"), resident, null);
    }

    private String statusOf(Long itemId) {
        return jdbc.queryForObject("SELECT status FROM bill_items WHERE id = ?", String.class, itemId);
    }

    private void renameResident(String firstName) {
        jdbc.update("UPDATE users SET first_name = ? WHERE apartment_id = ?", firstName, apartmentId);
    }

    private String moveInNewResident() throws Exception {
        jdbc.update("UPDATE users SET apartment_id = NULL WHERE apartment_id = ?", apartmentId);
        return login(createUser(associationId, apartmentId, Role.RESIDENT));
    }

    private String payerOf(int paymentId) {
        return jdbc.queryForObject("SELECT payer_name FROM payments WHERE id = ?", String.class, paymentId);
    }

    private String paymentStatusOf(int paymentId) {
        return jdbc.queryForObject("SELECT status FROM payments WHERE id = ?", String.class, paymentId);
    }

    private Long createItem(String month, String billStatus, long total) {
        LocalDate firstDay = LocalDate.parse(month);
        Long billId = jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                        + "VALUES (?, ?, ?, ?) RETURNING id",
                Long.class, associationId, firstDay, billStatus, firstDay.plusMonths(1).withDayOfMonth(20));
        return jdbc.queryForObject("INSERT INTO bill_items (bill_id, apartment_id, total, status) "
                + "VALUES (?, ?, ?, 'UNPAID') RETURNING id", Long.class, billId, apartmentId, total);
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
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

    private ResultActions send(MockHttpServletRequestBuilder request, String token, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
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
