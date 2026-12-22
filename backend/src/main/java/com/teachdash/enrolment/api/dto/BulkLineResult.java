package com.teachdash.enrolment.api.dto;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.teachdash.common.FieldErrorDetail;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record BulkLineResult(
		int index,
		String email,
		String status,
		UUID id,
		String mailedTo,
		String setPasswordLink,
		String code,
		List<FieldErrorDetail> errors,
		Long retryAfterSeconds) {

	public static final String CREATED = "created";
	public static final String FAILED = "failed";

	public static BulkLineResult created(int index, String email, UUID id, String mailedTo, String setPasswordLink) {
		return new BulkLineResult(index, email, CREATED, id, mailedTo, setPasswordLink, null, null, null);
	}

	public static BulkLineResult failed(
			int index,
			String email,
			String code,
			List<FieldErrorDetail> errors,
			Long retryAfterSeconds) {
		return new BulkLineResult(
				index, email, FAILED, null, null, null, code, errors == null || errors.isEmpty() ? null : errors,
				retryAfterSeconds);
	}

	@Override
	public String toString() {
		return "BulkLineResult[index=" + index + ", status=" + status + ", code=" + code + "]";
	}
}
