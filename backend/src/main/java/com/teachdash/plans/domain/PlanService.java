package com.teachdash.plans.domain;

import java.util.List;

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
}
