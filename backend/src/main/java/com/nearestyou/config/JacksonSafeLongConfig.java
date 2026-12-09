package com.nearestyou.config;

import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.JsonSerializer;
import com.fasterxml.jackson.databind.SerializerProvider;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.IOException;

/**
 * CockroachDB unique_rowid() produces 64-bit signed Long IDs (~1.23e18) that exceed
 * JavaScript's IEEE-754 Number.MAX_SAFE_INTEGER (9_007_199_254_740_991), causing
 * JSON.parse() in browsers to silently corrupt IDs. Serialize unsafe 64-bit Longs
 * as JSON strings while keeping small numeric Longs (counts, flags, etc.) numeric.
 */
@Configuration
public class JacksonSafeLongConfig {

    private static final long JS_MAX_SAFE_INTEGER = 9_007_199_254_740_991L;

    @Bean
    public Jackson2ObjectMapperBuilderCustomizer safeLongJacksonCustomizer() {
        JsonSerializer<Long> safeLongSerializer = new JsonSerializer<>() {
            @Override
            public void serialize(Long value, JsonGenerator gen, SerializerProvider serializers) throws IOException {
                if (value == null) {
                    gen.writeNull();
                } else if (Math.abs(value) > JS_MAX_SAFE_INTEGER) {
                    gen.writeString(Long.toString(value));
                } else {
                    gen.writeNumber(value);
                }
            }
        };
        return builder -> builder
                .serializerByType(Long.class, safeLongSerializer)
                .serializerByType(Long.TYPE, safeLongSerializer);
    }
}
