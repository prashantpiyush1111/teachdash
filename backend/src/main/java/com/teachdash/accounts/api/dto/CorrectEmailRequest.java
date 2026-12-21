package com.teachdash.accounts.api.dto;

import com.teachdash.common.validation.EmailAddress;
import com.teachdash.common.validation.Normalize;

public record CorrectEmailRequest(
		@EmailAddress String email) {

	public CorrectEmailRequest {
		email = Normalize.strip(email);
	}

	@Override
	public String toString() {
		return "CorrectEmailRequest[]";
	}
}
