package com.teachdash.groups.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.teachdash.groups.domain.GroupDetail;
import com.teachdash.groups.domain.GroupMember;

public record GroupDetailResponse(
		UUID id,
		String name,
		Instant createdAt,
		int memberCount,
		List<GroupMember> members) {

	public static GroupDetailResponse from(GroupDetail detail) {
		// The count is that of the list returned, which is read after the group row.
		return new GroupDetailResponse(
				detail.group().id(),
				detail.group().name(),
				detail.group().createdAt(),
				detail.members().size(),
				detail.members());
	}
}
