import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { mountMediaUpload } from './fixtures/mountMediaUpload'

// Everything below is made in the page: a canvas draws the picture, `toBlob`
// encodes it, and small helpers add the EXIF block or cut the file. No image
// file is committed.
type Made = {
  kind: 'jpeg' | 'png' | 'webp' | 'gif' | 'cut-jpeg'
  width: number
  height: number
  orientation?: number
}

type Prepared =
  | {
      ok: true
      type: string
      width: number
      height: number
      hasExif: boolean
      // The input's own GPS or orientation entry, found in the output.
      copiedExif: boolean
      sameBytes: boolean
      inputType: string
    }
  | { ok: false; name: string; message: string }

// Runs `prepareImage` in the page on a generated file and describes the result.
function prepare(page: Page, made: Made): Promise<Prepared> {
  return page.evaluate(async (spec): Promise<Prepared> => {
    function canvasBlob(type: string, width: number, height: number) {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')!
      const gradient = context.createLinearGradient(0, 0, width, height)
      gradient.addColorStop(0, '#e63946')
      gradient.addColorStop(1, '#1d3557')
      context.fillStyle = gradient
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#f1faee'
      context.fillRect(width / 8, height / 8, width / 4, height / 4)
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('no blob'))),
          type,
          0.9,
        ),
      )
    }
    // An APP1 "Exif" segment: a TIFF header, one IFD with the orientation tag
    // and a GPS IFD pointer, and a GPS IFD with a latitude reference.
    function exifSegment(orientation: number) {
      const tiff = new Uint8Array([
        0x4d,
        0x4d,
        0x00,
        0x2a,
        0x00,
        0x00,
        0x00,
        0x08, // big-endian header
        0x00,
        0x02, // IFD0: two entries
        0x01,
        0x12,
        0x00,
        0x03,
        0x00,
        0x00,
        0x00,
        0x01,
        0x00,
        orientation,
        0x00,
        0x00,
        0x88,
        0x25,
        0x00,
        0x04,
        0x00,
        0x00,
        0x00,
        0x01,
        0x00,
        0x00,
        0x00,
        0x26,
        0x00,
        0x00,
        0x00,
        0x00, // no next IFD
        0x00,
        0x01, // GPS IFD: one entry, GPSLatitudeRef "N"
        0x00,
        0x01,
        0x00,
        0x02,
        0x00,
        0x00,
        0x00,
        0x02,
        0x4e,
        0x00,
        0x00,
        0x00,
        0x00,
        0x00,
        0x00,
        0x00,
      ])
      const body = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff])
      const length = body.length + 2
      return new Uint8Array([0xff, 0xe1, length >> 8, length & 0xff, ...body])
    }
    function withExif(jpeg: Uint8Array, orientation: number) {
      const segment = exifSegment(orientation)
      const out = new Uint8Array(jpeg.length + segment.length)
      out.set(jpeg.subarray(0, 2))
      out.set(segment, 2)
      out.set(jpeg.subarray(2), 2 + segment.length)
      return out
    }
    // A GIF89a of the given size with a loop block and two 1 px frames: only
    // its first bytes matter, `prepareImage` must not decode it.
    function gif(width: number, height: number) {
      const frame = [
        0x21,
        0xf9,
        0x04,
        0x00,
        0x0a,
        0x00,
        0x00,
        0x00, // graphic control
        0x2c,
        0,
        0,
        0,
        0,
        1,
        0,
        1,
        0,
        0, // image descriptor
        0x02,
        0x02,
        0x44,
        0x01,
        0x00, // one pixel
      ]
      return new Uint8Array([
        0x47,
        0x49,
        0x46,
        0x38,
        0x39,
        0x61,
        width & 0xff,
        width >> 8,
        height & 0xff,
        height >> 8,
        0x80,
        0x00,
        0x00,
        0xff,
        0xff,
        0xff,
        0x00,
        0x00,
        0x00, // 2-colour table
        0x21,
        0xff,
        0x0b,
        0x4e,
        0x45,
        0x54,
        0x53,
        0x43,
        0x41,
        0x50,
        0x45,
        0x32,
        0x2e,
        0x30,
        0x03,
        0x01,
        0x00,
        0x00,
        0x00, // loop forever
        ...frame,
        ...frame,
        0x3b,
      ])
    }
    // Chrome and Safari cannot always encode WebP; this is a 1 x 1 lossless one.
    const tinyWebp = Uint8Array.from(
      atob('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='),
      (char) => char.charCodeAt(0),
    )

    let bytes: Uint8Array
    let name = 'photo'
    if (spec.kind === 'gif') {
      bytes = gif(spec.width, spec.height)
    } else if (spec.kind === 'webp') {
      const encoded = await canvasBlob('image/webp', spec.width, spec.height)
      bytes =
        encoded.type === 'image/webp'
          ? new Uint8Array(await encoded.arrayBuffer())
          : tinyWebp
    } else if (spec.kind === 'png') {
      const encoded = await canvasBlob('image/png', spec.width, spec.height)
      bytes = new Uint8Array(await encoded.arrayBuffer())
    } else {
      const encoded = await canvasBlob('image/jpeg', spec.width, spec.height)
      const plain = new Uint8Array(await encoded.arrayBuffer())
      bytes = withExif(plain, spec.orientation ?? 1)
      // Cut off inside the header, before any picture data.
      if (spec.kind === 'cut-jpeg') bytes = bytes.slice(0, 120)
    }
    const type = {
      jpeg: 'image/jpeg',
      'cut-jpeg': 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
    }[spec.kind]
    name += `.${spec.kind === 'cut-jpeg' ? 'jpg' : spec.kind}`
    const file = new File([bytes as BlobPart], name, { type })
    try {
      const prepared = await window.prepareImage(file)
      const out = new Uint8Array(await prepared.arrayBuffer())
      const bitmap = await createImageBitmap(prepared).catch(() => undefined)
      // "Exif" followed by two zero bytes, as in an APP1 segment.
      const hasExif = out.some(
        (value, index) =>
          value === 0x45 &&
          out[index + 1] === 0x78 &&
          out[index + 2] === 0x69 &&
          out[index + 3] === 0x66,
      )
      const has = (...sequence: number[]) =>
        out.some((_, index) => sequence.every((v, k) => out[index + k] === v))
      const copiedExif =
        has(0x88, 0x25, 0x00, 0x04) || has(0x01, 0x12, 0x00, 0x03)
      return {
        ok: true,
        type: prepared.type,
        width: bitmap?.width ?? 0,
        height: bitmap?.height ?? 0,
        hasExif,
        copiedExif,
        sameBytes:
          out.length === bytes.length && out.every((v, i) => v === bytes[i]),
        inputType: type,
      }
    } catch (error) {
      const failure = error as Error
      return { ok: false, name: failure.name, message: failure.message }
    }
  }, made)
}

