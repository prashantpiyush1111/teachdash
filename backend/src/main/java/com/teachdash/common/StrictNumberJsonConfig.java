package com.teachdash.common;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import tools.jackson.databind.cfg.CoercionAction;
import tools.jackson.databind.cfg.CoercionInputShape;

/** A string, boolean or empty string is not a floating point number: it fails with INVALID_TYPE; an integer is one. */
@Configuration(proxyBeanMethods = false)
class StrictNumberJsonConfig {

	@Bean
	JsonMapperBuilderCustomizer strictNumberCustomizer() {
		return builder -> {
			for (Class<?> type : new Class<?>[] { Double.class, Double.TYPE }) {
				builder.withCoercionConfig(type, config -> config
						.setCoercion(CoercionInputShape.String, CoercionAction.Fail)
						.setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail)
						.setCoercion(CoercionInputShape.EmptyString, CoercionAction.Fail));
			}
		};
	}
}
