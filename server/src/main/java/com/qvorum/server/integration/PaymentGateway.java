package com.qvorum.server.integration;

public interface PaymentGateway {

    enum CardStatus {
        WAITING,
        SUCCEEDED,
        DECLINED,
        CANCELED
    }

    record CardPayment(String id, String clientSecret, CardStatus status) {
    }

    CardPayment start(long amount);

    CardPayment find(String id);

    void cancel(String id);
}
