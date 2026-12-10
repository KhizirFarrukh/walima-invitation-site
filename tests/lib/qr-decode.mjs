// Two independent QR decoders (jsQR and ZXing), so a code that only one library
// can read is caught before it is printed.
import sharp from 'sharp';
import jsQR from 'jsqr';
import { readBarcodes } from 'zxing-wasm/reader';

/** Raw RGBA pixels of any image sharp can read (PNG, JPEG, …). */
export async function rgba(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), width: info.width, height: info.height };
}

export async function decodeJsQR(input) {
  const img = await rgba(input);
  return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
}

export async function decodeZXing(input) {
  const png = await sharp(input).png().toBuffer();
  const found = await readBarcodes(new Uint8Array(png), { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 4 });
  return found.filter((r) => r.isValid).map((r) => r.text);
}

/** Both decoders' readings of one image. */
export async function decodeBoth(input) {
  const [js, zx] = await Promise.all([decodeJsQR(input), decodeZXing(input)]);
  return { jsqr: js, zxing: zx };
}
