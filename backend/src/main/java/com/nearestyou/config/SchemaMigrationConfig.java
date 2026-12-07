package com.nearestyou.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;

/**
 * Ensures pre-existing populated PostgreSQL / CockroachDB tables (`deliveries`, `orders`)
 * safely receive Smart Group Delivery columns and backfilled defaults BEFORE Hibernate
 * `ddl-auto=update` inspects or alters the schema.
 */
@Component
public class SchemaMigrationConfig implements BeanPostProcessor, Ordered {

    private static final Logger log = LoggerFactory.getLogger(SchemaMigrationConfig.class);

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
        if (bean instanceof DataSource dataSource) {
            applyIdempotentColumnBackfills(dataSource);
        }
        return bean;
    }

    private void applyIdempotentColumnBackfills(DataSource dataSource) {
        try (Connection conn = dataSource.getConnection()) {
            if (!conn.getAutoCommit()) {
                conn.setAutoCommit(true);
            }
            if (tableExists(conn, "deliveries")) {
                executeStatements(conn, List.of(
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS delivery_mode VARCHAR(255) DEFAULT 'STANDARD'",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS delivery_group_id BIGINT",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS original_delivery_fee NUMERIC(12, 2)",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS shared_delivery_fee NUMERIC(12, 2)",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS delivery_savings NUMERIC(12, 2) DEFAULT 0",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS road_name VARCHAR(255)",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS normalized_road_key VARCHAR(255)",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS stop_sequence INTEGER",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS group_wait_expires_at TIMESTAMPTZ",
                        "UPDATE deliveries SET delivery_mode = 'STANDARD' WHERE delivery_mode IS NULL OR delivery_mode = ''",
                        "UPDATE deliveries SET delivery_savings = 0 WHERE delivery_savings IS NULL"
                ));
            }
            if (tableExists(conn, "orders")) {
                executeStatements(conn, List.of(
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_mode VARCHAR(255) DEFAULT 'STANDARD'",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_group_id BIGINT",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS original_delivery_fee NUMERIC(12, 2)",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS shared_delivery_fee NUMERIC(12, 2)",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_savings NUMERIC(12, 2) DEFAULT 0",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS road_name VARCHAR(255)",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS normalized_road_key VARCHAR(255)",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS stop_sequence INTEGER",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS group_wait_expires_at TIMESTAMPTZ",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_lat NUMERIC(10, 6)",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_lng NUMERIC(10, 6)",
                        "UPDATE orders SET delivery_mode = 'STANDARD' WHERE delivery_mode IS NULL OR delivery_mode = ''",
                        "UPDATE orders SET delivery_savings = 0 WHERE delivery_savings IS NULL"
                ));
            }
        } catch (Exception ex) {
            log.warn("Pre-JPA schema migration check skipped/partial: {}", ex.getMessage());
        }
    }

    private boolean tableExists(Connection conn, String tableName) {
        try (Statement st = conn.createStatement()) {
            st.execute("SELECT 1 FROM " + tableName + " WHERE 1 = 0");
            return true;
        } catch (SQLException ex) {
            return false;
        }
    }

    private void executeStatements(Connection conn, List<String> sqlList) {
        for (String sql : sqlList) {
            try (Statement st = conn.createStatement()) {
                st.execute(sql);
            } catch (SQLException ex) {
                log.warn("Schema patch statement skipped ({}): {}", sql, ex.getMessage());
            }
        }
    }
}
