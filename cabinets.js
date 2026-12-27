// Built-in cabinets and wardrobes made of boards: base units, wall units, tall units, wardrobes and shelves.
// Doors, drawers and shelves are set on the item card; the cut list (boards, sizes, edge banding) goes to the carpenter.
export function initCabinets(FP, X) {
  const { THREE, state, esc } = FP;
  const KINDS = {
    base: { n: 'Base unit', w: 0.6, d: 0.58, h: 0.88, y: 0, plinth: 0.1, doors: 1, drawers: 0, shelves: 1 },
    drawers: { n: 'Drawer unit', w: 0.6, d: 0.58, h: 0.88, y: 0, plinth: 0.1, doors: 0, drawers: 3, shelves: 0 },
    wall: { n: 'Wall unit', w: 0.6, d: 0.35, h: 0.72, y: 1.45, plinth: 0, doors: 1, drawers: 0, shelves: 1 },
    tall: { n: 'Tall unit', w: 0.6, d: 0.58, h: 2.1, y: 0, plinth: 0.1, doors: 2, drawers: 0, shelves: 4 },
    wardrobe: { n: 'Wardrobe', w: 1.0, d: 0.6, h: 2.36, y: 0, plinth: 0.08, doors: 2, drawers: 0, shelves: 2, rail: true },
    shelf: { n: 'Open shelf', w: 0.8, d: 0.3, h: 1.8, y: 0, plinth: 0, doors: 0, drawers: 0, shelves: 4 },
  };
  FP.FURN.cab = { name: 'Cabinet', w: 0.6, d: 0.58, h: 0.88 };
  FP.FURN_ICON.cab = '🧰';
  const cabOf = f => (f.cab = f.cab || (() => { const k = KINDS.base; return { kind: 'base', plinth: k.plinth, doors: k.doors, drawers: k.drawers, shelves: k.shelves, t: 0.018, color: '#f2f1ec', front: '#f2f1ec', handle: 'bar' }; })());

  const mats = new Map(); const mat = (c, r = 0.5) => { const k = c + r; if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r })); return mats.get(k); };
  const prev = X.furnBody;
  X.furnBody = (f, g, w, d, h) => {
    if (f.type !== 'cab') return prev(f, g, w, d, h);
    const c = cabOf(f), t = c.t || 0.018, P = Math.min(c.plinth || 0, h * 0.3), body = mat(c.color || '#f2f1ec', .55), front = mat(c.front || c.color || '#f2f1ec', .4), gap = 0.003;
    const B = (bw, bh, bd, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(Math.max(bw, .001), Math.max(bh, .001), Math.max(bd, .001)), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const H = h - P, z0 = -d / 2, fd = 0.018; // carcass depth excludes the doors
    const cd = d - (c.doors || c.drawers ? fd : 0);
    if (P > 0) B(w - 0.04, P, cd - 0.05, mat('#2b2b2b', .8), 0, P / 2, z0 + cd / 2 - 0.02);
    B(t, H, cd, body, -w / 2 + t / 2, P + H / 2, z0 + cd / 2); B(t, H, cd, body, w / 2 - t / 2, P + H / 2, z0 + cd / 2);
    B(w - 2 * t, t, cd, body, 0, P + t / 2, z0 + cd / 2); B(w - 2 * t, t, cd, body, 0, P + H - t / 2, z0 + cd / 2);
    B(w - 2 * t, H - 2 * t, 0.004, mat('#d8d4cc', .8), 0, P + H / 2, z0 + 0.002);
    const ns = Math.max(0, c.shelves | 0); for (let i = 1; i <= ns; i++) B(w - 2 * t - 0.002, t, cd - 0.03, body, 0, P + t + (H - 2 * t) * i / (ns + 1), z0 + cd / 2 + 0.01);
    if (c.rail || (KINDS[c.kind] || {}).rail) { const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, w - 2 * t, 10).rotateZ(Math.PI / 2), FP.MT.chrome); rl.position.set(0, P + H - 0.12, z0 + cd / 2); g.add(rl); }
    const nd = Math.max(0, c.drawers | 0), ndoor = Math.max(0, c.doors | 0), fz = z0 + cd + fd / 2;
    const handle = (x, y, vert) => { if (c.handle === 'none') return; const hw = vert ? 0.012 : Math.min(0.16, w * 0.5), hh = vert ? 0.16 : 0.012; const o = B(hw, hh, 0.02, FP.MT.chrome, x, y, fz + fd / 2 + 0.012); return o; };
    let yTop = P + H;
    if (nd) { // drawers fill the lower part when there are doors, or all of it
      const zone = ndoor ? Math.min(H * 0.45, nd * 0.18) : H, dh = zone / nd;
      for (let i = 0; i < nd; i++) { const y = P + dh * i + dh / 2; B(w - gap * 2, dh - gap * 2, fd, front, 0, y, fz); handle(0, y + dh / 2 - 0.05, false); }
      yTop = P + H; const yDoor0 = P + zone;
      if (ndoor) { const dw = w / ndoor, dh2 = P + H - yDoor0; for (let i = 0; i < ndoor; i++) { const x = -w / 2 + dw * (i + .5); B(dw - gap * 2, dh2 - gap * 2, fd, front, x, yDoor0 + dh2 / 2, fz); handle(x + (i % 2 ? -1 : 1) * (dw / 2 - 0.04), yDoor0 + 0.12, true); } }
    } else if (ndoor) { const dw = w / ndoor; for (let i = 0; i < ndoor; i++) { const x = -w / 2 + dw * (i + .5); B(dw - gap * 2, H - gap * 2, fd, front, x, P + H / 2, fz); handle(x + (ndoor > 1 ? (i % 2 ? -1 : 1) : 1) * (dw / 2 - 0.04), (f.y || 0) > 1 ? P + 0.1 : P + H - 0.12, true); } }
    if (c.kind === 'base' || c.kind === 'drawers') B(w + 0.004, 0.038, d + 0.01, mat(c.top || '#5b5149', .35), 0, h + 0.019, 0); // worktop
  };

  /* ---------- cut list ---------- */
  X.cutList = f => {
    const c = cabOf(f), dm = FP.dimsOf(f), t = c.t || 0.018, w = dm.w, d = dm.d, h = dm.h, P = c.plinth || 0, H = h - P, gap = 0.003, fd = 0.018;
    const cd = d - (c.doors || c.drawers ? fd : 0), mm = v => Math.round(v * 1000);
    const rows = [];
    const add = (part, n, a, b, mat2, edges) => { if (n > 0 && a > 0.01 && b > 0.01) rows.push({ part, n, a: mm(a), b: mm(b), mat: mat2, edges }); };
    add('Side', 2, H, cd, `board ${mm(t)} mm`, 'front edge'); add('Top and bottom', 2, w - 2 * t, cd, `board ${mm(t)} mm`, 'front edge');
    add('Back panel', 1, H - 0.004, w - 0.004, 'HDF 3 mm', '—'); add('Shelf', c.shelves | 0, w - 2 * t - 0.002, cd - 0.03, `board ${mm(t)} mm`, 'front edge');
    const nd = c.drawers | 0, ndoor = c.doors | 0;
    if (nd) { const zone = ndoor ? Math.min(H * 0.45, nd * 0.18) : H, dh = zone / nd; add('Drawer front', nd, dh - gap * 2, w - gap * 2, `front ${mm(fd)} mm`, 'all 4'); add('Drawer box (sides)', nd * 2, Math.max(0.08, dh - 0.06), cd - 0.05, 'board 16 mm', 'top');
      if (ndoor) add('Door', ndoor, H - zone - gap * 2, w / ndoor - gap * 2, `front ${mm(fd)} mm`, 'all 4'); }
    else if (ndoor) add('Door', ndoor, H - gap * 2, w / ndoor - gap * 2, `front ${mm(fd)} mm`, 'all 4');
    if (P > 0) add('Plinth', 1, P, w - 0.04, 'board 16 mm', 'front');
    const area = rows.reduce((a, r) => a + r.n * r.a * r.b / 1e6, 0);
    const edge = rows.reduce((a, r) => a + r.n * (r.edges === 'all 4' ? 2 * (r.a + r.b) : r.edges === '—' ? 0 : r.b) / 1000, 0);
    return { rows, area, edge, hinges: ndoor * (H > 1.5 ? 3 : 2), slides: nd };
  };
  const cutOv = X.overlay('cutlist', '📋 Cut list', 'gx-small');
  X.showCutList = f => {
    const cl = X.cutList(f), dm = FP.dimsOf(f);
    cutOv.querySelector('.gx-body').innerHTML = `<p><b>${esc(X.nameOf(f))}</b> · ${Math.round(dm.w * 1000)} × ${Math.round(dm.d * 1000)} × ${Math.round(dm.h * 1000)} mm (W × D × H)</p>
      <table class="sh-specs"><tr><th>Part</th><th>Pcs</th><th>Size (mm)</th><th>Material</th><th>Edge</th></tr>${cl.rows.map(r => `<tr><td>${r.part}</td><td>${r.n}</td><td>${r.a} × ${r.b}</td><td>${r.mat}</td><td>${r.edges}</td></tr>`).join('')}</table>
      <p>Boards about <b>${cl.area.toFixed(2)} m²</b> · edge banding about <b>${cl.edge.toFixed(1)} m</b> · ${cl.hinges} hinges · ${cl.slides} pairs of drawer runners.</p>
      <p class="hub-note">A starting point for the carpenter: sizes assume ${Math.round((cabOf(f).t || .018) * 1000)} mm boards, 3 mm gaps between fronts and an HDF back. The carpenter checks them before cutting.</p>
      <div class="cut-sheets"><h4>How it fits on boards</h4><p class="hub-note">Working it out…</p></div>`;
    X.open(cutOv);
    import('./lib/maxrects.js').then(({ packSheets, sheetSVG }) => {
      const byMat = {};
      cl.rows.forEach(r => (byMat[r.mat] = byMat[r.mat] || []).push({ label: r.part, w: r.b, h: r.a, n: r.n }));
      const html = Object.entries(byMat).map(([m, pcs]) => {
        const sheet = /HDF/.test(m) ? { w: 1220, h: 2440 } : { w: 2070, h: 2800 }, res = packSheets(pcs, sheet, 4);
        return `<div class="cut-mat"><b>${esc(m)}</b> · ${res.sheets.length} board${res.sheets.length === 1 ? '' : 's'} of ${sheet.h} × ${sheet.w} mm · ${res.yield}% used${res.skipped.length ? ` · too big for one board: ${esc(res.skipped.join(', '))}` : ''}<div class="cut-row">${res.sheets.map(sheetSVG).join('')}</div></div>`;
      }).join('');
      const box = cutOv.querySelector('.cut-sheets'); if (box) box.innerHTML = `<h4>How it fits on boards</h4>${html}<p class="hub-note">Layout worked out with the MaxRects method (4 mm saw cut). Hover a piece to see its size.</p>`;
    }).catch(() => {});
  };

  /* ---------- the cabinet part of the item card ---------- */
  const prevSel = X.onFurnSel;
  X.onFurnSel = f => {
    prevSel(f);
    const card = document.getElementById('insp'); if (!f || f.type !== 'cab' || !card) return;
    if (card.querySelector('.ic-cab')) return;
    const c = cabOf(f);
    card.insertAdjacentHTML('beforeend', `<div class="ic-cab"><h4>🧰 Cabinet</h4><div class="ic-grid">
      <label>Type<select data-c="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${c.kind === k ? ' selected' : ''}>${v.n}</option>`).join('')}</select></label>
      <label>Doors<input type="number" min="0" max="6" data-c="doors" value="${c.doors | 0}"></label>
      <label>Drawers<input type="number" min="0" max="8" data-c="drawers" value="${c.drawers | 0}"></label>
      <label>Shelves<input type="number" min="0" max="10" data-c="shelves" value="${c.shelves | 0}"></label>
      <label>Plinth (cm)<input type="number" min="0" max="20" data-c="plinth" value="${Math.round((c.plinth || 0) * 100)}"></label>
      <label>Board (mm)<input type="number" min="12" max="30" data-c="t" value="${Math.round((c.t || .018) * 1000)}"></label>
      <label>Body<input type="color" data-c="color" value="${c.color || '#f2f1ec'}"></label><label>Fronts<input type="color" data-c="front" value="${c.front || c.color || '#f2f1ec'}"></label>
      <label class="wide">Handles<select data-c="handle"><option value="bar"${c.handle !== 'none' ? ' selected' : ''}>Bar handles</option><option value="none"${c.handle === 'none' ? ' selected' : ''}>Push to open (no handles)</option></select></label></div>
      <div class="ic-actions"><button data-cab="cut">📋 Cut list</button><button data-cab="row">➕ Add next to it</button><button data-cab="wall">⬆ Wall unit above</button></div></div>`);
  };
  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.c; if (!k || !e.target.closest('#insp')) return;
    const f = state.furn.find(q => q.id === FP.furnSel); if (!f || f.type !== 'cab') return; const c = cabOf(f), v = e.target.value;
    if (k === 'kind') { const K = KINDS[v]; Object.assign(c, { kind: v, doors: K.doors, drawers: K.drawers, shelves: K.shelves, plinth: K.plinth, rail: !!K.rail }); f.w = K.w; f.d = K.d; f.h = K.h; f.y = K.y; f.name = K.n; }
    else if (k === 'color' || k === 'front' || k === 'handle') c[k] = v;
    else if (k === 'plinth') c.plinth = Math.max(0, +v / 100); else if (k === 't') c.t = Math.max(0.012, +v / 1000); else c[k] = Math.max(0, Math.round(+v || 0));
    FP.buildFurniture(); FP.save(); const card = document.getElementById('insp'); const sec = card && card.querySelector('.ic-cab'); if (sec && k === 'kind') { sec.remove(); FP.selectFurn(null); FP.selectFurn(f.id); } else FP.selectFurn(f.id);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-cab]'); if (!b) return;
    const f = state.furn.find(q => q.id === FP.furnSel); if (!f) return;
    if (b.dataset.cab === 'cut') X.showCutList(f);
    if (b.dataset.cab === 'row' || b.dataset.cab === 'wall') {
      const n = JSON.parse(JSON.stringify(f)); n.id = 'f' + X.uid(); const a = (f.rot || 0) * Math.PI / 2, dm = FP.dimsOf(f);
      if (b.dataset.cab === 'row') { n.x = f.x + Math.cos(a) * dm.w; n.z = f.z - Math.sin(a) * dm.w; }
      else { const K = KINDS.wall; Object.assign(n.cab, { kind: 'wall', doors: K.doors, drawers: 0, shelves: K.shelves, plinth: 0 }); n.h = K.h; n.d = K.d; n.y = K.y; n.name = K.n; const back = -(dm.d - K.d) / 2; n.x = f.x - Math.sin(a) * back; n.z = f.z - Math.cos(a) * back; }
      state.furn.push(n); FP.buildFurniture(); FP.selectFurn(n.id); FP.save();
    }
  });
  // new cabinets start as a base unit at the right height
  const prevUse = FP.state; void prevUse;
  X.newCabinet = kind => { const K = KINDS[kind] || KINDS.base, r = FP.roomById(FP.sel.room) || FP.ROOMS[0];
    const f = { id: 'f' + X.uid(), type: 'cab', name: K.n, x: r.x + r.w / 2, z: r.z + r.d / 2, rot: 0, w: K.w, d: K.d, h: K.h, y: K.y, cab: { kind, doors: K.doors, drawers: K.drawers, shelves: K.shelves, plinth: K.plinth, rail: !!K.rail, t: 0.018, color: '#f2f1ec', front: '#f2f1ec', handle: 'bar' } };
    state.furn.push(f); FP.buildFurniture(); FP.selectFurn(f.id); FP.save(); FP.toast(`${K.n} added. Set doors, drawers and shelves on the card; drag it into place.`); };
  X.CAB_KINDS = KINDS;
  X.cabPdf = () => { const cabs = state.furn.filter(f => f.type === 'cab'); if (!cabs.length) return '';
    return `<div class="pb"><h2>Built-in furniture: cut lists</h2>${cabs.map(f => { const cl = X.cutList(f), dm = FP.dimsOf(f), r = FP.roomById(FP.roomAtPoint(f.x, f.z));
      return `<h3 style="margin:8px 0 2px">${esc(X.nameOf(f))} – ${r ? esc(r.name) : ''} – ${Math.round(dm.w * 1000)}×${Math.round(dm.d * 1000)}×${Math.round(dm.h * 1000)} mm</h3><table><tr><th>Part</th><th>Pcs</th><th>Size (mm)</th><th>Material</th><th>Edge</th></tr>${cl.rows.map(x => `<tr><td>${x.part}</td><td>${x.n}</td><td>${x.a} × ${x.b}</td><td>${x.mat}</td><td>${x.edges}</td></tr>`).join('')}</table><p>Boards ${cl.area.toFixed(2)} m² · edge banding ${cl.edge.toFixed(1)} m · ${cl.hinges} hinges · ${cl.slides} drawer runner pairs</p>`; }).join('')}</div>`; };
}
