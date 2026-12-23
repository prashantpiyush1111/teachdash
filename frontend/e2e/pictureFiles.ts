import { crc32, deflateSync } from 'node:zlib'

// Plain PNG pictures for the picture labels specs: one colour with a lighter middle square, so
// two pictures are told apart on a screenshot.

function chunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, checksum])
}

export function pngFile(
  name: string,
  colour: [number, number, number] = [70, 130, 180],
  width = 320,
  height = 240,
) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8)
  const rows = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const middle =
        Math.abs(x - width / 2) < width / 6 &&
        Math.abs(y - height / 2) < height / 6
      const at = y * (width * 3 + 1) + 1 + x * 3
      rows.set(middle ? [240, 240, 240] : colour, at)
    }
  }
  return {
    name,
    mimeType: 'image/png',
    buffer: Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(rows)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  }
}
