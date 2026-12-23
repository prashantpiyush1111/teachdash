package com.teachdash.groups.domain;

import java.util.UUID;

public record GroupMember(
		UUID id,
		String name) {
}
