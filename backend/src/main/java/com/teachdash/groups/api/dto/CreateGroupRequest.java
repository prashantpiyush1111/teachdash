package com.teachdash.groups.api.dto;

import com.teachdash.common.validation.Normalize;
import com.teachdash.common.validation.Title;

public record CreateGroupRequest(
		@Title String name) {

	public CreateGroupRequest {
		name = Normalize.name(name);
	}
}
