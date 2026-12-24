package com.qvorum.server.service;

import java.util.function.Supplier;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class RetryingTransaction {

    private final TransactionTemplate transactionTemplate;

    public RetryingTransaction(TransactionTemplate transactionTemplate) {
        this.transactionTemplate = transactionTemplate;
    }

    public <T> T execute(Supplier<T> change) {
        try {
            return transactionTemplate.execute(transaction -> change.get());
        } catch (DataIntegrityViolationException savedByAnotherRequest) {
            return transactionTemplate.execute(transaction -> change.get());
        }
    }
}
