package com.qvorum.server.service.billing;

import com.qvorum.server.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class PaymentSettlement {

    private static final Logger log = LoggerFactory.getLogger(PaymentSettlement.class);

    private final PaymentService paymentService;

    public PaymentSettlement(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @Scheduled(
            initialDelayString = "${qvorum.payments.check-interval}",
            fixedDelayString = "${qvorum.payments.check-interval}")
    public void settleFinishedPayments() {
        for (Long paymentId : paymentService.findWaitingPaymentIds()) {
            try {
                paymentService.settleIfFinished(paymentId);
            } catch (ApiException e) {
                log.warn("Payment {} could not be checked: {}", paymentId, e.getMessage());
                return;
            }
        }
    }
}
