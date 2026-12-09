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
    private static final int MAX_ATTEMPTS = 8;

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
                long baseDelayMs = Math.min(640L, 25L * (1L << Math.min(attempt - 1, 5)));
                long backoffMs = baseDelayMs + ThreadLocalRandom.current().nextLong(10L, 50L);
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

    public static boolean isRetryableSerializationFailure(Throwable ex) {
        if (ex == null) return false;
        java.util.ArrayDeque<Throwable> queue = new java.util.ArrayDeque<>();
        java.util.Set<Throwable> visited = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        queue.add(ex);
        visited.add(ex);

        int inspected = 0;
        while (!queue.isEmpty() && inspected < 64) {
            Throwable cursor = queue.poll();
            inspected++;

            if (cursor instanceof CannotAcquireLockException
                    || cursor instanceof PessimisticLockingFailureException
                    || cursor instanceof OptimisticLockingFailureException
                    || cursor instanceof TransientDataAccessException) {
                return true;
            }
            if (cursor instanceof SQLException sqlEx) {
                if ("40001".equals(sqlEx.getSQLState())) {
                    return true;
                }
                SQLException nextSql = sqlEx.getNextException();
                if (nextSql != null && visited.add(nextSql)) {
                    queue.add(nextSql);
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
            Throwable cause = cursor.getCause();
            if (cause != null && visited.add(cause)) {
                queue.add(cause);
            }
            for (Throwable suppressed : cursor.getSuppressed()) {
                if (suppressed != null && visited.add(suppressed)) {
                    queue.add(suppressed);
                }
            }
        }
        return false;
    }
}
