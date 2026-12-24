package com.qvorum.server.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.PaymentGateway.CardPayment;
import com.qvorum.server.integration.PaymentGateway.CardStatus;
import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpStatus;

class StripePaymentGatewayTest {

    private HttpServer server;
    private StripePaymentGateway gateway;
    private int answerStatus = 200;
    private String answer;
    private String request;
    private String requestBody;
    private String authorization;

    @BeforeEach
    void startFakeStripe() throws Exception {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> {
            request = exchange.getRequestMethod() + " " + exchange.getRequestURI();
            requestBody = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            authorization = exchange.getRequestHeaders().getFirst("Authorization");
            byte[] body = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(answerStatus, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        gateway = new StripePaymentGateway("sk_test_fake", url());
        answer = intent("requires_payment_method", "null");
    }

    @AfterEach
    void stopFakeStripe() {
        server.stop(0);
    }

    @Test
    void startSendsTheAmountInBani() {
        CardPayment payment = gateway.start(63605);

        assertThat(payment).isEqualTo(new CardPayment("pi_1", "pi_1_secret", CardStatus.WAITING));
        assertThat(request).isEqualTo("POST /v1/payment_intents");
        assertThat(requestBody).contains("amount=63605", "currency=ron",
                "automatic_payment_methods%5Benabled%5D=true",
                "automatic_payment_methods%5Ballow_redirects%5D=never");
        assertThat(authorization).isEqualTo("Bearer sk_test_fake");
    }

    @ParameterizedTest
    @CsvSource({
            "succeeded, null, SUCCEEDED",
            "canceled, null, CANCELED",
            "processing, null, WAITING",
            "requires_action, null, WAITING",
            "requires_payment_method, null, WAITING",
            "requires_payment_method, {}, DECLINED"})
    void findTranslatesTheStatus(String status, String lastError, CardStatus expected) {
        answer = intent(status, lastError);

        assertThat(gateway.find("pi_1").status()).isEqualTo(expected);
        assertThat(request).isEqualTo("GET /v1/payment_intents/pi_1");
    }

    @Test
    void cancelCallsStripe() {
        gateway.cancel("pi_1");

        assertThat(request).isEqualTo("POST /v1/payment_intents/pi_1/cancel");
    }

    @Test
    void refusedRequestBecomes502() {
        answerStatus = 401;

        assertUnavailable(gateway);
    }

    @Test
    void paymentUnknownToStripeCountsAsCanceled() {
        answerStatus = 404;
        answer = "{\"error\":{\"message\":\"No such payment_intent\"}}";

        assertThat(gateway.find("pi_1").status()).isEqualTo(CardStatus.CANCELED);
    }

    @Test
    void unreachableStripeBecomes502() {
        server.stop(0);

        assertUnavailable(gateway);
    }

    @Test
    void missingKeyBecomes502WithoutCallingStripe() {
        assertUnavailable(new StripePaymentGateway("", url()));
        assertThat(request).isNull();
    }

    private static void assertUnavailable(PaymentGateway gateway) {
        assertThatThrownBy(() -> gateway.start(100))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    private String url() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    private static String intent(String status, String lastError) {
        return "{\"id\":\"pi_1\",\"client_secret\":\"pi_1_secret\",\"status\":\"" + status
                + "\",\"last_payment_error\":" + lastError + ",\"livemode\":false}";
    }
}
