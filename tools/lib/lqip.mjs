// The tiny blurred copy of the card that fills the preview frame on the invitation page until the
// real picture has loaded (plan 16). Made from site/assets/card-preview.webp; written into
// site/index.html between the lqip markers by tools/make-images.mjs.
import sharp from 'sharp';

export async function lqip(previewPath) {
  const buf = await sharp(previewPath).resize(24, 24).webp({ quality: 60 }).toBuffer();
  return `data:image/webp;base64,${buf.toString('base64')}`;
}

const MARK = /\/\* lqip:start \*\/[\s\S]*?\/\* lqip:end \*\//;
export const lqipRule = (uri) => `/* lqip:start */ .mini-card { background-image: url(${uri}); } /* lqip:end */`;
export function writeLqip(html, uri) {
  if (!MARK.test(html)) throw new Error('index.html has no lqip markers');
  return html.replace(MARK, lqipRule(uri));
}
export const readLqip = (html) => (html.match(/\/\* lqip:start \*\/ \.mini-card \{ background-image: url\((data:[^)]+)\); \} \/\* lqip:end \*\//) || [])[1];
