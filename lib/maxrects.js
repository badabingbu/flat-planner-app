// Sheet cutting optimiser: 2-D Maximal Rectangles, Best Short Side Fit.
// Ported to plain JavaScript from WoodworkingShop (github.com/RajwanYair/WoodworkingShop,
// src/engine/optimizer/cut-optimizer.ts), MIT License, Copyright (c) 2026 Ryair.
// Algorithm: Jukka Jylänki, "A Thousand Ways to Pack the Bin" (2010), section 4.3.
// Units are millimetres. y runs along the sheet length (grain), x across.

const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const contains = (o, i) => i.x >= o.x && i.y >= o.y && i.x + i.w <= o.x + o.w && i.y + i.h <= o.y + o.h;

function splitFreeRects(free, used) {
  for (let i = free.length - 1; i >= 0; i--) {
    const f = free[i];
    if (!overlaps(f, used)) continue;
    free.splice(i, 1);
    if (used.x > f.x && used.x < f.x + f.w) free.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h });
    if (used.x + used.w > f.x && used.x + used.w < f.x + f.w) free.push({ x: used.x + used.w, y: f.y, w: f.x + f.w - (used.x + used.w), h: f.h });
    if (used.y > f.y && used.y < f.y + f.h) free.push({ x: f.x, y: f.y, w: f.w, h: used.y - f.y });
    if (used.y + used.h > f.y && used.y + used.h < f.y + f.h) free.push({ x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - (used.y + used.h) });
  }
}
function pruneContained(free) {
  for (let i = free.length - 1; i >= 0; i--)
    for (let j = 0; j < free.length; j++) if (i !== j && contains(free[j], free[i])) { free.splice(i, 1); break; }
}
function kerfClear(x, y, w, h, placed, kerf) {
  return placed.every(e => Math.max(x - (e.x + e.w), e.x - (x + w)) >= kerf || Math.max(y - (e.y + e.h), e.y - (y + h)) >= kerf);
}
function bestPlacement(free, r, kerf, rot, placed) {
  let best = null;
  for (let i = 0; i < free.length; i++) {
    const f = free[i];
    const opts = rot ? [{ w: r.w, h: r.h, rotated: false }, { w: r.h, h: r.w, rotated: true }] : [{ w: r.w, h: r.h, rotated: false }];
    for (const o of opts) {
      if (o.w > f.w || o.h > f.h || !kerfClear(f.x, f.y, o.w, o.h, placed, kerf)) continue;
      const lx = f.w - o.w, ly = f.h - o.h, score = Math.min(lx, ly) * 1e6 + Math.max(lx, ly);
      if (!best || score < best.score) best = { x: f.x, y: f.y, w: o.w, h: o.h, rotated: o.rotated, score };
    }
  }
  return best;
}

/**
 * pieces: [{label, w, h, n, grain}]  (w across, h along grain; grain=true forbids turning)
 * sheet: {w, h} e.g. {w: 2070, h: 2800}
 * returns {sheets: [{w, h, parts: [{label,x,y,w,h,rotated}], yield}], skipped: [labels], yield}
 */
export function packSheets(pieces, sheet, kerf = 4) {
  const rects = [];
  for (const p of pieces) for (let i = 0; i < (p.n || 1); i++) rects.push({ label: p.label, w: p.w, h: p.h, grain: !!p.grain });
  rects.sort((a, b) => (Math.max(b.w, b.h) - Math.max(a.w, a.h)) || (b.w * b.h - a.w * a.h));
  const sheets = [], skipped = [];
  for (const r of rects) {
    let best = null, bi = -1;
    for (let si = 0; si < sheets.length && !best; si++) { const c = bestPlacement(sheets[si].free, r, kerf, !r.grain, sheets[si].placed); if (c) { best = c; bi = si; } }
    if (!best) {
      const s = { placed: [], free: [{ x: 0, y: 0, w: sheet.w, h: sheet.h }] };
      const c = bestPlacement(s.free, r, kerf, !r.grain, s.placed);
      if (!c) { skipped.push(r.label); continue; }
      sheets.push(s); best = c; bi = sheets.length - 1;
    }
    const s = sheets[bi];
    s.placed.push({ label: r.label, x: best.x, y: best.y, w: best.w, h: best.h, rotated: best.rotated });
    splitFreeRects(s.free, { x: best.x, y: best.y, w: best.w + kerf, h: best.h + kerf });
    pruneContained(s.free);
  }
  const area = sheet.w * sheet.h;
  const out = sheets.map(s => ({ w: sheet.w, h: sheet.h, parts: s.placed, yield: Math.round(s.placed.reduce((a, p) => a + p.w * p.h, 0) / area * 100) }));
  const used = out.reduce((a, s) => a + s.parts.reduce((b, p) => b + p.w * p.h, 0), 0);
  return { sheets: out, skipped, yield: out.length ? Math.round(used / (out.length * area) * 100) : 0 };
}

/** A small SVG drawing of one sheet with numbered parts. */
export function sheetSVG(s, idx = 0) {
  const W = 260, sc = W / s.w, H = Math.round(s.h * sc), pal = ['#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#8e7dbe', '#f78c6b', '#83c5be'];
  const names = [...new Set(s.parts.map(p => p.label))];
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="sheet-svg" role="img" aria-label="Sheet ${idx + 1}">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#e9e4da" stroke="#8a8170"/>
    ${s.parts.map(p => { const c = pal[names.indexOf(p.label) % pal.length], x = p.x * sc, y = p.y * sc, w = p.w * sc, h = p.h * sc;
      return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" fill-opacity=".85" stroke="#333" stroke-width=".6"/>${w > 26 && h > 12 ? `<text x="${x + w / 2}" y="${y + h / 2}" font-size="8" text-anchor="middle" dominant-baseline="middle" fill="#111">${Math.round(p.w)}×${Math.round(p.h)}</text>` : ''}<title>${p.label} ${Math.round(p.w)} × ${Math.round(p.h)} mm${p.rotated ? ' (turned)' : ''}</title></g>`; }).join('')}
  </svg>`;
}
