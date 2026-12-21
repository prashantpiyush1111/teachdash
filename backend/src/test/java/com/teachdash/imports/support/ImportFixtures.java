package com.teachdash.imports.support;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.zip.CRC32;

import javax.imageio.ImageIO;

import com.teachdash.support.ImageFixtures;

/** Images the JDK's own readers can read, of chosen dimensions and sizes, and the broken ones the import tests need. */
public final class ImportFixtures {

	private static final int PNG_CHUNK_OVERHEAD = 12;

	private static final int JPEG_COMMENT_OVERHEAD = 4;

	private ImportFixtures() {
	}

	/** A readable grey PNG of the given dimensions, as the JDK writes it. */
	public static byte[] png(int width, int height) {
		return write(width, height, "png");
	}

	/** A readable grey JPEG of the given dimensions, as the JDK writes it. */
	public static byte[] jpeg(int width, int height) {
		return write(width, height, "jpg");
	}

	/** A readable PNG of exactly the given size: a private ancillary chunk before IEND carries the padding. */
	public static byte[] png(int width, int height, int size) {
		byte[] base = png(width, height);
		requirePaddable(base.length, size, PNG_CHUNK_OVERHEAD);
		if (base.length == size) {
			return base;
		}
		return insertBeforeIend(base, chunk("teXt", new byte[size - base.length - PNG_CHUNK_OVERHEAD]));
	}

	/** A readable JPEG of exactly the given size: a comment segment after SOI carries the padding. */
	public static byte[] jpeg(int width, int height, int size) {
		byte[] base = jpeg(width, height);
		requirePaddable(base.length, size, JPEG_COMMENT_OVERHEAD);
		if (base.length == size) {
			return base;
		}
		int payload = size - base.length - JPEG_COMMENT_OVERHEAD;
		byte[] comment = new byte[payload + JPEG_COMMENT_OVERHEAD];
		comment[0] = (byte) 0xFF;
		comment[1] = (byte) 0xFE;
		int length = payload + 2;
		comment[2] = (byte) (length >> 8);
		comment[3] = (byte) length;
		byte[] result = new byte[size];
		System.arraycopy(base, 0, result, 0, 2);
		System.arraycopy(comment, 0, result, 2, comment.length);
		System.arraycopy(base, 2, result, 2 + comment.length, base.length - 2);
		return result;
	}

	/** A readable PNG of exactly the given size that carries an EXIF-style chunk with an orientation tag. */
	public static byte[] pngWithOrientation(int width, int height, int size) {
		byte[] exif = {
				'M', 'M', 0, 42, 0, 0, 0, 8,
				0, 1,
				0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0,
				0, 0, 0, 0 };
		byte[] base = insertBeforeIend(png(width, height), chunk("eXIf", exif));
		requirePaddable(base.length, size, PNG_CHUNK_OVERHEAD);
		if (base.length == size) {
			return base;
		}
		return insertBeforeIend(base, chunk("teXt", new byte[size - base.length - PNG_CHUNK_OVERHEAD]));
	}

	/** A PNG whose header declares 60000 by 60000 pixels, with no pixel data at all. */
	public static byte[] hugePng() {
		return ImageFixtures.png(60000, 60000);
	}

	/** A PNG with a complete IHDR of a sensible size whose bit depth no reader accepts. */
	public static byte[] pngTheReaderThrowsOn() {
		byte[] bytes = ImageFixtures.png(10, 10);
		bytes[24] = 3;
		return bytes;
	}

	/** The PNG signature and 12 header bytes: an IHDR chunk that is cut short. */
	public static byte[] pngWithoutCompleteHeader() {
		return Arrays.copyOf(ImageFixtures.png(10, 10), 20);
	}

	public static byte[] html(int size) {
		byte[] head = "<html><body>not an image</body></html>".getBytes(StandardCharsets.UTF_8);
		return Arrays.copyOf(head, Math.max(size, head.length));
	}

	private static void requirePaddable(int baseLength, int size, int overhead) {
		if (size != baseLength && size < baseLength + overhead) {
			throw new IllegalArgumentException("Cannot make an image of " + size + " bytes from " + baseLength);
		}
	}

	private static byte[] write(int width, int height, String format) {
		BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_BYTE_GRAY);
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		try {
			ImageIO.write(image, format, out);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		return out.toByteArray();
	}

	private static byte[] chunk(String type, byte[] data) {
		byte[] typeBytes = type.getBytes(StandardCharsets.US_ASCII);
		CRC32 crc = new CRC32();
		crc.update(typeBytes);
		crc.update(data);
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.writeBytes(be32(data.length));
		out.writeBytes(typeBytes);
		out.writeBytes(data);
		out.writeBytes(be32(crc.getValue()));
		return out.toByteArray();
	}

	private static byte[] insertBeforeIend(byte[] png, byte[] chunk) {
		int iend = png.length - PNG_CHUNK_OVERHEAD;
		byte[] result = new byte[png.length + chunk.length];
		System.arraycopy(png, 0, result, 0, iend);
		System.arraycopy(chunk, 0, result, iend, chunk.length);
		System.arraycopy(png, iend, result, iend + chunk.length, PNG_CHUNK_OVERHEAD);
		return result;
	}

	private static byte[] be32(long value) {
		return new byte[] { (byte) (value >> 24), (byte) (value >> 16), (byte) (value >> 8), (byte) value };
	}
}
