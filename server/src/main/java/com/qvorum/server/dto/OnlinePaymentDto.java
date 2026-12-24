package com.qvorum.server.dto;

public record OnlinePaymentDto(Long paymentId, String clientSecret, long amount) {
}
