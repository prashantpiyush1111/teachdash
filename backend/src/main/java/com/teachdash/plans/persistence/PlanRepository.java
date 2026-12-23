package com.teachdash.plans.persistence;

import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.plans.domain.Plan;

@Repository
public class PlanRepository {

	private final JdbcClient jdbc;

	PlanRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public List<Plan> findAll() {
		return jdbc.sql("""
				select code, rank, is_default, max_students, media_quota_bytes, llm_daily_tokens
				from plans order by rank
				""")
				.query((rs, i) -> new Plan(rs.getString("code"), rs.getInt("rank"), rs.getBoolean("is_default"),
						rs.getInt("max_students"), rs.getLong("media_quota_bytes"), rs.getLong("llm_daily_tokens")))
				.list();
	}
}
