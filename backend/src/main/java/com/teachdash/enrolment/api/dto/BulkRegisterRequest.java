package com.teachdash.enrolment.api.dto;

import java.util.List;

import com.teachdash.common.validation.Normalize;
import com.teachdash.common.validation.TimeZoneId;
import com.teachdash.enrolment.domain.BulkStudentLine;
import com.teachdash.languages.api.validation.NativeLanguage;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record BulkRegisterRequest(
		@TimeZoneId String timeZone,
		@NotBlank @NativeLanguage String nativeLanguage,
		@NotNull @Size(min = 1, max = 50) List<BulkStudentLine> students) {

	public BulkRegisterRequest {
		nativeLanguage = Normalize.strip(nativeLanguage);
	}

	@Override
	public String toString() {
		return "BulkRegisterRequest[]";
	}
}
