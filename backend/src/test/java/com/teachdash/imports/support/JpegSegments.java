package com.teachdash.imports.support;

import java.awt.color.ColorSpace;
import java.awt.color.ICC_Profile;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;

/** The marker segments of a JPEG: what the crop tests read from a result and add to a page. */
public final class JpegSegments {

	public static final int APP0 = 0xE0;

	public static final int APP1 = 0xE1;

	public static final int APP2 = 0xE2;

	private static final int DQT = 0xDB;

	private static final int SOS = 0xDA;

	private static final int SOF_BASELINE = 0xC0;

	private static final int SOF_PROGRESSIVE = 0xC2;

	private JpegSegments() {
	}

	/** One segment before the scan: its marker (the byte after FF) and its data without the length field. */
	public record Segment(
			int marker,
			byte[] data) {
	}

	/** The segments between the start of image and the first scan, in order. */
	public static List<Segment> segments(byte[] jpeg) {
		if (!CropFixtures.isJpeg(jpeg)) {
			throw new AssertionError("Not a JPEG: " + jpeg.length + " bytes");
		}
		List<Segment> segments = new ArrayList<>();
		int at = 2;
		while ((jpeg[at + 1] & 0xFF) != SOS) {
			if (jpeg[at] != (byte) 0xFF) {
				throw new AssertionError("No marker at " + at);
			}
			int length = ((jpeg[at + 2] & 0xFF) << 8) | (jpeg[at + 3] & 0xFF);
			segments.add(new Segment(jpeg[at + 1] & 0xFF, Arrays.copyOfRange(jpeg, at + 4, at + 2 + length)));
			at += 2 + length;
		}
		return segments;
	}

	public static List<Integer> markers(byte[] jpeg) {
		return segments(jpeg).stream().map(Segment::marker).toList();
	}

	/** The number of colour components the frame header declares. */
	public static int components(byte[] jpeg) {
		return segments(jpeg).stream()
				.filter(segment -> segment.marker() == SOF_BASELINE || segment.marker() == SOF_PROGRESSIVE)
				.map(segment -> segment.data()[5] & 0xFF)
				.findFirst()
				.orElseThrow(() -> new AssertionError("No frame header"));
	}

	/** The 8-bit quantisation tables by their number, each as its 64 values in the order of the file. */
	public static Map<Integer, List<Integer>> quantisationTables(byte[] jpeg) {
		Map<Integer, List<Integer>> tables = new TreeMap<>();
		for (Segment segment : segments(jpeg)) {
			if (segment.marker() != DQT) {
				continue;
			}
			byte[] data = segment.data();
			for (int at = 0; at < data.length; at += 65) {
				if ((data[at] & 0xF0) != 0) {
					throw new AssertionError("A 16-bit quantisation table");
				}
				List<Integer> values = new ArrayList<>();
				for (int i = 1; i <= 64; i++) {
					values.add(data[at + i] & 0xFF);
				}
				tables.put(data[at] & 0x0F, values);
			}
		}
		return tables;
	}

	/** An RGB JPEG the JDK writer makes at this quality, 1 to 100: the reference for the quantisation tables. */
	public static byte[] jdkJpegOfQuality(int quality) {
		BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
		ImageWriter writer = ImageIO.getImageWritersByFormatName("jpg").next();
		ByteArrayOutputStream bytes = new ByteArrayOutputStream();
		try (ImageOutputStream out = ImageIO.createImageOutputStream(bytes)) {
			writer.setOutput(out);
			ImageWriteParam param = writer.getDefaultWriteParam();
			param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
			param.setCompressionQuality(quality / 100f);
			writer.write(null, new IIOImage(image, null, null), param);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		finally {
			writer.dispose();
		}
		return bytes.toByteArray();
	}

	/**
	 * The JPEG with an EXIF segment of this orientation and an ICC profile segment (sRGB) after its JFIF segment, or
	 * after the start of image when it has none.
	 */
	public static byte[] withExifAndIcc(byte[] jpeg, int orientation) {
		List<Segment> segments = segments(jpeg);
		int at = segments.getFirst().marker() == APP0 ? 6 + segments.getFirst().data().length : 2;

		ByteArrayOutputStream exif = new ByteArrayOutputStream();
		exif.writeBytes("Exif\0\0".getBytes(StandardCharsets.US_ASCII));
		// big-endian TIFF header, one entry in the first directory (orientation, SHORT, count 1), no next directory
		exif.writeBytes(new byte[] {
				'M', 'M', 0, 42, 0, 0, 0, 8,
				0, 1,
				0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, (byte) orientation, 0, 0,
				0, 0, 0, 0 });

		ByteArrayOutputStream icc = new ByteArrayOutputStream();
		icc.writeBytes("ICC_PROFILE\0".getBytes(StandardCharsets.US_ASCII));
		icc.write(1); // chunk 1 of 1
		icc.write(1);
		icc.writeBytes(ICC_Profile.getInstance(ColorSpace.CS_sRGB).getData());

		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.write(jpeg, 0, at);
		write(out, APP1, exif.toByteArray());
		write(out, APP2, icc.toByteArray());
		out.write(jpeg, at, jpeg.length - at);
		return out.toByteArray();
	}

	/**
	 * The JPEG with an ICC profile segment that holds no valid profile, after its JFIF segment, or after the start of
	 * image when it has none.
	 */
	public static byte[] withInvalidIcc(byte[] jpeg) {
		List<Segment> segments = segments(jpeg);
		int at = segments.getFirst().marker() == APP0 ? 6 + segments.getFirst().data().length : 2;

		ByteArrayOutputStream icc = new ByteArrayOutputStream();
		icc.writeBytes("ICC_PROFILE\0".getBytes(StandardCharsets.US_ASCII));
		icc.write(1); // chunk 1 of 1
		icc.write(1);
		icc.writeBytes(new byte[256]);

		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.write(jpeg, 0, at);
		write(out, APP2, icc.toByteArray());
		out.write(jpeg, at, jpeg.length - at);
		return out.toByteArray();
	}

	private static void write(ByteArrayOutputStream out, int marker, byte[] data) {
		int length = data.length + 2;
		if (length > 0xFFFF) {
			throw new IllegalArgumentException("Too long for one segment: " + length);
		}
		out.write(0xFF);
		out.write(marker);
		out.write(length >> 8);
		out.write(length);
		out.writeBytes(data);
	}
}
