/** Minimal PNG writer, plus a reader for exactly the files it writes. */
import { deflateSync, inflateSync } from 'node:zlib';

export interface PngImage {
  width: number;
  height: number;
  bitDepth: 4 | 8 | 16;
  /** 0 gray, 2 RGB, 3 palette index, 6 RGBA */
  colorType: 0 | 2 | 3 | 6;
  /** Samples in row order. */
  data: ArrayLike<number>;
  /** RGB triples; required for colorType 3. */
  palette?: readonly (readonly number[])[];
  /** Makes palette entry 0 transparent. */
  transparentIndex0?: boolean;
}

const CHANNELS = { 0: 1, 2: 3, 3: 1, 6: 4 } as const;
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8);
  return out;
}

export function encodePng(image: PngImage): Buffer {
  const { width, height, bitDepth, colorType, data } = image;
  const perRow = width * CHANNELS[colorType];
  if (data.length !== perRow * height) throw new Error(`PNG data has ${data.length} samples, expected ${perRow * height}`);
  const stride = Math.ceil((perRow * bitDepth) / 8) + 1; // +1 for the filter byte, always 0
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const start = y * stride + 1;
    for (let x = 0; x < perRow; x++) {
      const v = data[y * perRow + x];
      if (bitDepth === 8) raw[start + x] = v;
      else if (bitDepth === 16) raw.writeUInt16BE(v, start + x * 2);
      else raw[start + (x >> 1)] |= x & 1 ? v : v << 4;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = bitDepth;
  header[9] = colorType;
  const chunks = [SIGNATURE, chunk('IHDR', header)];
  if (image.palette) chunks.push(chunk('PLTE', Buffer.from(image.palette.flat())));
  if (image.transparentIndex0) chunks.push(chunk('tRNS', Buffer.from([0])));
  chunks.push(chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(chunks);
}

export function decodePng(file: Buffer): PngImage & { data: Uint16Array } {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error('Not a PNG file');
  let width = 0, height = 0, bitDepth = 8 as PngImage['bitDepth'], colorType = 6 as PngImage['colorType'];
  const idat: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      bitDepth = body[8] as PngImage['bitDepth'];
      colorType = body[9] as PngImage['colorType'];
    } else if (type === 'IDAT') {
      idat.push(body);
    }
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const perRow = width * CHANNELS[colorType];
  const stride = Math.ceil((perRow * bitDepth) / 8) + 1;
  const data = new Uint16Array(perRow * height);
  for (let y = 0; y < height; y++) {
    const start = y * stride + 1;
    if (raw[start - 1] !== 0) throw new Error('PNG filters are not supported');
    for (let x = 0; x < perRow; x++) {
      data[y * perRow + x] = bitDepth === 8 ? raw[start + x]
        : bitDepth === 16 ? raw.readUInt16BE(start + x * 2)
        : (raw[start + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
    }
  }
  return { width, height, bitDepth, colorType, data };
}
