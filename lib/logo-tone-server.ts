import { inflateSync } from "node:zlib";
import { toneFromPixels, type LogoTone } from "@/lib/logo";

/**
 * The tone of a PNG logo, read without an image library. Handles 8 bit, non interlaced RGBA, RGB, grey and grey with alpha,
 * which covers the provider's logos. Anything else (palette images, interlacing) returns "light", the old behaviour.
 */
export function pngTone(bytes: Buffer): LogoTone {
  try {
    if (bytes.readUInt32BE(0) !== 0x89504e47) return "light";
    let offset = 8;
    let width = 0;
    let height = 0;
    let channels = 0;
    const data: Buffer[] = [];
    while (offset < bytes.length) {
      const length = bytes.readUInt32BE(offset);
      const type = bytes.toString("ascii", offset + 4, offset + 8);
      const body = bytes.subarray(offset + 8, offset + 8 + length);
      if (type === "IHDR") {
        width = body.readUInt32BE(0);
        height = body.readUInt32BE(4);
        const depth = body[8];
        const colorType = body[9];
        const interlace = body[12];
        channels = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as Record<number, number>)[colorType] ?? 0;
        if (depth !== 8 || interlace !== 0 || channels === 0) return "light";
      } else if (type === "IDAT") {
        data.push(body);
      } else if (type === "IEND") {
        break;
      }
      offset += 12 + length;
    }
    if (!width || !height || width * height > 4_000_000) return "light";
    const raw = inflateSync(Buffer.concat(data));
    const stride = width * channels;
    const rows = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y += 1) {
      const filter = raw[y * (stride + 1)];
      const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
      const out = rows.subarray(y * stride, (y + 1) * stride);
      const prev = y > 0 ? rows.subarray((y - 1) * stride, y * stride) : null;
      for (let x = 0; x < stride; x += 1) {
        const a = x >= channels ? out[x - channels] : 0;
        const b = prev ? prev[x] : 0;
        const c = prev && x >= channels ? prev[x - channels] : 0;
        let value = line[x];
        if (filter === 1) value += a;
        else if (filter === 2) value += b;
        else if (filter === 3) value += (a + b) >> 1;
        else if (filter === 4) {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        }
        out[x] = value & 255;
      }
    }
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0, j = 0; i < width * height; i += 1, j += channels) {
      const grey = channels <= 2;
      rgba[i * 4] = rows[j];
      rgba[i * 4 + 1] = grey ? rows[j] : rows[j + 1];
      rgba[i * 4 + 2] = grey ? rows[j] : rows[j + 2];
      rgba[i * 4 + 3] = channels === 4 ? rows[j + 3] : channels === 2 ? rows[j + 1] : 255;
    }
    return toneFromPixels(rgba);
  } catch {
    return "light";
  }
}
