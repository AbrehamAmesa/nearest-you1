package com.nearestyou.config;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.sql.SQLException;
import java.util.Locale;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Retries outermost @Transactional service calls on CockroachDB SERIALIZABLE
 * serialization conflicts (SQLSTATE 40001 / TransactionRetryWithProtoRefreshError / WriteTooOldError).
 */
@Aspect
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CockroachTransactionRetryAspect {

    private static final Logger log = LoggerFactory.getLogger(CockroachTransactionRetryAspect.class);
    private static final int MAX_ATTEMPTS = 5;

    @Around("within(com.nearestyou..*) && (@within(org.springframework.transaction.annotation.Transactional) || @annotation(org.springframework.transaction.annotation.Transactional))")
    public Object retryOnSerializationFailure(ProceedingJoinPoint pjp) throws Throwable {
        // Only retry at the outermost transaction boundary so a fresh transaction & EntityManager are opened per attempt.
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            return pjp.proceed();
        }

        int attempt = 0;
        while (true) {
            attempt++;
            try {
                return pjp.proceed();
            } catch (Throwable ex) {
                if (attempt >= MAX_ATTEMPTS || !isRetryableSerializationFailure(ex)) {
                    throw ex;
                }
                long backoffMs = (25L * attempt) + ThreadLocalRandom.current().nextLong(10L, 45L);
                log.warn("CockroachDB serialization retry (attempt {}/{}) on {}: {}",
                        attempt, MAX_ATTEMPTS, pjp.getSignature().toShortString(), ex.getMessage());
                try {
                    Thread.sleep(backoffMs);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    throw ex;
                }
            }
        }
    }

    private boolean isRetryableSerializationFailure(Throwable ex) {
        Throwable cursor = ex;
        int depth = 0;
        while (cursor != null && depth < 16) {
            if (cursor instanceof CannotAcquireLockException
                    || cursor instanceof PessimisticLockingFailureException
                    || cursor instanceof OptimisticLockingFailureException
                    || cursor instanceof TransientDataAccessException) {
                return true;
            }
            if (cursor instanceof SQLException sqlEx) {
                String state = sqlEx.getSQLState();
                if ("40001".equals(state)) {
                    return true;
                }
            }
            String msg = cursor.getMessage();
            if (msg != null) {
                String lower = msg.toLowerCase(Locale.ROOT);
                if (lower.contains("transactionretrywithprotorefresherror")
                        || lower.contains("writetooolderror")
                        || lower.contains("readwithinuncertaintyintervalerror")
                        || lower.contains("restart transaction")
                        || lower.contains("sqlstate 40001")) {
                    return true;
                }
            }
            cursor = cursor.getCause();
            depth++;
        }
        return false;
    }
}
