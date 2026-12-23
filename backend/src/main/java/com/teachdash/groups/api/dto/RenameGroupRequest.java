package com.teachdash.groups.api.dto;

import com.teachdash.common.validation.Normalize;
import com.teachdash.common.validation.Title;

public record RenameGroupRequest(
		@Title String name) {

	public RenameGroupRequest {
		name = Normalize.name(name);
	}
}
