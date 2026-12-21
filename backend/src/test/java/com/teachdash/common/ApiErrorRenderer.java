package com.teachdash.common;

import tools.jackson.databind.json.JsonMapper;

/** Test support: the JSON body that the API handler renders for an ApiException. */
public final class ApiErrorRenderer {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	private ApiErrorRenderer() {
	}

	public static String render(ApiException exception) {
		return MAPPER.writeValueAsString(new ApiExceptionHandler(null).handle(exception).getBody());
	}
}
