// A small scanner for the site's own HTML (well-formed, end tags written out): finds elements, their attributes
// and where their content starts and ends, so the sync tool can rewrite only what is bound. Built-in only.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
const ATTR = /([^\s=>/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g;

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Attributes of a start tag: name -> { value, start, end } (offsets of the whole name="value" text). */
export function parseAttrs(attrText, base) {
  const out = {};
  let m;
  ATTR.lastIndex = 0;
  while ((m = ATTR.exec(attrText))) {
    const raw = m[2];
    const value = raw == null ? '' : decode(raw.replace(/^["']|["']$/g, ''));
    out[m[1].toLowerCase()] = { value, start: base + m.index, end: base + m.index + m[0].length };
  }
  return out;
}

/**
 * Every element: { name, attrs, start, openEnd, closeStart, end, parent, children }.
 * openEnd = just after the start tag; closeStart = start of the end tag (content is html.slice(openEnd, closeStart)).
 */
export function scan(html) {
  const root = { name: '#root', children: [], start: 0, openEnd: 0, closeStart: html.length, end: html.length };
  const stack = [root];
  TAG.lastIndex = 0;
  let m;
  while ((m = TAG.exec(html))) {
    if (m[0].startsWith('<!--')) continue;
    const [all, close, rawName, attrText, selfClose] = m;
    const name = rawName.toLowerCase();
    if (!close) {
      const top = stack[stack.length - 1];
      const attrStart = m.index + 1 + rawName.length;
      const el = { name, attrs: parseAttrs(attrText, attrStart), start: m.index, openEnd: m.index + all.length, closeStart: null, end: null, parent: top, children: [] };
      top.children.push(el);
      if (VOID.has(name) || selfClose) { el.closeStart = el.openEnd; el.end = el.openEnd; continue; }
      if (RAW.has(name)) {
        const endTag = new RegExp(`</${name}\\s*>`, 'ig');
        endTag.lastIndex = el.openEnd;
        const e = endTag.exec(html);
        if (!e) throw new Error(`<${name}> at offset ${m.index} has no end tag`);
        el.closeStart = e.index; el.end = e.index + e[0].length;
        TAG.lastIndex = el.end;
        continue;
      }
      stack.push(el);
    } else {
      // pop to the matching start tag (tolerates an unclosed element inside)
      let i = stack.length - 1;
      while (i > 0 && stack[i].name !== name) i--;
      if (i === 0) continue; // a stray end tag
      while (stack.length - 1 > i) { const open = stack.pop(); open.closeStart = m.index; open.end = m.index; }
      const el = stack.pop();
      el.closeStart = m.index; el.end = m.index + all.length;
    }
  }
  return root;
}

export function* walk(el) {
  for (const c of el.children) { yield c; yield* walk(c); }
}

/** Apply edits ({ s, e, text }), last first; overlapping edits are an error. */
export function applyEdits(html, edits) {
  const sorted = [...edits].sort((a, b) => b.s - a.s || b.e - a.e);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].e > sorted[i - 1].s) throw new Error(`Overlapping edits at ${sorted[i].s}–${sorted[i].e} and ${sorted[i - 1].s}–${sorted[i - 1].e}`);
  }
  let out = html;
  for (const ed of sorted) out = out.slice(0, ed.s) + ed.text + out.slice(ed.e);
  return out;
}
