package com.teachdash.enrolment.domain;

import java.util.List;

public record BulkRegisterResponse(
		int created,
		int failed,
		List<BulkLineResult> results) {

	@Override
	public String toString() {
		return "BulkRegisterResponse[created=" + created + ", failed=" + failed + "]";
	}
}
