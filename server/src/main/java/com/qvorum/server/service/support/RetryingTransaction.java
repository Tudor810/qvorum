package com.qvorum.server.service.support;

import java.time.Duration;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.locks.LockSupport;
import java.util.function.Supplier;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class RetryingTransaction {

    private static final int MAX_ATTEMPTS = 8;
    private static final long LONGEST_PAUSE_MILLIS = 50;

    private final TransactionTemplate transactionTemplate;

    public RetryingTransaction(TransactionTemplate transactionTemplate) {
        this.transactionTemplate = transactionTemplate;
    }

    public <T> T execute(Supplier<T> change) {
        for (int attempt = 1; ; attempt++) {
            try {
                return transactionTemplate.execute(transaction -> change.get());
            } catch (DataIntegrityViolationException | PessimisticLockingFailureException anotherRequestWasFirst) {
                if (attempt == MAX_ATTEMPTS) {
                    throw anotherRequestWasFirst;
                }
                pause();
            }
        }
    }

    private static void pause() {
        long millis = ThreadLocalRandom.current().nextLong(LONGEST_PAUSE_MILLIS);
        LockSupport.parkNanos(Duration.ofMillis(millis).toNanos());
    }
}