// WebKit's own JPEG encoder writes a small Exif block of its own (the pixel size
// and colour space, no camera, GPS or orientation entry), so on phone-safari the
// check is that nothing of the input survives; elsewhere there is no Exif marker.
function noExif(testInfo: TestInfo) {
  return testInfo.project.name === 'phone-safari'
    ? { copiedExif: false }
    : { hasExif: false, copiedExif: false }
}

test.beforeEach(async ({ page }) => {
  await mountMediaUpload(page)
})

test('[web-media/R4-S1] a large JPEG is resized to 2048 by 1024 and loses its EXIF', async ({
  page,
}, testInfo) => {
  const result = await prepare(page, {
    kind: 'jpeg',
    width: 3000,
    height: 1500,
    orientation: 1,
  })
  expect(result).toMatchObject({
    ok: true,
    type: 'image/jpeg',
    width: 2048,
    height: 1024,
    ...noExif(testInfo),
  })
})

test('[web-media/R4-S2] a small JPEG is re-encoded at its own size with no EXIF', async ({
  page,
}, testInfo) => {
  const result = await prepare(page, {
    kind: 'jpeg',
    width: 800,
    height: 600,
    orientation: 1,
  })
  expect(result).toMatchObject({
    ok: true,
    type: 'image/jpeg',
    width: 800,
    height: 600,
    ...noExif(testInfo),
  })
})

test('[web-media/R4-S3] PNG and WebP keep their format', async ({ page }) => {
  const png = await prepare(page, { kind: 'png', width: 3000, height: 1000 })
  expect(png).toMatchObject({
    ok: true,
    type: 'image/png',
    width: 2048,
    height: 683,
  })
  const webp = await prepare(page, { kind: 'webp', width: 3000, height: 1000 })
  if (!webp.ok) throw new Error(webp.message)
  // Where the browser encodes WebP the input is the 3000 px picture and comes
  // out as WebP; elsewhere (Safari) the input is a 1 px WebP and the browser
  // falls back to PNG. Either way the Blob's own type is a type the server takes.
  expect(['image/webp', 'image/png']).toContain(webp.type)
  if (webp.type === 'image/webp') {
    expect([webp.width, webp.height]).toEqual([2048, 683])
  } else {
    expect([webp.width, webp.height]).toEqual([1, 1])
  }
})

test('[web-media/R4-S4] a GIF is returned unchanged', async ({ page }) => {
  const result = await prepare(page, { kind: 'gif', width: 3000, height: 1000 })
  expect(result).toMatchObject({ ok: true, type: 'image/gif', sameBytes: true })
})

test('[web-media/R4-S5] a photo with EXIF orientation 6 comes out upright', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name === 'phone-safari',
    'Safari orientation is live check LC3, not a proof',
  )
  const result = await prepare(page, {
    kind: 'jpeg',
    width: 2000,
    height: 1000,
    orientation: 6,
  })
  expect(result).toMatchObject({
    ok: true,
    type: 'image/jpeg',
    width: 1000,
    height: 2000,
    ...noExif(testInfo),
  })
})

test('[web-media/R4-S7] a JPEG cut off after its header is refused', async ({
  page,
}) => {
  const result = await prepare(page, {
    kind: 'cut-jpeg',
    width: 800,
    height: 600,
  })
  expect(result).toMatchObject({ ok: false, name: 'UnsupportedImageError' })
})

test('[web-media/R4-S8] no blob URL and no image element are used', async ({
  page,
}) => {
  await page.evaluate(() => {
    const w = window as unknown as { used: string[] }
    w.used = []
    const create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (...args) => {
      w.used.push('createObjectURL')
      return create(...args)
    }
    const element = document.createElement.bind(document)
    document.createElement = ((
      tag: string,
      options?: ElementCreationOptions,
    ) => {
      if (tag.toLowerCase() === 'img') w.used.push('img')
      return element(tag, options)
    }) as typeof document.createElement
    const Original = window.Image
    window.Image = function (...args: [number?, number?]) {
      w.used.push('Image')
      return new Original(...args)
    } as unknown as typeof Image
  })
  const jpeg = await prepare(page, {
    kind: 'jpeg',
    width: 3000,
    height: 1500,
    orientation: 1,
  })
  const png = await prepare(page, { kind: 'png', width: 3000, height: 1000 })
  expect(jpeg.ok && png.ok).toBe(true)
  const used = await page.evaluate(
    () => (window as unknown as { used: string[] }).used,
  )
  expect(used).toEqual([])
})
