// Round 2 from the research: the real floor plan under the model (PDF.js), photo mode (three-gpu-pathtracer),
// clearance zones and radiator rules, comparing designs, plan export (SVG / DXF), care and handover records
// (HomeBox / Micasa ideas), IKEA price watch and 3D file export of pieces or the whole flat.
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export function initRound2(FP, X) {
  const { THREE, state, ROOMS, $, esc } = FP;
  const noRay = () => {};
  const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
  const menu = $('hDrop');
  const addMenu = (label, fn) => { if (!menu) return; const b = X.el(`<button>${label}</button>`); b.onclick = () => { menu.hidden = true; fn(); }; menu.appendChild(b); return b; };
  if (menu) menu.appendChild(X.el('<div class="hdrop-h">Pictures and files</div>'));

  /* =====================================================================
     1. THE REAL FLOOR PLAN UNDER THE MODEL (Map view)
     ===================================================================== */
  const UDEF = { on: false, op: 0.6, x: 5.537, z: 4.79, w: 13.272, d: 11.367, rot: 0, src: './assets/plan.png' };
  let U = { ...UDEF }; try { U = { ...UDEF, ...JSON.parse(localStorage.getItem('fp-underlay') || '{}') }; } catch (e) {}
  const keepU = () => { try { localStorage.setItem('fp-underlay', JSON.stringify(U)); } catch (e) { const s = { ...U }; if (s.src.startsWith('data:')) { s.src = UDEF.src; try { localStorage.setItem('fp-underlay', JSON.stringify(s)); } catch (e2) {} } } };
  const uMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: U.op, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  const uMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), uMat);
  uMesh.raycast = noRay; uMesh.renderOrder = 20; FP.scene.add(uMesh);
  const loadU = () => new THREE.TextureLoader().load(U.src, t => { t.colorSpace = THREE.SRGBColorSpace; if (uMat.map) uMat.map.dispose(); uMat.map = t; uMat.needsUpdate = true; FP.invalidate(3); });
  const applyU = () => { uMesh.visible = !!U.on && FP.view === 'top'; uMesh.position.set(U.x, 0.025, U.z); uMesh.scale.set(U.w, 1, U.d); uMesh.rotation.y = U.rot * Math.PI / 180; uMat.opacity = U.op; FP.invalidate(3); };
  loadU(); applyU();
  const uPanel = X.el(`<div class="fp-under gx-card" hidden>
    <div class="fu-h"><b>🗺️ Floor plan under the model</b><button data-u="x" aria-label="Close">✕</button></div>
    <label class="tchk"><input type="checkbox" data-u="on"> Show the plan</label>
    <label>See-through <input type="range" min="10" max="100" data-u="op"></label>
    <label>Size <input type="range" min="70" max="130" step="0.5" data-u="size"><output data-o="size"></output></label>
    <div class="fu-nudge"><span>Move</span><button data-n="-1,0">←</button><button data-n="0,-1">↑</button><button data-n="0,1">↓</button><button data-n="1,0">→</button><span>Turn</span><button data-n="r-">⟲</button><button data-n="r+">⟳</button></div>
    <div class="fu-row"><label class="pill">📄 Use another plan (PDF or photo)<input type="file" accept="application/pdf,image/*" hidden data-u="file"></label><button class="pill" data-u="reset">Reset</button></div>
    <p class="hub-note">Your agency plan (alaprajz) is already lined up. Use it in 🗺️ Map view to check the walls against the drawing.</p></div>`);
  X.hud.appendChild(uPanel);
  let baseW = U.w, baseD = U.d;
  const syncPanel = () => {
    uPanel.querySelector('[data-u=on]').checked = !!U.on; uPanel.querySelector('[data-u=op]').value = Math.round(U.op * 100);
    const sz = Math.round(U.w / baseW * 1000) / 10; uPanel.querySelector('[data-u=size]').value = sz; uPanel.querySelector('[data-o=size]').textContent = sz + '%';
  };
  X.openUnderlay = () => { if (FP.view !== 'top') FP.setView('top'); wasTop = null; U.on = true; applyU(); keepU(); syncPanel(); uPanel.hidden = false; };
  uPanel.addEventListener('input', e => {
    const k = e.target.dataset.u; if (!k) return;
    if (k === 'on') U.on = e.target.checked;
    if (k === 'op') U.op = +e.target.value / 100;
    if (k === 'size') { const f = +e.target.value / 100; U.w = baseW * f; U.d = baseD * f; uPanel.querySelector('[data-o=size]').textContent = e.target.value + '%'; }
    applyU(); keepU();
  });
  uPanel.addEventListener('click', e => {
    const n = e.target.dataset.n, u = e.target.dataset.u;
    if (u === 'x') uPanel.hidden = true;
    if (u === 'reset') { U = { ...UDEF, on: true }; baseW = U.w; baseD = U.d; loadU(); applyU(); keepU(); syncPanel(); }
    if (n) { if (n === 'r-') U.rot -= 0.5; else if (n === 'r+') U.rot += 0.5; else { const [dx, dz] = n.split(',').map(Number); U.x += dx * 0.05; U.z += dz * 0.05; } applyU(); keepU(); }
  });
  uPanel.querySelector('[data-u=file]').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      let url;
      if (f.type === 'application/pdf') {
        // PDF.js (Apache-2.0, github.com/mozilla/pdf.js): draw page 1 of the PDF into a picture
        const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.min.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs';
        const doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise, page = await doc.getPage(1), vp = page.getViewport({ scale: 2 });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        url = c.toDataURL('image/jpeg', 0.85);
      } else url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      U.src = url; U.on = true; U.w = 11; U.d = 11 * img.height / img.width; baseW = U.w; baseD = U.d; U.x = 5.2; U.z = 4.4; U.rot = 0;
      loadU(); applyU(); keepU(); syncPanel(); FP.toast('Plan placed. Use Size and Move to line it up with the walls.');
    } catch (er) { FP.toast('Could not read that file' + (f.type === 'application/pdf' ? ' (PDFs need the internet the first time).' : '.')); }
  });
  addMenu('🗺️ Floor plan under the model', X.openUnderlay);
  const mapChip = X.el('<button class="fp-chip" hidden title="Show the agency floor plan under the model">🗺️ Plan drawing</button>');
  mapChip.onclick = () => uPanel.hidden ? X.openUnderlay() : (uPanel.hidden = true);
  X.hud.appendChild(mapChip);
  let wasTop = null; setInterval(() => { const top = FP.view === 'top'; if (top === wasTop) return; wasTop = top; mapChip.hidden = !top; if (!top) uPanel.hidden = true; applyU(); }, 300);

  /* =====================================================================
     2. PHOTO MODE: a near-photo-real picture (three-gpu-pathtracer, MIT), with a sharp-picture fallback
     ===================================================================== */
  const phOv = X.overlay('photo', '📸 Photo of this view', 'gx-small');
  const savePNG = (url, name) => fetch(url).then(r => r.blob()).then(b => download(b, name));
  const sharp = () => {
    const r = FP.renderer, pr = r.getPixelRatio();
    r.setPixelRatio(Math.min(3, pr * 2)); r.shadowMap.needsUpdate = true; r.render(FP.scene, FP.camera);
    const url = r.domElement.toDataURL('image/png'); r.setPixelRatio(pr); FP.invalidate(4); return url;
  };
  let ptBusy = false;
  X.photo = async () => {
    if (ptBusy) return; ptBusy = true;
    const body = phOv.querySelector('.gx-body');
    body.innerHTML = `<p>Making a realistic picture of this view. Light bounces around the rooms like in real life, so it takes a little while.</p><div class="hub-bar"><span style="width:0%"></span></div><p class="hub-note ph-st">Loading…</p><div class="ph-out"></div><p><button class="pill" data-ph="stop">Stop and keep</button> <button class="pill" data-ph="sharp">Quick sharp picture instead</button></p>`;
    X.open(phOv);
    const bar = body.querySelector('.hub-bar span'), st = body.querySelector('.ph-st'), out = body.querySelector('.ph-out');
    let stop = false, quick = false;
    body.querySelector('[data-ph=stop]').onclick = () => { stop = true; };
    body.querySelector('[data-ph=sharp]').onclick = () => { stop = true; quick = true; };
    const show = (url, label) => { out.innerHTML = `<img src="${url}" alt="Picture of the view" style="max-width:100%;border-radius:10px"><p><button class="pill gold" data-ph="save">⬇ Save picture</button></p>`; out.querySelector('[data-ph=save]').onclick = () => savePNG(url, `Flat planner ${label}.png`); };
    try {
      const m = await Promise.race([import('three-gpu-pathtracer'), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000))]);
      if (quick) throw new Error('quick');
      const pt = new m.WebGLPathTracer(FP.renderer); pt.tiles.set(2, 2); pt.filterGlossyFactor = 0.5; pt.minSamples = 1;
      st.textContent = 'Preparing the rooms…'; await new Promise(r => setTimeout(r, 30));
      pt.setScene(FP.scene, FP.camera);
      const N = 96; let url = null;
      for (let i = 0; i < N && !stop; i++) {
        pt.renderSample(); if (i % 4 === 3 || i === N - 1) url = FP.renderer.domElement.toDataURL('image/png');
        bar.style.width = Math.round((i + 1) / N * 100) + '%'; st.textContent = `Light pass ${i + 1} of ${N}`;
        await new Promise(r => requestAnimationFrame(r));
      }
      if (quick) throw new Error('quick');
      if (!url) url = FP.renderer.domElement.toDataURL('image/png');
      try { pt.dispose(); } catch (e) {}
      FP.invalidate(6); show(url, 'photo'); st.textContent = 'Done.';
    } catch (e) {
      const url = sharp(); show(url, 'picture'); bar.style.width = '100%';
      st.textContent = e.message === 'quick' ? 'Sharp picture ready.' : 'The realistic mode could not start on this computer (it needs the internet the first time), so here is a sharp picture instead.';
      FP.invalidate(6);
    } finally { ptBusy = false; }
  };
  addMenu('📸 Photo of this view', X.photo);

  /* =====================================================================
     3. CLEARANCE ZONES IN FRONT OF FURNITURE, AND RADIATORS
     ===================================================================== */
  const CLEAR = { bed2: ['sides', 0.6], bed1: ['side', 0.6], sofa: ['front', 0.7], ward: ['front', 0.7], table: ['long', 0.75], desk: ['front', 0.7], kitchen: ['front', 1.0], fridge: ['front', 0.9], wash: ['front', 0.8], toilet: ['front', 0.6], bath: ['front', 0.7], shower: ['front', 0.7] };
  const cabClear = { base: 1.0, drawers: 1.0, tall: 0.9, wardrobe: 0.7, wall: 0, shelf: 0 };
  const ruleOf = f => f.type === 'cab' ? (cabClear[(f.cab || {}).kind] ? ['front', cabClear[(f.cab || {}).kind]] : null) : CLEAR[f.type] || null;
  const zonesOf = f => {
    const rule = ruleOf(f); if (!rule) return [];
    const dm = FP.dimsOf(f), w = dm.w, d = dm.d, c = rule[1], a = -(f.rot || 0) * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    const rects = rule[0] === 'front' ? [[-w / 2, w / 2, d / 2, d / 2 + c]]
      : rule[0] === 'sides' || rule[0] === 'side' ? [[w / 2, w / 2 + c, -d / 2, d / 2], [-w / 2 - c, -w / 2, -d / 2, d / 2]]
      : [[-w / 2, w / 2, d / 2, d / 2 + c], [-w / 2, w / 2, -d / 2 - c, -d / 2]];
    // local (x right, z front) -> world, as an axis-aligned box
    return rects.map(([x0, x1, z0, z1]) => {
      const pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => [f.x + x * ca + z * sa, f.z - x * sa + z * ca]);
      const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    });
  };
  const hit = (a, b) => a.x0 < b.x1 - 0.02 && a.x1 > b.x0 + 0.02 && a.z0 < b.z1 - 0.02 && a.z1 > b.z0 + 0.02;
  const zoneFree = (f, z) => {
    const rid = FP.roomAtPoint(f.x, f.z); if (!rid) return true;
    const r = FP.roomById(rid), inn = FP.interior(r);
    if (z.x0 < inn.x0 - 0.02 || z.x1 > inn.x1 + 0.02 || z.z0 < inn.z0 - 0.02 || z.z1 > inn.z1 + 0.02) {
      // it may reach through a doorway into the next room: only blocked if a sample point is outside every room
      const pts = [[z.x0 + 0.03, z.z0 + 0.03], [z.x1 - 0.03, z.z0 + 0.03], [z.x0 + 0.03, z.z1 - 0.03], [z.x1 - 0.03, z.z1 - 0.03], [(z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2]];
      if (pts.some(([x, zz]) => FP.roomAtPoint(x, zz) !== rid)) return false;
    }
    return !state.furn.some(g => g.id !== f.id && !X.flat(g) && (g.y || 0) < 0.6 && hit(z, X.foot(g)));
  };
  const zoneState = f => { const zs = zonesOf(f); if (!zs.length) return null; const free = zs.map(z => zoneFree(f, z)); const rule = ruleOf(f); return { zs, free, ok: rule[0] === 'side' ? free.some(Boolean) : free.every(Boolean), need: rule[1] }; };
  const radBoxes = () => {
    const boxes = new Map();
    FP.scene.traverse(o => { const id = o.userData && o.userData.fix; if (!id || !o.isMesh) return; const fx = state.fix.find(q => q.id === id); if (!fx || fx.t !== 'radiator') return; const b = new THREE.Box3().setFromObject(o); boxes.set(id, boxes.has(id) ? boxes.get(id).union(b) : b); });
    return [...boxes.values()];
  };
  const prevChecks = X.extraChecks;
  X.extraChecks = out => {
    if (prevChecks) prevChecks(out);
    state.furn.forEach(f => { const s = zoneState(f); if (s && !s.ok) out.push({ sev: 'warn', ico: '🚶', text: `${X.nameOf(f)}: not enough free space ${ruleOf(f)[0] === 'front' ? 'in front of it' : 'beside it'} (about ${Math.round(s.need * 100)} cm is needed to use it).`, x: f.x, z: f.z, ids: [f.id] }); });
    const rads = radBoxes();
    state.furn.forEach(f => { if (X.flat(f) || FP.dimsOf(f).h < 0.4 || (f.y || 0) > 1) return; const a = X.foot(f), A = { x0: a.x0 - 0.08, x1: a.x1 + 0.08, z0: a.z0 - 0.08, z1: a.z1 + 0.08 };
      if (rads.some(b => A.x0 < b.max.x && A.x1 > b.min.x && A.z0 < b.max.z && A.z1 > b.min.z)) out.push({ sev: 'warn', ico: '♨️', text: `${X.nameOf(f)} stands right against a radiator, so the heat can't get into the room.`, x: f.x, z: f.z, ids: [f.id] }); });
  };
  // show the zones of the selected piece: green = free, red = something is in the way
  const zG = new THREE.Group(); FP.scene.add(zG);
  const zMat = ok => new THREE.MeshBasicMaterial({ color: ok ? 0x2fbf71 : 0xe5484d, transparent: true, opacity: 0.28, depthWrite: false });
  let lastZ = '';
  setInterval(() => {
    const f = FP.furnSel && state.furn.find(q => q.id === FP.furnSel), s = f && !FP.walk.on ? zoneState(f) : null;
    const key = s ? JSON.stringify([f.x, f.z, f.rot, f.w, f.d, s.free]) : '';
    if (key === lastZ) return; lastZ = key;
    zG.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); zG.clear();
    if (s) s.zs.forEach((z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x1 - z.x0, z.z1 - z.z0).rotateX(-Math.PI / 2), zMat(s.free[i])); m.position.set((z.x0 + z.x1) / 2, 0.03, (z.z0 + z.z1) / 2); m.raycast = noRay; m.renderOrder = 4; zG.add(m); });
    FP.invalidate(2);
  }, 150);

  /* =====================================================================
     4. COMPARE DESIGNS SIDE BY SIDE
     ===================================================================== */
  const cmpOv = X.overlay('compare', '⚖️ Compare designs');
  X.compareDesigns = () => {
    const ds = FP.designs || [];
    if (ds.length < 2) { FP.toast('Make a second design first (💾 My design → New design), then compare them here.'); return; }
    const sum = d => { const fu = (d.data && d.data.furn) || []; const price = fu.reduce((a, f) => a + (+f.price || 0), 0); const rooms = d.data && d.data.rooms ? Object.keys(d.data.rooms).filter(k => { const r = d.data.rooms[k]; return r && ((r.floor && r.floor.src) || (r.walls || []).some(w => w && (w.src || (w.color && w.color !== '#efede8')))); }).length : 0;
      const shops = [...new Set(fu.map(f => f.shop).filter(Boolean))]; return { n: fu.length, price, rooms, shops, priced: fu.filter(f => f.price).length }; };
    const rows = ds.map(d => ({ d, s: sum(d) })), best = Math.min(...rows.filter(r => r.s.price > 0).map(r => r.s.price));
    cmpOv.querySelector('.gx-body').innerHTML = `<div class="cmp-grid">${rows.map(({ d, s }) => `<div class="cmp ${d.id === FP.curId ? 'cur' : ''}"><h3>${esc(d.name || 'Design')}</h3>${d.id === FP.curId ? '<small>open now</small>' : ''}
      <div class="cmp-big">${s.price ? X.eur(s.price) : '—'}</div><small>furniture with prices${s.price && s.price === best && rows.length > 1 ? ' · <b>cheapest</b>' : ''}</small>
      <ul><li>🛋️ ${s.n} pieces (${s.priced} with a price)</li><li>🎨 ${s.rooms} rooms with new floors or walls</li><li>🏬 ${s.shops.length ? esc(s.shops.join(', ')) : 'no shop items yet'}</li><li>🕒 changed ${d.updatedAt ? new Date(d.updatedAt).toLocaleDateString() : '—'}</li></ul>
      ${d.id !== FP.curId ? `<button class="pill gold" data-open="${esc(d.id)}">Open this design</button>` : ''}</div>`).join('')}</div>
      <p class="hub-note">Prices count furniture and shop items that have a price. Contractor quotes are in 🗂️ Project → Timeline.</p>`;
    X.open(cmpOv);
  };
  cmpOv.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (!b) return; X.close(cmpOv); if (typeof FP.renderDesigns === 'function') FP.renderDesigns(); const opt = document.querySelector(`#dList .drow[data-id="${b.dataset.open}"] [data-act=open]`); if (opt) opt.click(); else FP.toast('Open it from 💾 My design.'); });
  addMenu('⚖️ Compare designs', X.compareDesigns);

  /* =====================================================================
     5. PLAN EXPORT FOR BUILDERS: SVG drawing and DXF (CAD) file
     ===================================================================== */
  const planShapes = () => {
    const rooms = ROOMS.map(r => ({ name: r.name, ...FP.interior(r) }));
    const furn = state.furn.filter(f => !X.flat(f)).map(f => ({ name: X.nameOf(f), ...X.foot(f) }));
    return { rooms, furn };
  };
  X.exportSVG = () => {
    const { rooms, furn } = planShapes(), S = 60, pad = 30, W = 10.6 * S + pad * 2, H = 9 * S + pad * 2, X0 = v => pad + v * S, Z0 = v => pad + v * S, cm = v => Math.round(v * 100);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial" font-size="10">
<rect width="100%" height="100%" fill="#fff"/>
${rooms.map(r => `<rect x="${X0(r.x0)}" y="${Z0(r.z0)}" width="${(r.x1 - r.x0) * S}" height="${(r.z1 - r.z0) * S}" fill="#f7f5f0" stroke="#222" stroke-width="2"/><text x="${X0((r.x0 + r.x1) / 2)}" y="${Z0((r.z0 + r.z1) / 2)}" text-anchor="middle" font-weight="bold">${esc(r.name)}</text><text x="${X0((r.x0 + r.x1) / 2)}" y="${Z0((r.z0 + r.z1) / 2) + 13}" text-anchor="middle">${cm(r.x1 - r.x0)} × ${cm(r.z1 - r.z0)} cm</text><text x="${X0((r.x0 + r.x1) / 2)}" y="${Z0(r.z0) + 11}" text-anchor="middle" fill="#666">${cm(r.x1 - r.x0)}</text>`).join('\n')}
${furn.map(f => `<rect x="${X0(f.x0)}" y="${Z0(f.z0)}" width="${(f.x1 - f.x0) * S}" height="${(f.z1 - f.z0) * S}" fill="#cfe3f5" stroke="#3a6ea5"/><text x="${X0((f.x0 + f.x1) / 2)}" y="${Z0((f.z0 + f.z1) / 2) + 3}" text-anchor="middle" font-size="8">${esc(f.name)}</text>`).join('\n')}
<text x="${pad}" y="${H - 8}" fill="#666">Flat planner · 1 m = ${S} px · inside sizes of the rooms · check on site</text></svg>`;
    download(new Blob([svg], { type: 'image/svg+xml' }), 'Flat plan.svg');
  };
  X.exportDXF = () => {
    const { rooms, furn } = planShapes(), L = [];
    const line = (x1, y1, x2, y2, layer) => L.push('0', 'LINE', '8', layer, '10', x1.toFixed(3), '20', (-y1).toFixed(3), '30', '0', '11', x2.toFixed(3), '21', (-y2).toFixed(3), '31', '0');
    const rect = (r, layer) => { line(r.x0, r.z0, r.x1, r.z0, layer); line(r.x1, r.z0, r.x1, r.z1, layer); line(r.x1, r.z1, r.x0, r.z1, layer); line(r.x0, r.z1, r.x0, r.z0, layer); };
    const text = (x, y, h, t, layer) => L.push('0', 'TEXT', '8', layer, '10', x.toFixed(3), '20', (-y).toFixed(3), '30', '0', '40', String(h), '1', t.replace(/[^\x20-\x7e]/g, '?'));
    rooms.forEach(r => { rect(r, 'ROOMS'); text((r.x0 + r.x1) / 2 - 0.5, (r.z0 + r.z1) / 2, 0.15, `${r.name} ${Math.round((r.x1 - r.x0) * 100)}x${Math.round((r.z1 - r.z0) * 100)}`, 'TEXT'); });
    furn.forEach(f => { rect(f, 'FURNITURE'); text(f.x0 + 0.03, (f.z0 + f.z1) / 2, 0.08, f.name, 'FURNITURE'); });
    const dxf = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...L, '0', 'ENDSEC', '0', 'EOF'].join('\n');
    download(new Blob([dxf], { type: 'application/dxf' }), 'Flat plan.dxf');
  };
  addMenu('📐 Plan drawing (SVG)', X.exportSVG);
  addMenu('📐 Plan for CAD (DXF, metres)', X.exportDXF);

  /* =====================================================================
     6. 3D FILES: one piece or the whole flat (GLB, opens in Windows 3D Viewer, Blender, SketchUp…)
     ===================================================================== */
  const exportGLB = async (obj, name) => {
    try { const glb = await new GLTFExporter().parseAsync(obj, { binary: true, onlyVisible: true }); download(new Blob([glb], { type: 'model/gltf-binary' }), name + '.glb'); FP.toast('3D file saved.'); }
    catch (e) { FP.toast('Could not make the 3D file.'); }
  };
  X.exportPiece = f => { const g = FP.furnG.children.find(c => c.userData.furnId === (f && f.id)); if (g) exportGLB(g, X.nameOf(f)); };
  addMenu('🧊 Whole flat as a 3D file (GLB)', () => { const grp = new THREE.Group(); FP.scene.children.forEach(o => { if (o.isMesh || o.isGroup) if (o.visible && o !== uMesh && o !== zG) grp.add(o.clone(true)); }); exportGLB(grp, 'Flat planner'); });
  // a "3D file" button in the item card
  const prevSel = X.onFurnSel;
  X.onFurnSel = f => { prevSel(f); const card = $('insp'); if (!f || !card) return; const acts = card.querySelector('.ic-more .ic-actions'); if (acts && !acts.querySelector('[data-a3]')) { const b = X.el('<button data-a3 title="Save this piece as a 3D file">🧊 3D file</button>'); b.onclick = () => X.exportPiece(state.furn.find(q => q.id === FP.furnSel)); acts.appendChild(b); } };

  /* =====================================================================
     7. CARE AND HANDOVER: warranties, maintenance reminders, who did what (HomeBox / Micasa ideas)
     ===================================================================== */
  X.care = X.sharedList('care', () => { const h = $('hub'); if (h && !h.hidden && X.hubView && X.hubView() === 'care') X.openHub('care'); });
  const day = 864e5, today = () => new Date(new Date().toDateString()).getTime();
  const nextDue = c => { if (!c.every || !c.last) return null; const d = new Date(c.last); d.setMonth(d.getMonth() + (+c.every)); return d.getTime(); };
  const careAlerts = () => (X.care.items || []).filter(c => { const w = c.warranty ? new Date(c.warranty).getTime() : null, n = nextDue(c); return (w && w - today() < 60 * day && w >= today()) || (n && n - today() < 14 * day); });
  function viewCare(hb) {
    const items = [...(X.care.items || [])].sort((a, b) => (a.room || 0) - (b.room || 0));
    hb.innerHTML = `<p class="hub-lead">Everything you'll want to know after the work: what was installed, who did it, how long the warranty runs and when it needs looking after.</p>
      <form class="care-add"><input name="name" placeholder="What (e.g. boiler, dishwasher, bathroom silicone)" required><select name="room"><option value="">Room…</option>${ROOMS.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
      <input name="who" placeholder="Installed by / shop"><label>Warranty until<input type="date" name="warranty"></label><label>Look after every<select name="every"><option value="">—</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">year</option><option value="24">2 years</option></select></label><button class="pill gold">＋ Add</button></form>
      <div class="care-list">${items.length ? items.map(c => { const n = nextDue(c), w = c.warranty ? new Date(c.warranty).getTime() : null;
        return `<div class="care-it" data-id="${esc(c.id)}"><b>${esc(c.name)}</b><small>${c.room ? esc((FP.roomById(+c.room) || {}).name || '') : ''}${c.who ? ' · ' + esc(c.who) : ''}</small>
          <span>${w ? (w < today() ? '🔴 warranty ended ' : w - today() < 60 * day ? '🟠 warranty ends ' : '🟢 warranty until ') + new Date(w).toLocaleDateString() : 'no warranty date'}</span>
          <span>${c.every ? `🔧 every ${c.every} months · ${n ? (n < today() ? '<b class="sh-err">due now</b>' : 'next ' + new Date(n).toLocaleDateString()) : 'not done yet'}` : ''}</span>
          <span class="care-b">${c.every ? '<button data-c="done">✅ Done today</button>' : ''}<button data-c="del">🗑</button></span></div>`; }).join('') : '<div class="hub-empty"><i>🧾</i><p>Nothing yet. Add the boiler, appliances and anything with a warranty. Receipts go in 🧾 Documents.</p></div>'}</div>`;
    hb.querySelector('.care-add').onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target), it = { id: 'c' + Date.now().toString(36), by: X.me ? X.me() : '' }; fd.forEach((v, k) => { if (v) it[k] = v; }); X.care.put(it); };
    hb.querySelectorAll('.care-it').forEach(box => box.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = X.care.items.find(q => q.id === box.dataset.id); if (!c) return;
      if (b.dataset.c === 'done') X.care.put({ ...c, last: new Date().toISOString().slice(0, 10) }); if (b.dataset.c === 'del' && confirm('Remove this entry?')) X.care.del ? X.care.del(c.id) : X.care.put({ ...c, _deleted: true }); }));
  }
  if (X.hubExtra) X.hubExtra.push({ v: 'care', ico: '🧰', t: 'Care and warranties', sub: () => { const a = careAlerts().length, n = (X.care.items || []).length; return a ? `${a} need attention soon` : n ? `${n} things recorded` : 'Warranties and maintenance after the work'; }, view: viewCare });
  const prevPdf = X.pdfExtra;
  X.pdfExtra = () => (prevPdf ? prevPdf() : '') + ((X.care.items || []).length ? `<h2>Handover: installed items and warranties</h2><table><tr><th>What</th><th>Room</th><th>By</th><th>Warranty until</th><th>Look after</th></tr>${X.care.items.map(c => `<tr><td>${esc(c.name)}</td><td>${c.room ? esc((FP.roomById(+c.room) || {}).name || '') : ''}</td><td>${esc(c.who || '')}</td><td>${c.warranty || ''}</td><td>${c.every ? 'every ' + c.every + ' months' : ''}</td></tr>`).join('')}</table>` : '');
  setTimeout(() => { const a = careAlerts(); if (a.length) FP.toast(`🧰 ${a.length} warranty or maintenance date${a.length > 1 ? 's' : ''} coming up: see 🗂️ Project → Care.`); }, 6000);

  /* =====================================================================
     8. IKEA PRICE WATCH: once a day, check saved IKEA items for price changes
     ===================================================================== */
  X.priceWatch = async (force) => {
    const last = +localStorage.getItem('fp-pw') || 0; if (!force && Date.now() - last < day) return;
    const items = (X.catalog && X.catalog.items || []).filter(it => (String(it.id || '').startsWith('ikea-') || (it.shop || '').toLowerCase().includes('ikea')) && it.price);
    if (!items.length || !X.call) return;
    localStorage.setItem('fp-pw', String(Date.now()));
    const changed = [];
    for (const it of items.slice(0, 25)) {
      try { const r = await X.call({ action: 'ikeaItem', id: String(it.pid || it.id).replace(/^ikea-/, '') }); const p = r && +r.price;
        if (p && Math.abs(p - it.price) >= 0.5) { changed.push({ name: it.name, was: it.price, now: p }); X.catalog.put({ ...it, price: p, oldPrice: it.price, priceChanged: Date.now() }); } } catch (e) {}
    }
    if (changed.length) FP.toast(`💶 Price change at IKEA: ${changed.slice(0, 3).map(c => `${c.name} ${X.eur(c.was)} → ${X.eur(c.now)}`).join(' · ')}${changed.length > 3 ? ` and ${changed.length - 3} more` : ''}`);
    else if (force) FP.toast('No price changes on your saved IKEA items.');
  };
  setTimeout(() => X.priceWatch(false), 15000);
  addMenu('💶 Check IKEA prices now', () => X.priceWatch(true));
}
