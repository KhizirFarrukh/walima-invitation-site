// Card layout check: no element of the card's content escapes the content box, and siblings don't overlap.
// Used by tests (CD-*) and handy on its own:  node tools/check-card-fit.mjs [url]
export async function cardFit(page) {
  return page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.card').forEach((card, ci) => {
      const box = card.querySelector('.content').getBoundingClientRect();
      const frame = card.querySelector('.frame').getBoundingClientRect();
      const tol = 1;
      const kids = [...card.querySelectorAll('.content > *')];
      for (const k of kids) {
        const r = k.getBoundingClientRect();
        if (r.bottom > frame.bottom - card.offsetWidth * 0.012 + tol || r.top < frame.top - tol) out.push(`card ${ci}: ${k.className} leaves the frame (bottom ${Math.round(r.bottom)} vs ${Math.round(frame.bottom)})`);
        if (r.left < box.left - tol || r.right > box.right + tol) out.push(`card ${ci}: ${k.className} too wide`);
      }
      for (let i = 1; i < kids.length; i++) {
        const a = kids[i - 1].getBoundingClientRect(), b = kids[i].getBoundingClientRect();
        if (b.top < a.bottom - tol) out.push(`card ${ci}: ${kids[i - 1].className} overlaps ${kids[i].className} by ${Math.round(a.bottom - b.top)}px`);
      }
      // text lines inside the lower band must not overflow their columns
      card.querySelectorAll('.hosts li, .times__row, .prog__date, .prog__head, .qr__cap, .salute').forEach((el) => {
        if (el.scrollWidth > el.clientWidth + 2) out.push(`card ${ci}: ${el.className || el.tagName} text overflows (${el.scrollWidth} > ${el.clientWidth})`);
      });
      const qr = card.querySelector('.qr');
      if (qr) {
        const q = qr.getBoundingClientRect();
        const hit = (r) => !(r.right <= q.left || r.left >= q.right || r.bottom <= q.top || r.top >= q.bottom);
        if (q.left < frame.left || q.right > frame.right || q.bottom > frame.bottom) out.push(`card ${ci}: QR leaves the frame`);
        card.querySelectorAll('.content p, .content li, .content h1, .content h2, .notes').forEach((el) => {
          for (const r of el.getClientRects()) if (hit(r)) { out.push(`card ${ci}: QR overlaps "${el.textContent.trim().slice(0, 24)}"`); break; }
        });
      }
      const title = card.querySelector('.title__a').getBoundingClientRect();
      const salute = card.querySelector('.salute').getBoundingClientRect();
      if (title.top < salute.bottom - card.offsetWidth * 0.004) out.push(`card ${ci}: title touches the salutation (${Math.round(salute.bottom - title.top)}px)`);
    });
    return out;
  });
}
