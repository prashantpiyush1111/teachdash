package com.teachdash.imports.domain;

import org.springframework.core.io.InputStreamSource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.teachdash.common.ApiException;

/** STUB: rewritten in pass 2. */
@Component
public class PageCropper {

	public byte[] crop(InputStreamSource page, CropRect rect) {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
