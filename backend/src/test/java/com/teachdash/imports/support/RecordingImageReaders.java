package com.teachdash.imports.support;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.metadata.IIOMetadata;
import javax.imageio.spi.IIORegistry;
import javax.imageio.spi.ImageReaderSpi;
import javax.imageio.stream.ImageInputStream;

/**
 * Wraps the JDK JPEG and PNG readers with readers that count their calls, so a test can prove that
 * only the header was asked for. Registered ahead of the JDK providers; {@link #close()} removes it.
 */
public final class RecordingImageReaders implements AutoCloseable {

	private final AtomicInteger sizeCalls = new AtomicInteger();
	private final AtomicInteger decodeCalls = new AtomicInteger();
	private final List<ImageReaderSpi> registered = new ArrayList<>();

	public static RecordingImageReaders install() {
		RecordingImageReaders recording = new RecordingImageReaders();
		IIORegistry registry = IIORegistry.getDefaultInstance();
		for (String format : new String[] { "jpeg", "png" }) {
			Iterator<ImageReader> readers = ImageIO.getImageReadersByFormatName(format);
			while (readers.hasNext()) {
				ImageReaderSpi real = readers.next().getOriginatingProvider();
				if (real == null || real instanceof RecordingSpi) {
					continue;
				}
				RecordingSpi spy = recording.new RecordingSpi(real);
				registry.registerServiceProvider(spy);
				registry.setOrdering(ImageReaderSpi.class, spy, real);
				recording.registered.add(spy);
			}
		}
		return recording;
	}

	/** Calls of getWidth or getHeight: proof that the spy was in the path of the upload. */
	public int sizeCalls() {
		return sizeCalls.get();
	}

	/** Calls that decode pixels, tiles or the whole image. */
	public int decodeCalls() {
		return decodeCalls.get();
	}

	@Override
	public void close() {
		IIORegistry registry = IIORegistry.getDefaultInstance();
		registered.forEach(spi -> registry.deregisterServiceProvider(spi, ImageReaderSpi.class));
		registered.clear();
	}

	private final class RecordingSpi extends ImageReaderSpi {

		private final ImageReaderSpi real;

		RecordingSpi(ImageReaderSpi real) {
			this.real = real;
			this.vendorName = real.getVendorName();
			this.version = real.getVersion();
			this.names = real.getFormatNames();
			this.suffixes = real.getFileSuffixes();
			this.MIMETypes = real.getMIMETypes();
			this.pluginClassName = real.getPluginClassName();
			this.inputTypes = real.getInputTypes();
		}

		@Override
		public boolean canDecodeInput(Object source) throws IOException {
			return real.canDecodeInput(source);
		}

		@Override
		public ImageReader createReaderInstance(Object extension) throws IOException {
			return new RecordingReader(this, real.createReaderInstance(extension));
		}

		@Override
		public String getDescription(Locale locale) {
			return real.getDescription(locale);
		}
	}

	private final class RecordingReader extends ImageReader {

		private final ImageReader delegate;

		RecordingReader(ImageReaderSpi spi, ImageReader delegate) {
			super(spi);
			this.delegate = delegate;
		}

		@Override
		public void setInput(Object input, boolean seekForwardOnly, boolean ignoreMetadata) {
			super.setInput(input, seekForwardOnly, ignoreMetadata);
			delegate.setInput(input, seekForwardOnly, ignoreMetadata);
		}

		@Override
		public int getNumImages(boolean allowSearch) throws IOException {
			return delegate.getNumImages(allowSearch);
		}

		@Override
		public int getWidth(int imageIndex) throws IOException {
			sizeCalls.incrementAndGet();
			return delegate.getWidth(imageIndex);
		}

		@Override
		public int getHeight(int imageIndex) throws IOException {
			sizeCalls.incrementAndGet();
			return delegate.getHeight(imageIndex);
		}

		@Override
		public Iterator<ImageTypeSpecifier> getImageTypes(int imageIndex) throws IOException {
			return delegate.getImageTypes(imageIndex);
		}

		@Override
		public IIOMetadata getStreamMetadata() throws IOException {
			return delegate.getStreamMetadata();
		}

		@Override
		public IIOMetadata getImageMetadata(int imageIndex) throws IOException {
			return delegate.getImageMetadata(imageIndex);
		}

		@Override
		public BufferedImage read(int imageIndex, ImageReadParam param) throws IOException {
			decodeCalls.incrementAndGet();
			return delegate.read(imageIndex, param);
		}

		@Override
		public void dispose() {
			delegate.dispose();
		}
	}
}
