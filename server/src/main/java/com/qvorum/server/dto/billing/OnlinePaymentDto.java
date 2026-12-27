package com.qvorum.server.dto.billing;

public record OnlinePaymentDto(Long paymentId, String clientSecret, long amount) {
}
