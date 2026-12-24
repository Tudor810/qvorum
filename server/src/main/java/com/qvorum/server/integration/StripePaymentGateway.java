package com.qvorum.server.integration;

import com.qvorum.server.exception.ApiException;
import java.time.Duration;
import java.util.Map;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Service
public class StripePaymentGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(StripePaymentGateway.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    private static final String CURRENCY = "ron";
    private static final Pattern ERROR_MESSAGE = Pattern.compile("\"message\"\\s*:\\s*\"([^\"]*)\"");
    private static final ParameterizedTypeReference<Map<String, Object>> JSON_OBJECT =
            new ParameterizedTypeReference<>() { };

    private final String secretKey;
    private final RestClient stripe;

    public StripePaymentGateway(
            @Value("${stripe.secret-key}") String secretKey,
            @Value("${stripe.url}") String url) {
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(TIMEOUT);
        requests.setReadTimeout(TIMEOUT);
        this.secretKey = secretKey;
        this.stripe = RestClient.builder()
                .baseUrl(url)
                .requestFactory(requests)
                .defaultHeaders(headers -> headers.setBearerAuth(secretKey))
                .build();
    }

    @Override
    public CardPayment start(long amount) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("amount", String.valueOf(amount));
        form.add("currency", CURRENCY);
        form.add("automatic_payment_methods[enabled]", "true");
        form.add("automatic_payment_methods[allow_redirects]", "never");
        return callStripe(() -> toCardPayment(stripe.post()
                .uri("/v1/payment_intents")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(JSON_OBJECT)));
    }

    @Override
    public CardPayment find(String id) {
        return callStripe(() -> {
            try {
                return toCardPayment(stripe.get()
                        .uri("/v1/payment_intents/{id}", id)
                        .retrieve()
                        .body(JSON_OBJECT));
            } catch (HttpClientErrorException.NotFound e) {
                log.warn("Stripe does not know the payment {}, so it counts as canceled", id);
                return new CardPayment(id, null, CardStatus.CANCELED);
            }
        });
    }

    @Override
    public void cancel(String id) {
        callStripe(() -> stripe.post()
                .uri("/v1/payment_intents/{id}/cancel", id)
                .retrieve()
                .toBodilessEntity());
    }

    private <T> T callStripe(Supplier<T> call) {
        if (secretKey.isBlank()) {
            log.warn("STRIPE_SECRET_KEY is not set, so online payments are not available");
            throw unavailable();
        }
        try {
            return call.get();
        } catch (RestClientResponseException e) {
            log.error("Stripe refused the request with status {}: {}", e.getStatusCode().value(), reasonOf(e));
            throw unavailable();
        } catch (RestClientException e) {
            log.error("Could not reach Stripe: {}", e.getClass().getSimpleName());
            throw unavailable();
        }
    }

    private static String reasonOf(RestClientResponseException e) {
        if (e.getStatusCode().isSameCodeAs(HttpStatus.UNAUTHORIZED)) {
            return "check STRIPE_SECRET_KEY";
        }
        Matcher message = ERROR_MESSAGE.matcher(e.getResponseBodyAsString());
        return message.find() ? message.group(1) : "no reason given";
    }

    private static CardPayment toCardPayment(Map<String, Object> intent) {
        return new CardPayment(
                (String) intent.get("id"), (String) intent.get("client_secret"), statusOf(intent));
    }

    private static CardStatus statusOf(Map<String, Object> intent) {
        return switch ((String) intent.get("status")) {
            case "succeeded" -> CardStatus.SUCCEEDED;
            case "canceled" -> CardStatus.CANCELED;
            case "requires_payment_method" ->
                    intent.get("last_payment_error") == null ? CardStatus.WAITING : CardStatus.DECLINED;
            default -> CardStatus.WAITING;
        };
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_GATEWAY,
                "Online payments are not available right now. Please try again later.");
    }
}
