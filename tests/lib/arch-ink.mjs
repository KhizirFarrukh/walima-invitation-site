// How close the hero's painted ink (text and buttons) comes to the inner line of the arch (plan 17).
// Two screenshots of the arch with its frame hidden: one with the content, one with the content hidden
// (visibility, so nothing moves). The pixels that differ are the ink. For every pixel row the leftmost and
// rightmost ink are compared with the inner arch line at that height. Negative = on or past the line; ink above
// the point of the arch counts as past it.
import sharp from 'sharp';

const HIDE = '.topbar, .dock, #scroll-cue, .toast, .banner { visibility: hidden !important; }';

export async function archInk(page, { threshold = 40 } = {}) {
  await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* infinite */ } }));
  const geo = await page.evaluate(() => {
    const arch = document.querySelector('.arch');
    const r = arch.getBoundingClientRect();
    const path = arch.querySelectorAll('.arch__frame path')[1];
    const m = path.getScreenCTM(), len = path.getTotalLength(), pts = [];
    for (let i = 0; i <= 1200; i++) { const p = path.getPointAtLength((len * i) / 1200); pts.push([m.a * p.x + m.c * p.y + m.e + scrollX, m.b * p.x + m.d * p.y + m.f + scrollY]); }
    const de = document.documentElement;
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, pts, dpr: devicePixelRatio, pw: de.scrollWidth, ph: de.scrollHeight };
  });
  // the arch and a margin around it, kept inside the page (a clip past the page edge is cut short)
  const pad = 40;
  const x0 = Math.max(0, Math.floor(geo.x - pad)), y0 = Math.max(0, Math.floor(geo.y - pad));
  const clip = { x: x0, y: y0, width: Math.min(geo.pw, Math.ceil(geo.x + geo.w + pad)) - x0, height: Math.min(geo.ph, Math.ceil(geo.y + geo.h + pad)) - y0 };
  const style = await page.addStyleTag({ content: `${HIDE} .arch__frame { visibility: hidden !important; }` });
  const shot = async () => sharp(await page.screenshot({ fullPage: true, clip, animations: 'disabled', caret: 'hide' })).raw().toBuffer({ resolveWithObject: true });
  const withInk = await shot();
  const hideInk = await page.addStyleTag({ content: '.arch > :not(svg), .arch > :not(svg) * { visibility: hidden !important; }' });
  const bare = await shot();
  await style.evaluate((e) => e.remove()); await hideInk.evaluate((e) => e.remove());

  const { width: W, height: H, channels: C } = withInk.info;
  const s = geo.dpr; // device pixels per CSS px
  if (Math.abs(W - clip.width * s) > 1) throw new Error(`screenshot is ${W} px wide, expected ${clip.width * s}`);
  // the inner line, per CSS-px row
  const apex = geo.pts.reduce((a, b) => (b[1] < a[1] ? b : a));
  const side = (left) => geo.pts.filter((p) => (left ? p[0] <= apex[0] : p[0] >= apex[0])).sort((a, b) => a[1] - b[1]);
  const L = side(true), R = side(false);
  const xAt = (pts, y) => {
    if (y < pts[0][1]) return null;
    for (let i = 1; i < pts.length; i++) if (pts[i][1] >= y) { const [a, b] = [pts[i - 1], pts[i]]; return a[0] + ((y - a[1]) / ((b[1] - a[1]) || 1)) * (b[0] - a[0]); }
    return pts[pts.length - 1][0];
  };
  let min = Infinity, worst = null, rowsWithInk = 0;
  for (let py = 0; py < H; py++) {
    let lo = -1, hi = -1;
    for (let px = 0; px < W; px++) {
      const i = (py * W + px) * C;
      const d = Math.max(Math.abs(withInk.data[i] - bare.data[i]), Math.abs(withInk.data[i + 1] - bare.data[i + 1]), Math.abs(withInk.data[i + 2] - bare.data[i + 2]));
      if (d > threshold) { if (lo < 0) lo = px; hi = px; }
    }
    if (lo < 0) continue;
    rowsWithInk++;
    const y = clip.y + py / s, xl = clip.x + lo / s, xr = clip.x + (hi + 1) / s;
    const l = xAt(L, y), r = xAt(R, y);
    const c = l === null ? -99 : Math.min(xl - l, r - xr);
    if (c < min) { min = c; worst = { y: Math.round(y - geo.y), side: l === null ? 'above the point' : (xl - l < r - xr ? 'left' : 'right'), x: Math.round((xl - l < r - xr ? xl : xr) - geo.x) }; }
  }
  if (worst) worst.what = await page.evaluate(({ x, y }) => {
    const arch = document.querySelector('.arch');
    scrollTo(0, arch.getBoundingClientRect().top + scrollY + y - innerHeight / 2);
    const a = arch.getBoundingClientRect();
    const el = document.elementFromPoint(a.left + Math.min(Math.max(x, 1), a.width - 1), a.top + y);
    return el ? (el.closest('.btn, .chip, [data-lang], p, h1, div') || el).textContent.trim().replace(/\s+/g, ' ').slice(0, 30) : '?';
  }, worst).catch(() => '?');
  return { min: Math.round(min * 10) / 10, worst, rowsWithInk, archHeight: Math.round(geo.h), archWidth: Math.round(geo.w) };
}
