package com.teachdash.groups.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.teachdash.groups.domain.Group;

public record GroupResponse(
		UUID id,
		String name,
		Instant createdAt,
		int memberCount) {

	public static GroupResponse from(Group group) {
		return new GroupResponse(group.id(), group.name(), group.createdAt(), group.memberCount());
	}
}
