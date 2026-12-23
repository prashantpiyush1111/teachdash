package com.teachdash.imports.domain;

/** A rectangle of a page in fractions of its width and height. */
public record CropRect(
		double x,
		double y,
		double width,
		double height) {
}
