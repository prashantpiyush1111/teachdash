package com.teachdash.plans.api;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.plans.api.dto.PlanResponse;
import com.teachdash.plans.domain.PlanService;

@RestController
class PlanController {

	private final PlanService plans;

	PlanController(PlanService plans) {
		this.plans = plans;
	}

	@GetMapping("/api/plans")
	List<PlanResponse> plans() {
		return plans.all().stream()
				.map(plan -> new PlanResponse(plan.code(), plan.rank(), plan.isDefault(), plan.maxStudents(),
						plan.mediaQuotaBytes(), plan.llmDailyTokens()))
				.toList();
	}
}
