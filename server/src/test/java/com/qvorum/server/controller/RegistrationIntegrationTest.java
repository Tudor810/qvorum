package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.EmailService;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest(properties = "qvorum.web-url=https://qvorum.test")
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class RegistrationIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final Pattern LINK = Pattern.compile("https://qvorum\\.test/verify-email\\?token=([\\w-]+)");

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @MockitoBean
    EmailService emailService;

    private final String email = UUID.randomUUID() + "@qvorum.test";
    private final String fiscalCode = randomFiscalCode();

    @Test
    void registrationWaitsForTheEmailToBeConfirmedAndThenLogsIn() throws Exception {
        register(email, fiscalCode)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Check your email to activate the account."));
        login(email, PASSWORD)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Confirm your email address first."));
        login(email, "Wrong1234").andExpect(status().isUnauthorized());

        String body = verifyEmail(sentToken(email))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value(email))
                .andExpect(jsonPath("$.user.firstName").value("Ana"))
                .andExpect(jsonPath("$.user.phone").value("0722 123 456"))
                .andExpect(jsonPath("$.user.roles", contains("ADMINISTRATOR")))
                .andExpect(jsonPath("$.user.mustChangePassword").value(false))
                .andExpect(jsonPath("$.user.associationId").isEmpty())
                .andReturn().getResponse().getContentAsString();

        mvc.perform(get("/associations").header("Authorization", "Bearer " + JsonPath.read(body, "$.token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].fiscalCode").value(fiscalCode))
                .andExpect(jsonPath("$[0].staircases[*].name", contains("A", "B")));
        login(email, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void linkWorksOnlyOnceAndItsTokenIsNotStored() throws Exception {
        register(email, fiscalCode).andExpect(status().isCreated());
        String token = sentToken(email);
        assertThat(jdbc.queryForObject(
                "SELECT verification_token_hash FROM users WHERE email = ?", String.class, email))
                .isNotNull().isNotEqualTo(token);

        verifyEmail(token).andExpect(status().isOk());
        verifyEmail(token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The link is invalid or has expired."));
    }

    @Test
    void linkExpiresAfterADay() throws Exception {
        register(email, fiscalCode).andExpect(status().isCreated());
        jdbc.update("UPDATE users SET created_at = created_at - INTERVAL '24 hours 1 minute' WHERE email = ?", email);

        verifyEmail(sentToken(email)).andExpect(status().isBadRequest());
        login(email, PASSWORD).andExpect(status().isForbidden());
    }

    @Test
    void unknownOrMissingTokenGets400() throws Exception {
        verifyEmail("unknown").andExpect(status().isBadRequest());
        verifyEmail("").andExpect(status().isBadRequest());
        send("/auth/verify-email", "{}").andExpect(status().isBadRequest());
    }

    @Test
    void registeredEmailGets409InAnyCase() throws Exception {
        registerAndConfirm(email, fiscalCode);

        register(email.toUpperCase(), randomFiscalCode())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This email is already registered."));
        login(email, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void registeredFiscalCodeGets409WithOrWithoutItsPrefix() throws Exception {
        registerAndConfirm(email, fiscalCode);
        String other = UUID.randomUUID() + "@qvorum.test";

        for (String code : List.of(fiscalCode, fiscalCode.substring(2), "ro " + fiscalCode.substring(2))) {
            register(other, code)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("This fiscal code is already registered."));
        }
        assertThat(countUsers(other)).isZero();
    }

    @Test
    void unconfirmedRegistrationIsReplacedByOneWithTheSameEmail() throws Exception {
        register(email, fiscalCode).andExpect(status().isCreated());
        String firstToken = sentToken(email);

        register(email, fiscalCode).andExpect(status().isCreated());

        verifyEmail(firstToken).andExpect(status().isBadRequest());
        verifyEmail(sentToken(email)).andExpect(status().isOk());
        assertThat(countUsers(email)).isEqualTo(1);
    }

    @Test
    void unconfirmedRegistrationWithAWrongEmailDoesNotBlockTheFiscalCode() throws Exception {
        String wrongEmail = UUID.randomUUID() + "@qvorum.test";
        register(wrongEmail, fiscalCode).andExpect(status().isCreated());

        registerAndConfirm(email, fiscalCode);

        assertThat(countUsers(wrongEmail)).isZero();
        verifyEmail(sentToken(wrongEmail)).andExpect(status().isBadRequest());
    }

    @Test
    void unconfirmedRegistrationDoesNotBlockAnotherUsersEmailChange() throws Exception {
        String token = registerAndConfirm(email, fiscalCode);
        String wanted = UUID.randomUUID() + "@qvorum.test";
        register(wanted, randomFiscalCode()).andExpect(status().isCreated());

        mvc.perform(put("/me/credentials").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"" + PASSWORD + "\",\"newEmail\":\"" + wanted + "\"}"))
                .andExpect(status().isNoContent());
        login(wanted, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void failedEmailLeavesNothingBehindAndKeepsTheEarlierRegistration() throws Exception {
        register(email, fiscalCode).andExpect(status().isCreated());
        String firstToken = sentToken(email);
        doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "The email could not be sent. Please try again later."))
                .when(emailService).send(anyString(), anyString(), anyString());
        String other = UUID.randomUUID() + "@qvorum.test";

        register(email, fiscalCode).andExpect(status().isBadGateway());
        register(other, randomFiscalCode()).andExpect(status().isBadGateway());

        assertThat(countUsers(other)).isZero();
        verifyEmail(firstToken).andExpect(status().isOk());
    }

    @ParameterizedTest
    @CsvSource({
        "short1, 'Use at least 8 characters, with a letter and a digit.'",
        "onlyletters, 'Use at least 8 characters, with a letter and a digit.'"
    })
    void weakPasswordGets400(String password, String message) throws Exception {
        send("/auth/register", body(email, fiscalCode).replace(PASSWORD, password))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(message));
        verifyNoInteractions(emailService);
    }

    @Test
    void missingFieldsGet400() throws Exception {
        send("/auth/register", "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.administrator").value("Enter your details."))
                .andExpect(jsonPath("$.fields.association").value("Enter the details of the association."));
        send("/auth/register", "{\"administrator\": {\"email\": \"x\"}, \"association\": {}}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['administrator.firstName']").value("Enter your first name."))
                .andExpect(jsonPath("$.fields['administrator.lastName']").value("Enter your last name."))
                .andExpect(jsonPath("$.fields['administrator.email']").value("Enter a valid email address."))
                .andExpect(jsonPath("$.fields['administrator.phone']").value("Enter your phone number."))
                .andExpect(jsonPath("$.fields['administrator.password']").value("Enter a password."))
                .andExpect(jsonPath("$.fields['association.iban']").value("Enter the IBAN."));
        assertThat(countUsers("x")).isZero();
    }

    @Test
    void sameRegistrationSentTwiceAtOnceLeavesOneAccountThatCanBeConfirmed() throws Exception {
        List<Future<Integer>> answers = new ArrayList<>();
        try (ExecutorService threads = Executors.newFixedThreadPool(2)) {
            for (int i = 0; i < 2; i++) {
                answers.add(threads.submit(() ->
                        register(email, fiscalCode).andReturn().getResponse().getStatus()));
            }
        }
        for (Future<Integer> answer : answers) {
            assertThat(answer.get()).isEqualTo(201);
        }

        assertThat(countUsers(email)).isEqualTo(1);
        int confirmed = 0;
        for (String token : sentTokens(email)) {
            confirmed += verifyEmail(token).andReturn().getResponse().getStatus() == 200 ? 1 : 0;
        }
        assertThat(confirmed).isEqualTo(1);
    }

    private String registerAndConfirm(String address, String code) throws Exception {
        register(address, code).andExpect(status().isCreated());
        String body = verifyEmail(sentToken(address)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }

    private ResultActions register(String address, String code) throws Exception {
        return send("/auth/register", body(address, code));
    }

    private ResultActions verifyEmail(String token) throws Exception {
        return send("/auth/verify-email", "{\"token\":\"" + token + "\"}");
    }

    private ResultActions login(String address, String password) throws Exception {
        return send("/auth/login", "{\"email\":\"" + address + "\",\"password\":\"" + password + "\"}");
    }

    private ResultActions send(String path, String body) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private String sentToken(String address) {
        return sentTokens(address).getLast();
    }

    private List<String> sentTokens(String address) {
        ArgumentCaptor<String> bodies = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).send(eq(address), any(), bodies.capture());
        return bodies.getAllValues().stream().map(RegistrationIntegrationTest::findToken).toList();
    }

    private static String findToken(String body) {
        Matcher link = LINK.matcher(body);
        assertThat(link.find()).isTrue();
        return link.group(1);
    }

    private int countUsers(String address) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email = ?", Integer.class, address);
    }

    private static String randomFiscalCode() {
        return "RO" + ThreadLocalRandom.current().nextInt(100_000_000, 999_999_999);
    }

    private static String body(String address, String code) {
        return """
                {"administrator": {"firstName": " Ana ", "lastName": "Pop", "email": "%s",
                                   "phone": "0722 123 456", "password": "%s"},
                 "association": {"name": "Bloc M3", "address": "Str. Test 1", "fiscalCode": "%s",
                                 "iban": "RO49 AAAA 1B31 0075 9384 0000", "dueDay": 20, "readingStartDay": 1,
                                 "readingEndDay": 5, "penaltyRate": 0.2, "graceDays": 30,
                                 "approvalThreshold": 500000, "staircases": ["A", "B"]}}"""
                .formatted(address, PASSWORD, code);
    }
}
