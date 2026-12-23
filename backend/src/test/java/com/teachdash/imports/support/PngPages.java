package com.teachdash.imports.support;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;
import java.util.zip.DeflaterOutputStream;

/** PNG pages of a chosen colour type and bit depth, assembled by hand so that their samples are exactly as given. */
public final class PngPages {

	public static final int RGB = 2;

	public static final int PALETTE = 3;

	public static final int GREY_ALPHA = 4;

	public static final int RGBA = 6;

	private PngPages() {
	}

	/** The samples of one pixel: one per channel of the colour type, for a palette the index. */
	public interface Pixels {
		int[] at(int x, int y);
	}

	/** A page of an 8 or 16 bit colour type without a palette. */
	public static byte[] png(int width, int height, int colourType, int bitDepth, Pixels pixels) {
		return png(width, height, colourType, bitDepth, null, null, pixels);
	}

	/** An 8-bit palette page; {@code palette} holds RGB triples and {@code alphas} the tRNS bytes, or null. */
	public static byte[] indexed(int width, int height, byte[] palette, byte[] alphas, Pixels pixels) {
		return png(width, height, PALETTE, 8, palette, alphas, pixels);
	}

	private static byte[] png(
			int width,
			int height,
			int colourType,
			int bitDepth,
			byte[] palette,
			byte[] alphas,
			Pixels pixels) {
		ByteArrayOutputStream header = new ByteArrayOutputStream();
		header.writeBytes(be32(width));
		header.writeBytes(be32(height));
		header.writeBytes(new byte[] { (byte) bitDepth, (byte) colourType, 0, 0, 0 });

		ByteArrayOutputStream data = new ByteArrayOutputStream();
		try (DeflaterOutputStream deflated = new DeflaterOutputStream(data)) {
			for (int y = 0; y < height; y++) {
				deflated.write(0); // filter: none
				for (int x = 0; x < width; x++) {
					for (int sample : pixels.at(x, y)) {
						if (bitDepth == 16) {
							deflated.write(sample >> 8);
						}
						deflated.write(sample);
					}
				}
			}
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}

		ByteArrayOutputStream png = new ByteArrayOutputStream();
		png.writeBytes(new byte[] { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n' });
		chunk(png, "IHDR", header.toByteArray());
		if (palette != null) {
			chunk(png, "PLTE", palette);
		}
		if (alphas != null) {
			chunk(png, "tRNS", alphas);
		}
		chunk(png, "IDAT", data.toByteArray());
		chunk(png, "IEND", new byte[0]);
		return png.toByteArray();
	}

	private static void chunk(ByteArrayOutputStream out, String type, byte[] data) {
		byte[] name = type.getBytes(StandardCharsets.US_ASCII);
		CRC32 crc = new CRC32();
		crc.update(name);
		crc.update(data);
		out.writeBytes(be32(data.length));
		out.writeBytes(name);
		out.writeBytes(data);
		out.writeBytes(be32((int) crc.getValue()));
	}

	private static byte[] be32(int value) {
		return new byte[] { (byte) (value >> 24), (byte) (value >> 16), (byte) (value >> 8), (byte) value };
	}
}
