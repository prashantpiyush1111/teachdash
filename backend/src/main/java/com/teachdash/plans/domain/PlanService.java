package com.teachdash.plans.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.plans.persistence.PlanRepository;

@Component
public class PlanService {

	private final PlanRepository repository;

	PlanService(PlanRepository repository) {
		this.repository = repository;
	}

	public List<Plan> all() {
		return repository.findAll();
	}

	// STUB
	public Plan limitsOf(UUID teacherId) {
		return null;
	}

	// STUB
	public void assignInitial(UUID teacherId) {
	}

	// STUB
	public TeacherPlan read(UUID teacherId) {
		return null;
	}

	// STUB
	public TeacherPlan set(UUID teacherId, String planCode, LocalDate validUntil) {
		return null;
	}
}
