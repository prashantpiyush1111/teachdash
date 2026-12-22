package com.teachdash.enrolment.api.dto;

import java.util.Map;

import com.fasterxml.jackson.annotation.JsonAnySetter;

/**
 * One line of a bulk request. Jackson ignores unknown properties by default; {@code unknown} collects them so the
 * service can reject the whole request (student-enrolment R18-S11). Their names are user text and never echoed.
 */
public record BulkStudentLine(
		String name,
		String email,
		@JsonAnySetter Map<String, Object> unknown) {

	public boolean hasUnknownProperty() {
		return unknown != null && !unknown.isEmpty();
	}

	@Override
	public String toString() {
		return "BulkStudentLine[]";
	}
}
