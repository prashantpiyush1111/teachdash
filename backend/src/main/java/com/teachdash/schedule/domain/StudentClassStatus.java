package com.teachdash.schedule.domain;

/** The status a student sees: it does not tell a paid cancellation from one in advance. */
public enum StudentClassStatus {
	SCHEDULED,
	HELD,
	CANCELLED;

	public static StudentClassStatus of(ClassStatus stored) {
		if (stored == null) {
			return SCHEDULED;
		}
		return switch (stored) {
			case HELD -> HELD;
			case CANCELLED_IN_ADVANCE, CANCELLED_PAID -> CANCELLED;
		};
	}
}
