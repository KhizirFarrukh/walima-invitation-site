// Static QR code -> compact inline SVG (no runtime library on the pages).
import QRCode from 'qrcode';

/**
 * @param {string} text
 * Small codes scan best in print, so the smallest version is used (1, then 2, then at most 3 =
 * 29 × 29 modules), with the strongest error correction that fits at that version. Text too long
 * for version 3 falls back to level M at a larger version and is marked data-qr-over (sync warns).
 * @param {object} [opts]
 * @param {number} [opts.maxVersion]
 * @param {number} [opts.quiet] quiet zone in modules
 * @param {string} [opts.color]
 * @param {string} [opts.bg] light background / quiet zone colour
 * @param {string} [opts.label] accessible label
 * @param {string} [opts.id]
 */
export function qrSvg(text, opts = {}) {
  const { maxVersion = MAX_VERSION, quiet = 4, color = '#1F1A12', bg = '#fff', label = 'QR code', id } = opts;
  let qr = bestFit(text, maxVersion);
  const over = !qr;
  if (!qr) qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const total = size + quiet * 2;
  let d = '';
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!data[y * size + x]) { x++; continue; }
      let run = 1;
      while (x + run < size && data[y * size + x + run]) run++;
      d += `M${x + quiet} ${y + quiet}h${run}v1h-${run}z`;
      x += run;
    }
  }
  const idAttr = id ? ` id="${id}"` : '';
  return (
    `<svg${idAttr} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" role="img" aria-label="${escapeAttr(label)}" shape-rendering="crispEdges" data-qr-version="${qr.version}" data-qr-ecc="${eccName(qr.errorCorrectionLevel)}"${over ? ' data-qr-over="true"' : ''}>` +
    `<rect width="${total}" height="${total}" fill="${bg}"/>` +
    `<path fill="${color}" d="${d}"/></svg>`
  );
}

export const MAX_VERSION = 3;

/** The smallest QR (version ≤ maxVersion) for text, with the strongest error correction at that version; or null. */
export function bestFit(text, maxVersion = MAX_VERSION) {
  let best = null;
  for (const level of ['H', 'Q', 'M', 'L']) {
    const qr = QRCode.create(text, { errorCorrectionLevel: level });
    if (qr.version <= maxVersion && (!best || qr.version < best.version)) best = qr;
  }
  return best;
}

function eccName(level) {
  const bit = typeof level === 'object' ? level.bit : level;
  return { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' }[bit] ?? String(bit);
}

function escapeAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}
