package com.teachdash.plans.persistence;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import org.springframework.stereotype.Repository;

// STUB: no query yet
@Repository
public class TeacherPlanRepository {

	// STUB: stores nothing; R4-S8 verifies the call
	public void upsert(UUID teacherId, String planCode, LocalDate validUntil, Instant updatedAt) {
	}
}
