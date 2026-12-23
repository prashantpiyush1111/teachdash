package com.teachdash.schedule.domain;

/** The stored outcome of a class; a class without one is still to come or not yet marked. */
public enum ClassStatus {
	HELD,
	CANCELLED_IN_ADVANCE,
	CANCELLED_PAID
}
