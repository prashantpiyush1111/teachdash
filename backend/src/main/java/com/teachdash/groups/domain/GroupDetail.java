package com.teachdash.groups.domain;

import java.util.List;

public record GroupDetail(
		Group group,
		List<GroupMember> members) {
}
