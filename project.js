// Project tools: checks, style presets, the helper with layout ideas, renovation timeline with quotes,
// family votes and comments, the on-site measuring wizard, photo match, AR on the phone, the contractor PDF,
// plus the trays for Furnish and tiles, the tidy ⋯ menu, help and "Check for updates".
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export function initProject(FP, X) {
  const { THREE, state, ROOMS, OPENINGS, $, esc } = FP;
  const rname = r => r.name.replace(/ \((top|bottom).*\)/, '').replace(/ \((.*)\)/, ' $1');

  /* =====================================================================
     TRAYS AND CLICKS
     ===================================================================== */
  X.tray = s => {
    if (s === 'build') return X.buildTray();
    if (s === 'furn') return furnTray();
    if (s === 'shop') return '';
    return null;
  };
  let furnTab = 'mine';
  function furnTray() {
    const mine = X.shopItemsHTML('furn'), have = X.catalog.items.some(c => c.kind !== 'tile');
    if (!have && furnTab === 'mine') furnTab = 'basic';
    const basics = Object.keys(FP.FURN_ICON).filter(k => k !== 'cab').map(k => `<button class="card2" data-f="${k}"><i>${FP.FURN_ICON[k]}</i><span>${FP.FURN[k].name}</span></button>`).join('') +
      `<button class="card2" data-f="kitchenauto"><i>✨</i><span>Auto kitchen</span></button><button class="card2" data-f="photo"><i>📷</i><span>From a photo</span></button>`;
    const cabs = Object.entries(X.CAB_KINDS || {}).map(([k, v]) => `<button class="card2" data-cabk="${k}"><i>${{ base: '🗄️', drawers: '🗃️', wall: '🔲', tall: '🚪', wardrobe: '👔', shelf: '📚' }[k]}</i><span>${v.n}</span></button>`).join('');
    return `<div class="tray-tabs"><button data-ft="mine" class="${furnTab === 'mine' ? 'on' : ''}">⬇ My items</button><button data-ft="basic" class="${furnTab === 'basic' ? 'on' : ''}">🧱 Basics</button><button data-ft="cab" class="${furnTab === 'cab' ? 'on' : ''}">🧰 Built-in</button><button data-shopgo="ikea" class="gold">🛒 Get from IKEA</button></div>
      <div class="cards">${furnTab === 'mine' ? (mine || '<p class="tip big">Nothing downloaded yet. Press 🛒 to browse IKEA.</p>') : furnTab === 'cab' ? cabs : basics}</div>
      ${furnTab === 'cab' ? '<p class="tip">Made-to-measure units: set the size, doors, drawers and shelves on the card, then get a cut list for the carpenter.</p>' : ''}
      <p class="tip">Tap to add, then drag it. Tap a piece to change its size, turn it, lift it onto a wall or remove it.</p>`;
  }
  const GROUT = [['#f4f3ef', 'White'], ['#d8d6d0', 'Light grey'], ['#9a9893', 'Grey'], ['#4a4b4d', 'Anthracite'], ['#cdbfa6', 'Beige']];
  const PATS = [['grid', '▦ Straight'], ['brick', '🧱 Half offset'], ['third', '⅓ Third offset'], ['diag', '◇ Diagonal']];
  X.trayAfter = (s, html) => {
    const b = FP.brush;
    if (!((s === 'paint' && b.target === 'band') || s === 'floor')) return html;
    const tiles = X.shopItemsHTML('tile');
    const tw = b.tw || 60, th = b.th || tw;
    return html + `${tiles ? `<h4 class="tray-h">🧩 My tiles</h4><div class="cards small">${tiles}</div>` : `<div class="row2"><button class="pill ghost" data-shopgo="kera">🛒 Get real tiles from Keramika Outlet</button></div>`}
      <details class="tray-more" ${b.tiled ? 'open' : ''}><summary>▦ Tile size, pattern and grout</summary>
      <label class="tchk"><input type="checkbox" data-tt="tiled" ${b.tiled ? 'checked' : ''}> Lay as tiles</label>
      <div class="trow"><label>Tile <input type="number" data-tt="tw" value="${tw}" min="2" max="320" step="1"> × <input type="number" data-tt="th" value="${th}" min="2" max="320" step="1"> cm</label></div>
      <div class="trow">${PATS.map(([k, n]) => `<button data-tp="${k}" class="${(b.pattern || 'grid') === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="trow"><label>Grout <input type="range" data-tt="grout" min="0" max="10" step="1" value="${b.grout ?? 2}"> <b>${b.grout ?? 2} mm</b></label>${GROUT.map(([c, n]) => `<button class="gdot${(b.groutColor || '#d8d6d0') === c ? ' on' : ''}" data-gc="${c}" title="${n} grout" style="background:${c}"></button>`).join('')}</div>
      ${s === 'paint' ? `<label class="tchk"><input type="checkbox" data-tt="oneWall" ${b.oneWall ? 'checked' : ''}> Height only for the wall I tap (for example tiles to the ceiling behind the shower)</label>` : ''}
      </details>`;
  };
  const tray = $('tray');
  tray.addEventListener('click', e => {
    const t = e.target.closest('[data-ft],[data-shopgo],[data-item],[data-tp],[data-gc],[data-floor],[data-tile],[data-cabk]'); if (!t) return;
    if (t.dataset.cabk) { X.newCabinet(t.dataset.cabk); return; }
    const b = FP.brush;
    if (t.dataset.floor || t.dataset.tile) { b.tiled = false; b.item = null; return; } // a built-in look, not a shop tile
    if (t.dataset.ft) { furnTab = t.dataset.ft; tray.innerHTML = furnTray(); return; }
    if (t.dataset.shopgo) { FP.setSlot('shop'); X.openShop(t.dataset.shopgo); return; }
    if (t.dataset.item) { X.useItem(X.catalog.items.find(c => c.id === t.dataset.item)); return; }
    if (t.dataset.tp) { b.pattern = t.dataset.tp; b.tiled = true; rerender(); return; }
    if (t.dataset.gc) { b.groutColor = t.dataset.gc; b.tiled = true; rerender(); return; }
  });
  tray.addEventListener('change', e => {
    const k = e.target.dataset.tt; if (!k) return; const b = FP.brush;
    if (k === 'tiled' || k === 'oneWall') b[k] = e.target.checked; else b[k] = +e.target.value;
    if (k === 'tw' || k === 'th' || k === 'grout') b.tiled = true;
    rerender();
  });
  tray.addEventListener('input', e => { if (e.target.dataset.tt === 'grout') { const o = e.target.parentElement.querySelector('b'); if (o) o.textContent = e.target.value + ' mm'; } });
  const rerender = () => { const open = !!tray.querySelector('.tray-more[open]'); tray.innerHTML = FP.trayHTML(FP.slot); const d = tray.querySelector('.tray-more'); if (d && open) d.open = true; };
  X.slotOn = s => {
    X.buildSlotOn(s === 'build');
    if (s === 'shop') setTimeout(() => X.openShop(), 0);
    showChecks(false);
  };
  X.click = (hit, ud, slot) => {
    if (slot === 'build') return X.buildClick(hit, ud);
    if (slot === 'paint' && ud.partition) { if (!X.buildPaintPart(ud, FP.brush)) FP.toast('Pick a colour to paint this wall.'); return true; }
    if ((slot === 'paint' || slot === 'floor') && ud.room) {
      const b = FP.brush, r = FP.roomById(ud.room), st = state.rooms[ud.room], isFloor = ud.side < 0;
      if (FP.viewMode) { FP.blockedInView(); return true; }
      if (b.target === 'floor' && isFloor && b.kind === 'tex') {
        Object.assign(st.floor, { kind: 'tex', src: b.src, sizeCm: b.sizeCm || 60, rot: false, ...X.tileProps() }); FP.applySurface(r.floorMat, st.floor);
        linkProduct(ud.room, 'floor'); FP.save(); FP.selectRoom(ud.room, 'all'); return true;
      }
      if (b.target === 'band' && !isFloor && b.kind === 'tex') {
        const h = b.tileH || (st.band.h > 0.05 ? st.band.h : 1.6);
        Object.assign(st.band, { kind: 'tex', src: b.src, sizeCm: b.sizeCm || 30, rot: false, ...X.tileProps() });
        if (b.oneWall) { st.band.hs = st.band.hs || [null, null, null, null]; st.band.hs[ud.side] = h; if (st.band.h < 0.05) st.band.h = 0; }
        else { st.band.h = h; delete st.band.hs; }
        FP.applySurface(r.bandMat, st.band); FP.buildRoomWalls(r); linkProduct(ud.room, 'band'); FP.save(); FP.selectRoom(ud.room, ud.side); FP.invalidate(3);
        FP.toast(b.oneWall ? `Tiles ${h > 3 ? 'to the ceiling' : Math.round(h * 100) + ' cm high'} on this wall only.` : 'The room is tiled.'); return true;
      }
    }
    if (checksOn && ud.furn) { FP.selectFurn(ud.furn); return true; }
    return false;
  };
  // a tile from the shop also fills in the product details used by the shopping list and budget
  function linkProduct(room, part) {
    const it = X.catalog.items.find(c => c.id === FP.brush.item); if (!it) return;
    state.prod[room] = state.prod[room] || {}; const p = state.prod[room][part] = state.prod[room][part] || {};
    p.name = it.name; p.link = it.url; if (it.price != null) p.price = it.price; if (it.boxM2) p.box = it.boxM2;
  }

  /* =====================================================================
     BUDGET AND SHOPPING LIST ADDITIONS
     ===================================================================== */
  X.costExtra = eur => {
    const items = state.furn.filter(f => f.price != null && f.price > 0);
    const fsum = items.reduce((a, f) => a + f.price, 0);
    const q = (X.timeline ? X.timeline.items : []).map(t => ({ t, c: (t.quotes || []).find(x => x.chosen) })).filter(x => x.c);
    const qsum = q.reduce((a, x) => a + (+x.c.amount || 0), 0);
    if (!items.length && !q.length) return { html: '<p class="note">Add prices to furniture (tap a piece) and choose contractor quotes in 🗂️ Project → Timeline to see them here.</p>', total: 0, label: '' };
    const html = (items.length ? `<h3 class="ctab-h">Furniture and items</h3><table class="ctab"><tbody>${items.map(f => `<tr><td>${esc(X.nameOf(f))}${f.url ? ` <a href="${esc(f.url)}" target="_blank" rel="noopener">↗</a>` : ''}</td><td>${eur(f.price)}</td></tr>`).join('')}</tbody></table>` : '') +
      (q.length ? `<h3 class="ctab-h">Contractors (chosen quotes)</h3><table class="ctab"><tbody>${q.map(x => `<tr><td>${esc(x.t.name)} · ${esc(x.c.from || '')}</td><td>${eur(+x.c.amount || 0)}</td></tr>`).join('')}</tbody></table>` : '');
    return { html, total: fsum + qsum, label: items.length && q.length ? 'Furniture and contractors' : items.length ? 'Furniture' : 'Contractors' };
  };
  X.shopExtra = (lines, addAgg) => {
    const items = state.furn.filter(f => f.shop || f.price != null);
    if (!items.length) return;
    lines.push({ room: 'Furniture and items to buy', items: items.map(f => `${X.nameOf(f)}${f.shop ? ' (' + f.shop + ')' : ''}${f.price != null ? ' — ' + X.eur(f.price) : ''}${f.url ? ' · ' + f.url : ''}`) });
  };

  /* =====================================================================
     CHECKS
     ===================================================================== */
  const big = f => !X.flat(f) && (f.y || 0) < 1.0;
  const inter = (a, b, m = 0) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.z0 < b.z1 - m && a.z1 > b.z0 + m;
  function runChecks() {
    const out = [], furn = state.furn.filter(f => !X.flat(f)), feet = new Map(furn.map(f => [f.id, X.foot(f)]));
    const nm = X.nameOf;
    // overlapping pieces
    for (let i = 0; i < furn.length; i++) for (let j = i + 1; j < furn.length; j++) {
      const a = feet.get(furn[i].id), b = feet.get(furn[j].id);
      if (inter(a, b, 0.02) && a.y0 < b.y1 - 0.02 && b.y0 < a.y1 - 0.02) out.push({ sev: 'bad', ico: '💥', text: `${nm(furn[i])} and ${nm(furn[j])} overlap.`, x: (furn[i].x + furn[j].x) / 2, z: (furn[i].z + furn[j].z) / 2, ids: [furn[i].id, furn[j].id] });
    }
    // pieces in a wall
    furn.forEach(f => {
      const rid = FP.roomAtPoint(f.x, f.z); if (!rid) { out.push({ sev: 'bad', ico: '🧱', text: `${nm(f)} is outside the flat.`, x: f.x, z: f.z, ids: [f.id] }); return; }
      const ir = FP.interior(FP.roomById(rid)), p = feet.get(f.id), t = 0.02;
      if (p.x0 < ir.x0 - t || p.x1 > ir.x1 + t || p.z0 < ir.z0 - t || p.z1 > ir.z1 + t) {
        const open = (state.removed || []).length; // a knocked-down wall may make this fine
        out.push({ sev: open ? 'warn' : 'bad', ico: '🧱', text: `${nm(f)} sticks into a wall in ${rname(FP.roomById(rid))}.`, x: f.x, z: f.z, ids: [f.id] });
      }
    });
    // doors that cannot open, and blocked doorways
    OPENINGS.forEach((o, i) => {
      if (o.closed || o.type === 'window' || o.type === 'glassdoor') return;
      const isZ = o.line === 'z', T = FP.wallT(o.line, o.at), sides = o.type === 'open' ? [1, -1] : [o.swing || 1];
      sides.forEach(sd => {
        const depth = o.type === 'open' ? 0.7 : o.w;
        const zone = isZ ? { x0: o.c - o.w / 2, x1: o.c + o.w / 2, z0: sd > 0 ? o.at + T : o.at - T - depth, z1: sd > 0 ? o.at + T + depth : o.at - T }
          : { z0: o.c - o.w / 2, z1: o.c + o.w / 2, x0: sd > 0 ? o.at + T : o.at - T - depth, x1: sd > 0 ? o.at + T + depth : o.at - T };
        furn.filter(big).forEach(f => { if (inter(feet.get(f.id), zone, 0.01)) out.push({ sev: 'bad', ico: '🚪', text: o.type === 'open' ? `${nm(f)} blocks the opening.` : `The door can't open all the way: ${nm(f)} is in the way.`, x: (zone.x0 + zone.x1) / 2, z: (zone.z0 + zone.z1) / 2, ids: [f.id] }); });
      });
      if (o.type !== 'open' && o.w < 0.7) out.push({ sev: 'info', ico: '📏', text: `A door is only ${Math.round(o.w * 100)} cm wide; 80 cm is the usual minimum for moving furniture in.`, x: isZ ? o.c : o.at, z: isZ ? o.at : o.c, ids: [] });
    });
    // tight passages between pieces
    for (let i = 0; i < furn.length; i++) for (let j = i + 1; j < furn.length; j++) {
      const A = furn[i], B = furn[j]; if (!big(A) || !big(B) || FP.roomAtPoint(A.x, A.z) !== FP.roomAtPoint(B.x, B.z)) continue;
      const a = feet.get(A.id), b = feet.get(B.id);
      const gx = Math.max(b.x0 - a.x1, a.x0 - b.x1), gz = Math.max(b.z0 - a.z1, a.z0 - b.z1);
      const overZ = a.z0 < b.z1 && a.z1 > b.z0, overX = a.x0 < b.x1 && a.x1 > b.x0;
      const gap = overZ && gx > 0.02 ? gx : overX && gz > 0.02 ? gz : null;
      if (gap != null && gap < 0.6) out.push({ sev: 'warn', ico: '↔', text: `Only ${Math.round(gap * 100)} cm to walk between ${nm(A)} and ${nm(B)} (60 cm or more is comfortable).`, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, ids: [A.id, B.id] });
    }
    // bed access and front clearances
    furn.forEach(f => {
      const rid = FP.roomAtPoint(f.x, f.z); if (!rid) return; const ir = FP.interior(FP.roomById(rid)), p = feet.get(f.id);
      const free = { w: p.x0 - ir.x0, e: ir.x1 - p.x1, n: p.z0 - ir.z0, s: ir.z1 - p.z1 };
      furn.filter(q => q !== f && big(q) && FP.roomAtPoint(q.x, q.z) === rid).forEach(q => { const b = feet.get(q.id);
        if (b.z0 < p.z1 && b.z1 > p.z0) { if (b.x1 <= p.x0 + 0.01) free.w = Math.min(free.w, p.x0 - b.x1); if (b.x0 >= p.x1 - 0.01) free.e = Math.min(free.e, b.x0 - p.x1); }
        if (b.x0 < p.x1 && b.x1 > p.x0) { if (b.z1 <= p.z0 + 0.01) free.n = Math.min(free.n, p.z0 - b.z1); if (b.z0 >= p.z1 - 0.01) free.s = Math.min(free.s, b.z0 - p.z1); } });
      const a = (((f.rot || 0) % 4) + 4) % 4, q = Math.round(a) % 4; // front faces +z when rot 0
      const front = [free.s, free.w, free.n, free.e][q], left = [free.w, free.n, free.e, free.s][q], right = [free.e, free.s, free.w, free.n][q];
      const need = { wc: 0.6, bidet: 0.6, vanity: 0.7, ward: 0.7, kitchen: 0.9, fridge: 0.9, wash: 0.7, shower: 0.6, tub: 0.6 }[f.type];
      if (need && front < need - 0.01) out.push({ sev: 'warn', ico: '📐', text: `${nm(f)} needs about ${Math.round(need * 100)} cm free in front; there is ${Math.max(0, Math.round(front * 100))} cm.`, x: f.x, z: f.z, ids: [f.id] });
      if (f.type === 'wc') { const side = Math.min(left, right); if (side < 0.2) out.push({ sev: 'warn', ico: '🚽', text: `The toilet has only ${Math.max(0, Math.round(side * 100))} cm at its side; at least 20 cm (40 cm from the middle) is the norm.`, x: f.x, z: f.z, ids: [f.id] }); }
      if (f.type === 'bed2') { const l = left > 0.02 ? left : null, r = right > 0.02 ? right : null; [l, r].forEach(v => { if (v != null && v < 0.5) out.push({ sev: 'warn', ico: '🛏️', text: `Only ${Math.round(v * 100)} cm beside the double bed; 50–70 cm lets you get in and make the bed.`, x: f.x, z: f.z, ids: [f.id] }); }); }
    });
    // bathroom safety zones (IEC 60364-7-701): no sockets or switches within 60 cm of a shower or bath
    const wet = furn.filter(f => ['shower', 'showerBuilt', 'tub'].includes(f.type)).map(f => ({ f, p: feet.get(f.id) }));
    state.fix.filter(x => x.t === 'socket' || x.t === 'socket2' || x.t === 'switch').forEach(x => {
      wet.forEach(({ f, p }) => {
        const dx = Math.max(p.x0 - x.x, 0, x.x - p.x1), dz = Math.max(p.z0 - x.z, 0, x.z - p.z1), d = Math.hypot(dx, dz);
        if (d < 0.6) out.push({ sev: 'bad', ico: '⚡', text: `A ${x.t === 'switch' ? 'switch' : 'socket'} is ${Math.round(d * 100)} cm from the ${nm(f).toLowerCase()}: keep 60 cm away (bathroom zone 2).`, x: x.x, z: x.z, ids: [] });
      });
    });
    // radiators and sockets hidden behind furniture
    state.fix.filter(x => x.t === 'radiator').forEach(x => {
      furn.filter(big).forEach(f => { const p = feet.get(f.id); const zone = { x0: x.x - 0.45 + Math.min(0, x.nx * 0.3), x1: x.x + 0.45 + Math.max(0, x.nx * 0.3), z0: x.z - 0.45 + Math.min(0, x.nz * 0.3), z1: x.z + 0.45 + Math.max(0, x.nz * 0.3) };
        if (x.nx) { zone.z0 = x.z - (x.w || .9) / 2; zone.z1 = x.z + (x.w || .9) / 2; } else { zone.x0 = x.x - (x.w || .9) / 2; zone.x1 = x.x + (x.w || .9) / 2; }
        if (inter(p, zone, 0.01) && p.y1 > 0.3) out.push({ sev: 'warn', ico: '🔥', text: `${nm(f)} stands in front of a radiator; the room will heat badly.`, x: x.x, z: x.z, ids: [f.id] }); });
    });
    state.fix.filter(x => x.t === 'socket' || x.t === 'socket2').forEach(x => {
      furn.filter(f => ['ward', 'kitchen', 'fridge'].includes(f.type) || (f.type === 'model' && FP.dimsOf(f).h > 1.4)).forEach(f => { const p = feet.get(f.id);
        if (x.x > p.x0 - 0.05 && x.x < p.x1 + 0.05 && x.z > p.z0 - 0.05 && x.z < p.z1 + 0.05) out.push({ sev: 'info', ico: '🔌', text: `A socket is hidden behind ${nm(f)}. Move it or plan a new one.`, x: x.x, z: x.z, ids: [f.id] }); });
    });
    if (X.extraChecks) try { X.extraChecks(out); } catch (e) {}
    return out;
  }
  // markers in the model while the check list is open
  const markG = new THREE.Group(); FP.scene.add(markG); let checksOn = false;
  const markTex = {}; const mtex = ico => { if (!markTex[ico]) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = ico === 'info' ? '#4dabf7' : ico === 'warn' ? '#ffa94d' : '#fa5252'; g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 58px system-ui'; g.textAlign = 'center'; g.fillText(ico === 'info' ? 'i' : '!', 48, 68); markTex[ico] = new THREE.CanvasTexture(c); } return markTex[ico]; };
  X.runChecks = () => runChecks();
  function showChecks(on, list) {
    checksOn = on; FP.clearGroup(markG);
    if (on) (list || runChecks()).forEach(c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mtex(c.sev === 'bad' ? 'bad' : c.sev), depthTest: false })); s.scale.set(0.32, 0.32, 1); s.position.set(c.x, 1.3, c.z); s.renderOrder = 40; s.raycast = FP.noRay; markG.add(s); });
    FP.invalidate(2);
  }
  function focusAt(x, z) { FP.setView('iso'); const t = FP.controls.target, c = FP.camera.position, off = c.clone().sub(t); t.set(x, 0, z); off.setLength(Math.min(off.length(), 7)); c.copy(t).add(off); FP.controls.update(); FP.invalidate(4); }

  /* =====================================================================
     THE PROJECT HUB
     ===================================================================== */
  const hub = X.overlay('hub', '🗂️ Project', 'gx-hub');
  const hb = hub.querySelector('.gx-body'), hback = hub.querySelector('.gx-back');
  hub.onclose = () => showChecks(false);
  const hubBtn = X.el(`<button class="ib" id="hProject" title="Project tools: checks, timeline, family, styles…" aria-label="Project">🗂️<em class="ib-badge" hidden></em></button>`);
  $('hDetails').before(hubBtn); hubBtn.onclick = () => openHub();
  let hview = 'home';
  hback.onclick = () => openHub('home');
  function openHub(v = 'home') {
    hview = v; X.open(hub); hback.hidden = v === 'home'; showChecks(v === 'checks');
    const ext = (X.hubExtra || []).find(e => e.v === v);
    hub.querySelector('.gx-title').textContent = ext ? ext.ico + ' ' + ext.t : { home: '🗂️ Project', checks: '✅ Checks', styles: '🎨 Style presets', helper: '💬 Helper', timeline: '📅 Timeline and quotes', family: '👪 Family votes and comments', wizard: '📐 Measure on site', photo: '📷 Photo match', pdf: '📄 Contractor pack' }[v];
    if (ext) ext.view(hb); else ({ home: hubHome, checks: viewChecks, styles: viewStyles, helper: viewHelper, timeline: viewTimeline, family: viewFamily, wizard: viewWizard, photo: viewPhoto, pdf: viewPdf }[v])();
    hb.scrollTop = 0;
  }
  X.openHub = openHub; X.hubView = () => hview; X.hubBody = hb;
  function hubHome() {
    const ch = runChecks(), bad = ch.filter(c => c.sev !== 'info').length;
    const tl = X.timeline.items, done = tl.filter(t => t.status === 'done').length;
    const m = measureData(), mDone = Object.keys(m.v || {}).filter(k => m.v[k]).length, mAll = ROOMS.length * 2 + 1;
    const votes = X.votes.items.length, comments = X.comments.items.length;
    const card = (v, ico, t, sub, prog) => `<button class="hub-card" data-v="${v}"><i>${ico}</i><b>${t}</b><small>${sub}</small>${prog != null ? `<span class="hub-bar"><span style="width:${Math.round(prog * 100)}%"></span></span>` : ''}</button>`;
    hb.innerHTML = `<div class="hub-grid">
      ${card('checks', bad ? '⚠️' : '✅', 'Checks', bad ? `${bad} thing${bad > 1 ? 's' : ''} to look at` : 'Everything fits')}
      ${card('timeline', '📅', 'Timeline and quotes', tl.length ? `${done} of ${tl.length} jobs done` : 'Plan the work and compare quotes', tl.length ? done / tl.length : null)}
      ${card('family', '👪', 'Family', `${votes} vote${votes === 1 ? '' : 's'} · ${comments} comment${comments === 1 ? '' : 's'}`)}
      ${card('styles', '🎨', 'Style presets', 'Restyle the whole flat in one tap')}
      ${card('helper', '💬', 'Helper', 'Ask about the flat, get layout ideas')}
      ${card('wizard', '📐', 'Measure on site', mDone ? `${mDone} of ${mAll} measured` : 'Walk through the flat with a tape measure', mDone / mAll)}
      ${card('photo', '📷', 'Photo match', 'Put a real photo over the 3D view')}
      ${card('pdf', '📄', 'Contractor pack', 'Plans, materials and electrics as a PDF')}
      ${(X.hubExtra || []).map(e => card(e.v, e.ico, e.t, e.sub(), e.prog ? e.prog() : null)).join('')}
    </div>`;
    hb.querySelectorAll('[data-v]').forEach(b => b.onclick = () => openHub(b.dataset.v));
  }
  function updBadge() { try { const n = runChecks().filter(c => c.sev === 'bad').length, e = hubBtn.querySelector('.ib-badge'); e.hidden = !n; e.textContent = n; } catch (e) {} }
  setInterval(updBadge, 4000);

  function viewChecks() {
    const list = runChecks(); showChecks(true, list);
    const order = { bad: 0, warn: 1, info: 2 }; list.sort((a, b) => order[a.sev] - order[b.sev]);
    hb.innerHTML = list.length ? `<p class="hub-lead">Things worth a second look. Tap one to see it in the model.</p><div class="chk-list">${list.map((c, i) => `<button class="chk ${c.sev}" data-i="${i}"><i>${c.ico}</i><span>${esc(c.text)}</span><b>📍</b></button>`).join('')}</div>
      <p class="hub-note">Clearances follow common Slovenian/European guidance (walkways 60 cm, toilet 20 cm at the side and 60 cm in front, no sockets within 60 cm of a shower or bath). They are reminders, not a building inspection.</p>`
      : `<div class="hub-empty"><i>✅</i><p>Nothing in the way. Doors open, pieces fit and the bathroom electrics keep their distance.</p></div>`;
    hb.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const c = list[+b.dataset.i]; X.close(hub); focusAt(c.x, c.z); if (c.ids[0]) FP.selectFurn(c.ids[0]); showChecks(true, [c]); setTimeout(() => showChecks(false), 6000); });
  }

  /* =====================================================================
     STYLE PRESETS
     ===================================================================== */
  const S = (o) => o;
  const STYLES = [
    S({ id: 'scandi', n: 'Scandinavian', ico: '🌲', sub: 'White walls, light oak, soft grey tiles', bed: '#f4f1ea', live: '#f7f6f2', kit: '#ffffff', bath: '#f2f2f0', woodF: ['builtin:planks', 240], tileF: ['builtin:concrete', 200], bathF: ['builtin:tile', 60], kTile: ['builtin:subway', 60, 0.6], bTile: ['builtin:wallTile', 30, 2.1], grout: '#d8d6d0', sw: ['#ffffff', '#e8e2d6', '#d9d4cc'] }),
    S({ id: 'warm', n: 'Warm minimal', ico: '🍂', sub: 'Sand and clay walls, herringbone, terrazzo', bed: '#e6c9a8', live: '#efe6d8', kit: '#f4f1ea', bath: '#e8e2d6', woodF: ['builtin:herring', 225], tileF: ['builtin:terrazzo', 100], bathF: ['builtin:terrazzo', 100], kTile: ['builtin:subway', 60, 0.6], bTile: ['builtin:subway', 60, 2.1], grout: '#cdbfa6', sw: ['#e6c9a8', '#d8b4a4', '#c9a98d'] }),
    S({ id: 'industrial', n: 'Industrial', ico: '🏭', sub: 'Grey and anthracite, microcement floors', bed: '#b9b6ae', live: '#d9d4cc', kit: '#d9d4cc', bath: '#b9b6ae', woodF: ['builtin:planks', 240], tileF: ['builtin:concrete', 200], bathF: ['builtin:concrete', 200], kTile: ['builtin:subway', 60, 0.6], bTile: ['builtin:tile', 60, 2.1], grout: '#4a4b4d', sw: ['#5f6b73', '#b9b6ae', '#2f3a40'] }),
    S({ id: 'medit', n: 'Mediterranean', ico: '🌊', sub: 'Chalky whites, blue accents, terracotta tones', bed: '#a8b8c4', live: '#f4f1ea', kit: '#ffffff', bath: '#ffffff', woodF: ['builtin:herring', 225], tileF: ['builtin:terrazzo', 100], bathF: ['builtin:terrazzoDark', 100], kTile: ['builtin:wallTile', 30, 0.6], bTile: ['builtin:wallTile', 30, 1.2], grout: '#f4f3ef', sw: ['#a8b8c4', '#f4f1ea', '#d8b4a4'] }),
    S({ id: 'green', n: 'Calm green', ico: '🌿', sub: 'Sage walls, oak and natural stone', bed: '#8d9a8a', live: '#e8e2d6', kit: '#f4f1ea', bath: '#e8e2d6', woodF: ['builtin:planks', 240], tileF: ['builtin:terrazzo', 100], bathF: ['builtin:tile', 60], kTile: ['builtin:subway', 60, 0.6], bTile: ['builtin:subway', 60, 2.1], grout: '#9a9893', sw: ['#8d9a8a', '#e8e2d6', '#b9b6ae'] }),
    S({ id: 'dark', n: 'Moody dark', ico: '🌙', sub: 'Deep slate walls, dark terrazzo, white tiles', bed: '#5f6b73', live: '#d9d4cc', kit: '#2f3a40', bath: '#f2f2f0', woodF: ['builtin:herring', 225], tileF: ['builtin:terrazzoDark', 100], bathF: ['builtin:terrazzoDark', 100], kTile: ['builtin:subway', 60, 0.6], bTile: ['builtin:subway', 60, 2.1], grout: '#4a4b4d', sw: ['#5f6b73', '#2f3a40', '#d9d4cc'] }),
  ];
  const roomKind = r => r.id === 6 ? 'bath' : r.id === 5 ? 'kit' : r.type === 'wood' ? 'bed' : 'live';
  function viewStyles() {
    hb.innerHTML = `<p class="hub-lead">Restyle every room in one tap. Your furniture stays. Don't like it? ↶ undoes it.</p><div class="sty-grid">${STYLES.map(s => `<button class="sty" data-s="${s.id}"><span class="sty-sw">${s.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${s.ico} ${s.n}</b><small>${s.sub}</small></button>`).join('')}</div>`;
    hb.querySelectorAll('[data-s]').forEach(b => b.onclick = () => applyStyle(STYLES.find(s => s.id === b.dataset.s)));
  }
  function applyStyle(s) {
    if (FP.blockedInView()) return;
    const rooms = JSON.parse(JSON.stringify(state.rooms));
    ROOMS.forEach(r => {
      const k = roomKind(r), st = rooms[r.id], f = k === 'bath' ? s.bathF : r.type === 'wood' ? s.woodF : s.tileF;
      st.floor = { kind: 'tex', src: f[0], sizeCm: f[1], rot: false, color: '#cccccc', tw: 0 };
      st.walls = st.walls.map(() => ({ kind: 'color', color: s[k], src: null, sizeCm: 60, rot: false }));
      const t = k === 'bath' ? s.bTile : k === 'kit' ? s.kTile : null;
      st.band = t ? { kind: 'tex', src: t[0], sizeCm: t[1], rot: false, color: '#f2f2f0', h: t[2], tw: 0 } : { ...st.band, h: 0, hs: undefined };
      if (k === 'kit' && t) st.band.h = 0.6;
    });
    FP.applyDesign({ ...FP.fullDesign(), rooms }); FP.save(); FP.toast(`${s.n} style applied. ↶ undoes it.`);
  }

  /* =====================================================================
     HELPER: questions about the flat, and layout ideas
     ===================================================================== */
  const chat = [];
  function viewHelper() {
    hb.innerHTML = `<div class="hlp"><div class="hlp-log" id="hlpLog"></div>
      <div class="hlp-sugg">${['How big is the living room?', 'How much paint do I need?', 'How many boxes of tiles for the bathroom?', 'What is the total budget?', 'What should we do next?', 'Suggest a layout for Bedroom A'].map(q => `<button>${q}</button>`).join('')}</div>
      <form class="hlp-in" id="hlpForm"><input placeholder="Ask about the flat…" aria-label="Your question"><button class="pill">Ask</button></form></div>`;
    const log = $('hlpLog'), paint = () => { log.innerHTML = chat.length ? chat.map(m => `<div class="msg ${m.me ? 'me' : ''}">${m.html || esc(m.text)}</div>`).join('') : '<div class="msg">Hi! I know every measurement in this plan. Ask me about sizes, paint, tiles, budget, the timeline or what is still to check, or ask for a layout idea for a room.</div>'; log.scrollTop = log.scrollHeight;
      log.querySelectorAll('[data-lay]').forEach(b => b.onclick = () => { const [rid, i] = b.dataset.lay.split(':'); applyLayout(+rid, +i); }); };
    paint();
    const ask = async q => { chat.push({ me: true, text: q }); paint(); const a = await answer(q); chat.push(a); paint(); };
    hb.querySelector('.hlp-sugg').onclick = e => { const b = e.target.closest('button'); if (b) ask(b.textContent); };
    $('hlpForm').onsubmit = e => { e.preventDefault(); const i = e.target.querySelector('input'), q = i.value.trim(); if (q) { i.value = ''; ask(q); } };
  }
  const findRoom = q => { const s = q.toLowerCase(); return ROOMS.find(r => s.includes(r.name.toLowerCase())) || ROOMS.find(r => r.name.toLowerCase().split(/[ ()]+/).filter(w => w.length > 3 && !['room', 'hall'].includes(w)).some(w => s.includes(w))) || (/(living|dnevn)/.test(s) && FP.roomById(4)) || (/(kitchen|kuhinj)/.test(s) && FP.roomById(5)) || (/(bath|kopal)/.test(s) && FP.roomById(6)) || (/(hall|hodnik)/.test(s) && FP.roomById(9)) || null; };
  async function answer(q) {
    const s = q.toLowerCase(), r = findRoom(q), k = 1 + state.cost.waste / 100;
    try {
      if (/layout|arrange|razpored|where (should|to) put|ideas?/.test(s)) {
        const room = r || FP.roomById(FP.sel.room); const lays = layoutsFor(room);
        if (!lays.length) return { text: `I don't have layout ideas for ${room.name} yet. Try a bedroom or the living room.` };
        return { html: `Here ${lays.length > 1 ? 'are a few ideas' : 'is an idea'} for <b>${esc(room.name)}</b>, checked for clearances:<div class="lay-list">${lays.map((l, i) => `<button class="pill" data-lay="${room.id}:${i}">${esc(l.name)}${l.issues ? ` · ${l.issues} warning${l.issues > 1 ? 's' : ''}` : ' · ✅'}</button>`).join('')}</div><small>Trying one replaces the beds, sofas, wardrobes, desks and tables in that room. ↶ undoes it.</small>` };
      }
      if (/paint|barv|litr/.test(s)) {
        const rs = r ? [r] : ROOMS; const m2 = rs.reduce((a, x) => a + FP.roomAreas(x).paint, 0);
        return { text: `${r ? r.name : 'The whole flat'} has about ${m2.toFixed(1)} m² of walls and ceiling to paint. With two coats at about 10 m² per litre that is ${Math.ceil(m2 * 2 / 10)} L of paint.` };
      }
      if (/tile|plošč|box|škatl/.test(s)) {
        const rs = r ? [r] : ROOMS; let out = [];
        rs.forEach(x => { const a = FP.roomAreas(x), p = (state.prod[x.id] || {}); if (a.tile > 0.05) { const m = a.tile * k, box = p.band && p.band.box; out.push(`${x.name}: ${m.toFixed(1)} m² of wall tiles${box ? ` = ${Math.ceil(m / box)} boxes of ${box} m²` : ''}`); }
          if (x.type === 'tile' || x.id === 6) { const fm = a.floor * k, fb = p.floor && p.floor.box; out.push(`${x.name}: ${fm.toFixed(1)} m² of floor${fb ? ` = ${Math.ceil(fm / fb)} boxes` : ''}`); } });
        return { text: out.length ? out.join('. ') + `. That includes ${state.cost.waste}% extra for cuts. Pick a tile from Keramika Outlet to get the box count.` : 'No wall tiles are planned yet. Use 🎨 Paint → Wall tiles.' };
      }
      if (/budget|cost|price|€|euro|koliko stane|total/.test(s)) {
        FP.renderCost(); const t = document.querySelector('#costTable .tot'); return { text: (t ? t.textContent : 'See 💰 Budget') + '. Open 💰 Budget for the breakdown and to put in real prices.' };
      }
      if (/next|todo|to do|naslednj/.test(s)) {
        const nx = X.timeline.items.filter(t => t.status !== 'done').sort((a, b) => (a.start || '').localeCompare(b.start || ''))[0];
        const ch = runChecks().filter(c => c.sev === 'bad');
        const notes = state.notes.filter(n => !n.done && n.text).slice(0, 3).map(n => n.text);
        return { text: [nx ? `Next job on the timeline: ${nx.name}${nx.start ? ' from ' + nx.start : ''}.` : 'Nothing is on the timeline yet: 🗂️ Project → Timeline can start you with a typical renovation plan.', ch.length ? `${ch.length} problem${ch.length > 1 ? 's' : ''} in the checks, for example: ${ch[0].text}` : 'The checks are all clear.', notes.length ? 'Open notes: ' + notes.join('; ') + '.' : ''].filter(Boolean).join(' ') };
      }
      if (/socket|vtičnic|switch|stikal/.test(s)) {
        const rs = r ? [r] : ROOMS; return { text: rs.map(x => `${x.name}: ${state.fix.filter(f => (f.t === 'socket' || f.t === 'socket2') && FP.fixRoom(f) === x.id).length} sockets, ${state.fix.filter(f => f.t === 'switch' && FP.fixRoom(f) === x.id).length} switches`).join('. ') + '.' };
      }
      if (/ceiling|strop|height|visok/.test(s) && !r) return { text: `The ceiling is ${Math.round(state.H * 100)} cm high in the model. Change it in 📋 Details → Model, or measure it with 📐 Measure on site.` };
      if (r || /big|size|area|m²|m2|wide|velik|širok/.test(s)) {
        const x = r || FP.roomById(FP.sel.room), ir = FP.interior(x), a = FP.roomAreas(x);
        return { text: `${x.name} is ${Math.round((ir.x1 - ir.x0) * 100)} × ${Math.round((ir.z1 - ir.z0) * 100)} cm inside, ${a.floor.toFixed(1)} m² of floor, with ${state.furn.filter(f => FP.roomAtPoint(f.x, f.z) === x.id).length} pieces of furniture in it.` };
      }
      if (/check|problem|issue|fit/.test(s)) { const ch = runChecks(); return { text: ch.length ? `${ch.length} thing${ch.length > 1 ? 's' : ''} to look at. The first: ${ch[0].text} Open 🗂️ Project → Checks to see them all.` : 'Everything fits and every door opens.' }; }
    } catch (e) {}
    // anything else goes to the smart helper on the server, when it is switched on there
    try { const a = await X.call({ action: 'ask', question: q, plan: planSummary() }); if (a && a.answer) return { text: a.answer }; } catch (e) {
      if (!/not.configured|not switched on/i.test(e.message)) return { text: 'I could not reach the server for that one: ' + e.message };
    }
    return { text: 'I can answer questions about room sizes, paint, tiles, sockets, the budget, the timeline, the checks and layout ideas. For free-form questions, add an Anthropic API key to the family server (see the README) and I will answer anything about the plan.' };
  }
  function planSummary() {
    return { ceiling_cm: Math.round(state.H * 100), rooms: ROOMS.map(r => { const ir = FP.interior(r), a = FP.roomAreas(r); return { name: r.name, inside_cm: [Math.round((ir.x1 - ir.x0) * 100), Math.round((ir.z1 - ir.z0) * 100)], floor_m2: +a.floor.toFixed(1), paint_m2: +a.paint.toFixed(1), tiles_m2: +a.tile.toFixed(1),
      furniture: state.furn.filter(f => FP.roomAtPoint(f.x, f.z) === r.id).map(f => X.nameOf(f)) }; }), checks: runChecks().map(c => c.text).slice(0, 20), timeline: X.timeline.items.map(t => ({ job: t.name, start: t.start, days: t.days, status: t.status })) };
  }
  // layout ideas: furniture sets placed against walls, then scored with the checks
  function layoutsFor(r) {
    const k = roomKind(r), ir = FP.interior(r), W = ir.x1 - ir.x0, D = ir.z1 - ir.z0, cx = (ir.x0 + ir.x1) / 2, cz = (ir.z0 + ir.z1) / 2;
    const sets = [];
    const wallsFree = [0, 1, 2, 3]; // north, east, south, west (snapFurn order)
    if (k === 'bed') {
      const bed = Math.min(W, D) >= 2.6 ? 'bed2' : 'bed1';
      wallsFree.forEach(side => sets.push({ name: `Bed against the ${['top', 'right', 'bottom', 'left'][side]} wall`, items: [{ type: bed, side, along: 0.5 }, { type: 'ward', side: (side + 1) % 4, along: 0.25 }, { type: 'desk', side: (side + 3) % 4, along: 0.7 }] }));
    }
    if (k === 'live' && r.id === 4) wallsFree.forEach(side => sets.push({ name: `Sofa on the ${['top', 'right', 'bottom', 'left'][side]} wall, TV opposite`, items: [{ type: 'sofa', side, along: 0.5 }, { type: 'tv', side: (side + 2) % 4, along: 0.5 }, { type: 'rug', center: true }, { type: 'table', side: (side + 1) % 4, along: 0.5, off: 0.5 }] }));
    const MOVE = ['bed2', 'bed1', 'ward', 'desk', 'sofa', 'tv', 'rug', 'table'];
    const results = sets.map(set => {
      const placed = set.items.map((it, i) => {
        const f = { id: 'lay' + i, type: it.type, x: cx, z: cz, rot: 0 };
        if (it.center) return f;
        const along = it.along ?? 0.5;
        if (it.side % 2 === 0) f.x = ir.x0 + W * along; else f.z = ir.z0 + D * along;
        FP.snapFurn(f, it.side);
        if (it.off) { const n = [[0, 1], [-1, 0], [0, -1], [1, 0]][it.side]; f.x += n[0] * it.off; f.z += n[1] * it.off; }
        return f;
      });
      const keep = state.furn.filter(f => !(MOVE.includes(f.type) && FP.roomAtPoint(f.x, f.z) === r.id));
      const saved = state.furn; state.furn = [...keep, ...placed];
      const issues = runChecks().filter(c => c.sev !== 'info' && c.ids.some(id => id.startsWith('lay'))).length;
      state.furn = saved;
      return { name: set.name, placed, issues };
    });
    results.sort((a, b) => a.issues - b.issues);
    layoutCache[r.id] = results.slice(0, 3); return layoutCache[r.id];
  }
  const layoutCache = {};
  function applyLayout(rid, i) {
    const l = (layoutCache[rid] || [])[i]; if (!l || FP.blockedInView()) return;
    const MOVE = ['bed2', 'bed1', 'ward', 'desk', 'sofa', 'tv', 'rug', 'table'];
    state.furn = state.furn.filter(f => !(MOVE.includes(f.type) && FP.roomAtPoint(f.x, f.z) === rid)).concat(l.placed.map(f => ({ ...f, id: 'f' + X.uid() })));
    FP.buildFurniture(); FP.save(); X.close(hub); const r = FP.roomById(rid); focusAt(r.x + r.w / 2, r.z + r.d / 2); FP.toast(`Layout applied in ${r.name}. ↶ undoes it.`);
  }

  /* =====================================================================
     TIMELINE AND QUOTES (shared with the family)
     ===================================================================== */
  X.timeline = X.sharedList('timeline', () => { if (!hub.hidden && hview === 'timeline') viewTimeline(); if (FP.slot === 'budget') FP.renderCost(); });
  const TEMPLATE = [['📐 Final measurements and plan', 2], ['🔨 Demolition and clearing', 4], ['⚡ Electrics: new cables and boxes', 5], ['🚰 Plumbing: water and drains', 4], ['🧱 Plastering and wall repairs', 6], ['🪣 Floor levelling (screed)', 5], ['🛁 Bathroom waterproofing and tiling', 7], ['🍳 Kitchen wall tiles', 2], ['🪵 Floors', 5], ['🎨 Painting', 5], ['🚪 Interior doors', 2], ['🍳 Kitchen installation', 3], ['🚽 Bathroom fittings', 2], ['💡 Electrics: sockets, switches, lights', 2], ['🧹 Cleaning and moving in', 2]];
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const today = () => new Date().toISOString().slice(0, 10);
  let editT = null;
  function viewTimeline() {
    const items = [...X.timeline.items].sort((a, b) => (a.start || '9').localeCompare(b.start || '9') || (a.order || 0) - (b.order || 0));
    if (!items.length) {
      hb.innerHTML = `<div class="hub-empty"><i>📅</i><p>Plan the renovation job by job, with dates, who does it, and quotes from contractors. Everyone in the family sees the same plan.</p>
        <div class="row2"><button class="pill big" id="tlTpl">✨ Start with a typical renovation plan</button><button class="pill big ghost" id="tlAdd0">＋ Add a job</button></div></div>`;
      $('tlTpl').onclick = () => { let d = today(); TEMPLATE.forEach(([n, days], i) => { X.timeline.put({ id: 't' + X.uid() + i, name: n, start: d, days, status: 'todo', who: '', quotes: [], order: i }); d = addDays(d, days); }); };
      $('tlAdd0').onclick = () => { const t = { id: 't' + X.uid(), name: 'New job', start: today(), days: 3, status: 'todo', who: '', quotes: [] }; X.timeline.put(t); editT = t.id; };
      return;
    }
    const starts = items.filter(t => t.start).map(t => t.start), first = starts.sort()[0] || today();
    const end = items.reduce((m, t) => t.start ? (addDays(t.start, +t.days || 1) > m ? addDays(t.start, +t.days || 1) : m) : m, first);
    const span = Math.max(7, (new Date(end) - new Date(first)) / 864e5), pos = iso => ((new Date(iso) - new Date(first)) / 864e5) / span * 100;
    const done = items.filter(t => t.status === 'done').length;
    const chosen = items.reduce((a, t) => a + (+(((t.quotes || []).find(q => q.chosen)) || {}).amount || 0), 0);
    hb.innerHTML = `<div class="tl-sum"><span>✅ ${done}/${items.length} done</span><span>📆 ${first} → ${end}</span><span>💶 chosen quotes ${X.eur(chosen)}</span><button class="pill ghost" data-gantt>📊 Chart view</button><button class="pill" id="tlAdd">＋ Add a job</button></div>
      <div class="tl-gantt">${items.map(t => `<div class="tl-row ${t.status}" data-id="${t.id}"><button class="tl-name" data-ed="${t.id}"><b>${esc(t.name)}</b><small>${t.who ? esc(t.who) + ' · ' : ''}${t.days || 1} day${(t.days || 1) > 1 ? 's' : ''}${(t.quotes || []).length ? ` · ${(t.quotes || []).length} quote${(t.quotes || []).length > 1 ? 's' : ''}` : ''}</small></button><div class="tl-track">${today() >= first && today() <= end ? `<i class="tl-tod" style="left:${pos(today())}%"></i>` : ''}${t.start ? `<span class="tl-bar" style="left:${pos(t.start)}%;width:${Math.max(1.5, (+t.days || 1) / span * 100)}%"></span>` : ''}</div><button class="tl-st" data-st="${t.id}" title="Change status">${{ todo: '⬜', doing: '🔨', done: '✅' }[t.status || 'todo']}</button></div>${editT === t.id ? editor(t) : ''}`).join('')}</div>`;
    $('tlAdd').onclick = () => { const t = { id: 't' + X.uid(), name: 'New job', start: end, days: 3, status: 'todo', who: '', quotes: [] }; editT = t.id; X.timeline.put(t); };
    hb.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { editT = editT === b.dataset.ed ? null : b.dataset.ed; viewTimeline(); });
    hb.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const t = X.timeline.items.find(x => x.id === b.dataset.st); t.status = { todo: 'doing', doing: 'done', done: 'todo' }[t.status || 'todo']; X.timeline.put({ ...t }); });
    const ed = hb.querySelector('.tl-ed'); if (ed) wireEditor(ed);
  }
  function editor(t) {
    return `<div class="tl-ed" data-id="${t.id}"><div class="ic-grid"><label class="wide">Job<input data-f="name" value="${esc(t.name)}"></label><label>Start<input type="date" data-f="start" value="${t.start || ''}"></label><label>Days<input type="number" data-f="days" min="1" value="${t.days || 1}"></label><label class="wide">Who does it<input data-f="who" value="${esc(t.who || '')}" placeholder="name, company or one of us"></label></div>
      <h4>Quotes</h4>${(t.quotes || []).map(q => `<div class="tl-q${q.chosen ? ' on' : ''}" data-q="${q.id}"><input data-qf="from" value="${esc(q.from || '')}" placeholder="company"><input type="number" data-qf="amount" value="${q.amount ?? ''}" placeholder="€" min="0"><input data-qf="note" value="${esc(q.note || '')}" placeholder="note or link"><button data-qa="pick" title="Choose this quote">${q.chosen ? '⭐' : '☆'}</button><button data-qa="del" title="Remove">✕</button></div>`).join('') || '<p class="hub-note">No quotes yet.</p>'}
      <div class="row2"><button class="pill" data-ta="addq">＋ Add a quote</button><button class="pill ghost" data-ta="del">🗑 Delete this job</button></div><p class="hub-note">⭐ the quote you go with: it is added to 💰 Budget.</p></div>`;
  }
  function wireEditor(ed) {
    const t = () => ({ ...X.timeline.items.find(x => x.id === ed.dataset.id) });
    ed.addEventListener('change', e => {
      const o = t(); if (e.target.dataset.f) { o[e.target.dataset.f] = e.target.dataset.f === 'days' ? Math.max(1, +e.target.value || 1) : e.target.value; }
      const qr = e.target.closest('[data-q]'); if (qr && e.target.dataset.qf) { o.quotes = (o.quotes || []).map(q => q.id === qr.dataset.q ? { ...q, [e.target.dataset.qf]: e.target.dataset.qf === 'amount' ? (e.target.value === '' ? null : +e.target.value) : e.target.value } : q); }
      X.timeline.put(o);
    });
    ed.addEventListener('click', e => {
      const b = e.target.closest('[data-qa],[data-ta]'); if (!b) return; const o = t();
      if (b.dataset.ta === 'addq') { o.quotes = [...(o.quotes || []), { id: 'q' + X.uid(), from: '', amount: null, note: '', by: X.me() }]; X.timeline.put(o); }
      if (b.dataset.ta === 'del') { if (b.dataset.armed) { X.timeline.remove(o.id); editT = null; } else { b.dataset.armed = 1; b.textContent = '❗ Tap again to delete'; } }
      const qr = b.closest('[data-q]');
      if (qr && b.dataset.qa === 'pick') { o.quotes = o.quotes.map(q => ({ ...q, chosen: q.id === qr.dataset.q ? !q.chosen : false })); X.timeline.put(o); }
      if (qr && b.dataset.qa === 'del') { o.quotes = o.quotes.filter(q => q.id !== qr.dataset.q); X.timeline.put(o); }
    });
  }

  /* =====================================================================
     FAMILY VOTES AND COMMENTS
     ===================================================================== */
  X.votes = X.sharedList('votes', () => { if (!hub.hidden && hview === 'family') viewFamily(); });
  X.comments = X.sharedList('comments', () => { if (!hub.hidden && hview === 'family') viewFamily(); });
  const VOTE = [['love', '😍'], ['like', '👍'], ['maybe', '🤔'], ['no', '👎']];
  function viewFamily() {
    const mine = FP.designs.filter(d => d.shared).map(d => ({ id: d.id, name: d.name, by: X.me(), mine: true }));
    const others = FP.sharedList.filter(s => !mine.some(m => m.id === s.id)).map(s => ({ id: s.id, name: s.name, by: s.by, mine: false }));
    const list = [...mine, ...others];
    if (!list.length) { hb.innerHTML = `<div class="hub-empty"><i>👪</i><p>Share a design with the family (💾 Designs → 👪) and everyone can vote and comment on it here.</p></div>`; return; }
    hb.innerHTML = `<p class="hub-lead">Vote for the designs you like and talk about them. Everyone sees the same thing.</p>${list.map(d => {
      const vs = X.votes.items.filter(v => v.design === d.id), my = vs.find(v => v.by === X.me());
      const cs = X.comments.items.filter(c => c.design === d.id).sort((a, b) => a.at - b.at);
      return `<div class="fam" data-d="${esc(d.id)}"><div class="fam-h"><b>${esc(d.name)}</b><small>by ${esc(d.by || 'someone')}</small>${d.mine ? '' : '<button class="pill" data-view>👀 View</button>'}</div>
        <div class="fam-votes">${VOTE.map(([k, e]) => { const n = vs.filter(v => v.vote === k); return `<button data-vote="${k}" class="${my && my.vote === k ? 'on' : ''}" title="${n.map(v => v.by).join(', ')}">${e} <b>${n.length || ''}</b></button>`; }).join('')}<span class="fam-who">${vs.map(v => `${esc(v.by)} ${(VOTE.find(x => x[0] === v.vote) || ['', ''])[1]}`).join(' · ')}</span></div>
        <div class="fam-cs">${cs.map(c => `<div class="fam-c"><b>${esc(c.by)}</b> ${esc(c.text)} <small>${new Date(c.at).toLocaleString('sl-SI', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</small>${c.by === X.me() ? `<button data-delc="${c.id}" aria-label="Delete">✕</button>` : ''}</div>`).join('')}</div>
        <form class="fam-in"><input placeholder="Write a comment…" aria-label="Comment"><button class="pill">Send</button></form></div>`; }).join('')}`;
    hb.querySelectorAll('.fam').forEach(box => {
      const id = box.dataset.d;
      box.querySelectorAll('[data-vote]').forEach(b => b.onclick = () => { const vid = id + '~' + X.me(), ex = X.votes.items.find(v => v.id === vid); if (ex && ex.vote === b.dataset.vote) X.votes.remove(vid); else X.votes.put({ id: vid, design: id, by: X.me(), vote: b.dataset.vote }); });
      box.querySelector('form').onsubmit = e => { e.preventDefault(); const i = e.target.querySelector('input'), t = i.value.trim(); if (!t) return; X.comments.put({ id: 'c' + X.uid(), design: id, by: X.me(), text: t.slice(0, 1000), at: Date.now() }); i.value = ''; };
      box.querySelectorAll('[data-delc]').forEach(b => b.onclick = () => X.comments.remove(b.dataset.delc));
      const v = box.querySelector('[data-view]'); if (v) v.onclick = () => { const s = FP.sharedList.find(x => x.id === id); if (s) { X.close(hub); FP.viewShared(s); } };
    });
  }

  /* =====================================================================
     MEASURE ON SITE (works on the phone in the web version; results sync)
     ===================================================================== */
  X.measureData = () => measureData();
  X.measure = X.sharedList('measure', () => { if (!hub.hidden && hview === 'wizard') viewWizard(); });
  const measureData = () => X.measure.items.find(m => m.id === 'site') || { id: 'site', v: {} };
  let wStep = 0;
  const steps = () => [{ k: 'ceiling', n: 'Ceiling height', hint: 'Floor to ceiling, in the middle of the living room.', plan: state.H }, ...ROOMS.flatMap(r => { const ir = FP.interior(r); return [
    { k: `r${r.id}w`, n: `${r.name}: width`, hint: 'Inside, wall to wall, left to right on the plan (west → east). Measure at about 1 m height.', plan: ir.x1 - ir.x0, room: r.id, dim: 'w' },
    { k: `r${r.id}d`, n: `${r.name}: depth`, hint: 'Inside, wall to wall, top to bottom on the plan (north → south).', plan: ir.z1 - ir.z0, room: r.id, dim: 'd' }]; })];
  function viewWizard() {
    const st = steps(), m = measureData(), v = m.v || {}; wStep = Math.min(wStep, st.length - 1); const s = st[wStep];
    const done = st.filter(x => v[x.k]).length, diff = v[s.k] ? v[s.k] / 100 - s.plan : null;
    hb.innerHTML = `<div class="wz"><div class="hub-bar big"><span style="width:${done / st.length * 100}%"></span></div><p class="hub-note">${done} of ${st.length} measured · step ${wStep + 1}</p>
      <h3>${esc(s.n)}</h3><p class="wz-hint">${esc(s.hint)}</p><p class="wz-plan">The plan says <b>${Math.round(s.plan * 100)} cm</b>.</p>
      <div class="wz-in"><input type="number" inputmode="decimal" id="wzVal" value="${v[s.k] || ''}" placeholder="measured" min="20" max="2000" step="0.5" aria-label="Measured, in cm"><span>cm</span></div>
      ${X.wizExtra ? X.wizExtra(s.k, m) : ''}
      ${diff != null ? `<p class="wz-diff ${Math.abs(diff) > 0.03 ? 'big' : ''}">${Math.abs(diff) < 0.005 ? '✅ Matches the plan' : `${diff > 0 ? '+' : '−'}${Math.abs(Math.round(diff * 1000) / 10)} cm compared to the plan`}</p>` : ''}
      <div class="row2"><button class="pill big ghost" id="wzPrev" ${wStep ? '' : 'disabled'}>‹ Back</button><button class="pill big" id="wzNext">${wStep < st.length - 1 ? 'Next ›' : 'Done'}</button></div>
      <details class="wz-all"><summary>All measurements</summary><table class="sh-specs">${st.map((x, i) => `<tr data-i="${i}"><th>${esc(x.n)}</th><td>${Math.round(x.plan * 100)}</td><td>${v[x.k] ? v[x.k] : '—'}</td></tr>`).join('')}</table></details>
      <div class="row2"><button class="pill big gold" id="wzApply" ${done ? '' : 'disabled'}>📐 Fix the model to these measurements</button></div>
      <p class="hub-note">Measurements are saved on the family server, so you can measure on a phone at the flat and apply them at home. Outside walls stay; inside walls move to match.</p></div>`;
    const save = () => { const val = +$('wzVal').value; const o = { ...measureData(), v: { ...(measureData().v || {}) } }; if (val) o.v[s.k] = val; else delete o.v[s.k]; X.measure.put(o); };
    $('wzVal').onchange = save; $('wzVal').onkeydown = e => { if (e.key === 'Enter') $('wzNext').click(); };
    $('wzPrev').onclick = () => { save(); wStep--; viewWizard(); }; $('wzNext').onclick = () => { save(); if (wStep < st.length - 1) { wStep++; viewWizard(); setTimeout(() => { const i = $('wzVal'); if (i) i.focus(); }, 50); } else viewWizard(); };
    hb.querySelectorAll('.wz-all tr').forEach(tr => tr.onclick = () => { wStep = +tr.dataset.i; viewWizard(); });
    if (X.wizWire) X.wizWire(hb, s.k, () => viewWizard());
    $('wzApply').onclick = applyMeasures;
  }
  function applyMeasures() {
    if (FP.blockedInView()) return;
    const v = measureData().v || {}, log = [];
    if (v.ceiling) { state.H = v.ceiling / 100; $('ceil').value = state.H.toFixed(2); $('ceil').dispatchEvent(new Event('change')); log.push(`ceiling ${v.ceiling} cm`); }
    const card = document.getElementById('buildCard');
    ROOMS.forEach(r => ['w', 'd'].forEach(dim => {
      const val = v[`r${r.id}${dim}`]; if (!val) return;
      FP.setSlot('build'); X.buildClick({ point: new THREE.Vector3(r.x + r.w / 2, 0, r.z + r.d / 2) }, { room: r.id, side: -1 });
      const inp = card && card.querySelector(`[data-k="r${dim}"]`); if (inp && !inp.disabled) { inp.value = val; inp.dispatchEvent(new Event('change', { bubbles: true })); log.push(`${r.name} ${dim === 'w' ? 'width' : 'depth'}`); }
    }));
    FP.setSlot('explore'); FP.save(); X.close(hub); FP.toast(log.length ? `Model updated: ${log.length} measurement${log.length > 1 ? 's' : ''} applied. ↶ undoes it.` : 'Nothing to apply yet.');
  }

  /* =====================================================================
     PHOTO MATCH
     ===================================================================== */
  const ph = X.el(`<div class="phm" hidden><img alt=""><div class="phm-bar"><b>📷 Photo match</b><label>See-through <input type="range" min="0" max="100" value="50" data-p="op"></label><label>Lens <input type="range" min="25" max="100" value="${Math.round(FP.camera.fov)}" data-p="fov"></label><button class="pill" data-p="flip">⇋</button><button class="pill" data-p="off">✕ Done</button></div></div>`);
  document.getElementById('stage').appendChild(ph);
  const phImg = ph.querySelector('img'); let fov0 = FP.camera.fov;
  ph.addEventListener('input', e => { if (e.target.dataset.p === 'op') phImg.style.opacity = e.target.value / 100; if (e.target.dataset.p === 'fov') { FP.camera.fov = +e.target.value; FP.camera.updateProjectionMatrix(); FP.invalidate(2); } });
  ph.addEventListener('click', e => { const p = e.target.dataset.p; if (p === 'flip') phImg.classList.toggle('flip'); if (p === 'off') { ph.hidden = true; FP.camera.fov = fov0; FP.camera.updateProjectionMatrix(); FP.invalidate(2); } });
  function viewPhoto() {
    hb.innerHTML = `<div class="hub-empty"><i>📷</i><p>Pick a photo you took in the flat. It lies over the 3D view, half see-through. Walk to where you stood, turn until the edges line up, and you see your plans inside the real room.</p><label class="pill big">Choose a photo<input type="file" accept="image/*" id="phFile" hidden></label></div>`;
    $('phFile').onchange = e => { const f = e.target.files[0]; if (!f) return; phImg.src = URL.createObjectURL(f); phImg.style.opacity = .5; fov0 = FP.camera.fov; ph.hidden = false; X.close(hub); FP.setView('walk'); FP.toast('Walk and turn until the photo lines up. "Lens" matches your phone\u2019s zoom.'); };
  }

  /* =====================================================================
     AR ON THE PHONE
     ===================================================================== */
  const ar = X.overlay('arView', '📱 See it in your room');
  let mvLoaded = null;
  X.showAR = async f => {
    const b = ar.querySelector('.gx-body'); X.open(ar); b.innerHTML = '<div class="sh-busy"><div class="sh-spin"></div><p>Preparing the 3D model…</p></div>';
    mvLoaded = mvLoaded || import('https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js').catch(e => { mvLoaded = null; throw e; });
    try {
      await mvLoaded;
      let src = f.glb;
      if (!src) { // furniture drawn by the planner: export it as a 3D file
        const g = FP.furnG.children.find(c => c.userData.furnId === f.id); if (!g) throw new Error('Piece not found');
        const copy = g.clone(true); copy.position.set(0, 0, 0); copy.rotation.set(0, 0, 0); copy.scale.set(1, 1, 1);
        const glb = await new GLTFExporter().parseAsync(copy, { binary: true }); src = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
      }
      const phone = matchMedia('(pointer: coarse)').matches && !window.flatDesktop;
      b.innerHTML = `<model-viewer src="${esc(src)}" ar ar-modes="webxr scene-viewer quick-look" ar-scale="fixed" camera-controls auto-rotate shadow-intensity="1" style="width:100%;height:min(60vh,520px);background:#0e1621;border-radius:14px" alt="${esc(X.nameOf(f))}">
        <button slot="ar-button" class="pill big gold" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%)">📱 Put it in my room</button></model-viewer>
        <p class="hub-note">${phone ? 'Tap “Put it in my room”, point the phone at the floor, and the piece appears at its real size.' : 'AR works on a phone: open the web version (' + esc(location.origin.startsWith('http') ? location.origin + location.pathname.replace(/[^/]*$/, '') : 'badabingbu.github.io/flat-planner') + ') on your phone, tap the piece and press 📱 AR. Here you can turn it around.'}</p>`;
    } catch (e) { b.innerHTML = `<p class="sh-err">😕 Could not open the 3D viewer: ${esc(e.message)}</p>`; }
  };

  /* =====================================================================
     CONTRACTOR PACK (PDF)
     ===================================================================== */
  function viewPdf() {
    hb.innerHTML = `<div class="hub-empty"><i>📄</i><p>One document for builders, tilers and electricians: floor plan with inside sizes, every room's floor, paint and tiles, the electrical plan with circuits, furniture, the shopping list, budget, timeline and open notes.</p>
      <label class="tchk"><input type="checkbox" id="pdfShot" checked> Include a picture of the current 3D view</label>
      <div class="row2"><button class="pill big gold" id="pdfGo">📄 Make the PDF</button></div></div>`;
    $('pdfGo').onclick = async () => { $('pdfGo').disabled = true; $('pdfGo').textContent = 'Making…'; try { await makePdf($('pdfShot').checked); } catch (e) { FP.toast('Could not make the PDF: ' + e.message); } $('pdfGo').disabled = false; $('pdfGo').textContent = '📄 Make the PDF'; };
  }
  function planImage() {
    const PL = FP.PLAN, S = 70, pad = 40, c = document.createElement('canvas'); c.width = PL.width * S + pad * 2; c.height = PL.depth * S + pad * 2; const g = c.getContext('2d');
    const X0 = x => pad + x * S, Z0 = z => pad + z * S;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    ROOMS.forEach(r => { const ir = FP.interior(r); g.fillStyle = '#f6f4ef'; g.fillRect(X0(ir.x0), Z0(ir.z0), (ir.x1 - ir.x0) * S, (ir.z1 - ir.z0) * S); });
    g.fillStyle = '#3a3f44';
    ROOMS.forEach(r => FP.edgesOf(r).forEach(e => { const T = FP.wallT(e.line, e.at); if (e.line === 'z') g.fillRect(X0(r.x), Z0(e.at + (e.n[1] > 0 ? 0 : -T)), r.w * S, T * S); else g.fillRect(X0(e.at + (e.n[0] > 0 ? 0 : -T)), Z0(r.z), T * S, r.d * S); }));
    (state.removed || []).forEach(q => { g.fillStyle = '#f6f4ef'; const T = 0.16; if (q.line === 'z') g.fillRect(X0(q.a), Z0(q.at - T / 2), (q.b - q.a) * S, T * S); else g.fillRect(X0(q.at - T / 2), Z0(q.a), T * S, (q.b - q.a) * S); });
    OPENINGS.forEach(o => { if (o.closed) return; const T = FP.wallT(o.line, o.at) * 2 + 0.02; g.fillStyle = o.type === 'window' ? '#9fd0f0' : '#fff'; if (o.line === 'z') g.fillRect(X0(o.c - o.w / 2), Z0(o.at - T / 2), o.w * S, T * S); else g.fillRect(X0(o.at - T / 2), Z0(o.c - o.w / 2), T * S, o.w * S); });
    ((state.geo && state.geo.walls) || []).forEach(w => { g.strokeStyle = '#3a3f44'; g.lineWidth = (w.t || .1) * S; g.beginPath(); g.moveTo(X0(w.x1), Z0(w.z1)); g.lineTo(X0(w.x2), Z0(w.z2)); g.stroke(); });
    state.furn.forEach(f => { const p = X.foot(f); g.strokeStyle = '#c2702d'; g.lineWidth = 1.5; g.setLineDash(X.flat(f) ? [4, 3] : []); g.strokeRect(X0(p.x0), Z0(p.z0), (p.x1 - p.x0) * S, (p.z1 - p.z0) * S); g.setLineDash([]); });
    g.textAlign = 'center';
    ROOMS.forEach(r => { const ir = FP.interior(r), cx = X0((ir.x0 + ir.x1) / 2), cz = Z0((ir.z0 + ir.z1) / 2);
      g.fillStyle = '#1b2227'; g.font = '600 15px sans-serif'; g.fillText(rname(r), cx, cz - 8); g.font = '13px sans-serif'; g.fillStyle = '#555';
      g.fillText(`${Math.round((ir.x1 - ir.x0) * 100)} × ${Math.round((ir.z1 - ir.z0) * 100)} cm · ${FP.roomAreas(r).floor.toFixed(1)} m²`, cx, cz + 10); });
    g.fillStyle = '#1b2227'; g.font = '12px sans-serif'; g.textAlign = 'left'; g.fillText('N ↑   1 m = ' + S + ' px · orange: furniture', pad, c.height - 12);
    return c.toDataURL('image/png');
  }
  const surfName = (s, p) => p && p.name ? p.name : s.kind === 'color' ? `paint ${s.color}` : s.src && s.src.startsWith('builtin:') ? ({ 'builtin:herring': 'herringbone parquet', 'builtin:planks': 'oak planks', 'builtin:terrazzo': 'terrazzo', 'builtin:terrazzoDark': 'dark terrazzo', 'builtin:tile': 'grey tiles', 'builtin:concrete': 'microcement', 'builtin:wallTile': 'white square tiles', 'builtin:subway': 'white metro tiles' }[s.src] || 'existing') : 'from a photo';
  async function makePdf(withShot) {
    const date = new Date().toLocaleDateString('sl-SI'), design = (FP.designs.find(d => d.id === FP.curId) || { name: 'Design' }).name, k = 1 + state.cost.waste / 100;
    let shot = ''; if (withShot) { FP.invalidate(2); await new Promise(r => setTimeout(r, 120)); try { shot = FP.renderer.domElement.toDataURL('image/jpeg', .85); } catch (e) {} }
    let elec = ''; try { elec = FP.drawElecPlan().toDataURL('image/png'); } catch (e) {}
    const circ = (() => { try { return FP.circuitsInfo().filter(c => c.n); } catch (e) { return []; } })();
    const { lines, agg } = FP.shoppingList(); FP.renderCost(); const tot = (document.querySelector('#costTable .tot') || {}).textContent || '';
    const rooms = ROOMS.map(r => {
      const st = state.rooms[r.id], P = state.prod[r.id] || {}, a = FP.roomAreas(r), ir = FP.interior(r);
      const band = st.band, hs = [0, 1, 2, 3].map(i => FP.bandH(r.id, i)), tiles = hs.some(h => h > 0.05);
      const tinfo = s => s.tw ? ` · ${s.tw}×${s.th || s.tw} cm, ${({ grid: 'straight', brick: 'half offset', third: 'third offset', diag: 'diagonal' })[s.pattern || 'grid']}, grout ${s.grout ?? 2} mm` : '';
      const fu = state.furn.filter(f => FP.roomAtPoint(f.x, f.z) === r.id);
      const notes = state.notes.filter(n => !n.done && n.text && FP.roomAtPoint(n.p[0], n.p[2]) === r.id);
      const fx = t => state.fix.filter(f => (t === 'socket' ? (f.t === 'socket' || f.t === 'socket2') : f.t === t) && FP.fixRoom(f) === r.id).length;
      return `<section class="room"><h2>${esc(r.name)}</h2><p class="dim">Inside ${Math.round((ir.x1 - ir.x0) * 100)} × ${Math.round((ir.z1 - ir.z0) * 100)} cm · floor ${a.floor.toFixed(2)} m² · ceiling ${Math.round(state.H * 100)} cm</p>
        <table><tr><th>Floor</th><td>${esc(surfName(st.floor, P.floor))}${tinfo(st.floor)}</td><td>${(a.floor * k).toFixed(1)} m² incl. ${state.cost.waste}%${P.floor && P.floor.box ? ` = ${Math.ceil(a.floor * k / P.floor.box)} boxes` : ''}</td></tr>
        <tr><th>Walls</th><td>${st.walls.map((w, i) => `${['N', 'S', 'W', 'E'][i]}: ${esc(surfName(w, P.wall))}`).join(' · ')}</td><td>${a.paint.toFixed(1)} m² (walls and ceiling), ≈ ${Math.ceil(a.paint * 2 / 10)} L for 2 coats</td></tr>
        ${tiles ? `<tr><th>Wall tiles</th><td>${esc(surfName(band, P.band))}${tinfo(band)}<br>Height: ${hs.map((h, i) => `${['N', 'S', 'W', 'E'][i]} ${h > 0.05 ? (h >= state.H - 0.01 ? 'to ceiling' : Math.round(h * 100) + ' cm') : '—'}`).join(' · ')}</td><td>${(a.tile * k).toFixed(1)} m²${P.band && P.band.box ? ` = ${Math.ceil(a.tile * k / P.band.box)} boxes` : ''}</td></tr>` : ''}
        <tr><th>Electrics</th><td colspan="2">${fx('socket')} sockets · ${fx('switch')} switches · ${fx('radiator')} radiators</td></tr>
        ${fu.length ? `<tr><th>Furniture</th><td colspan="2">${fu.map(f => esc(X.nameOf(f)) + (f.shop ? ` (${esc(f.shop)})` : '')).join(', ')}</td></tr>` : ''}
        ${notes.length ? `<tr><th>To do</th><td colspan="2">${notes.map(n => esc(n.text)).join('<br>')}</td></tr>` : ''}</table></section>`;
    }).join('');
    const checks = runChecks().filter(c => c.sev !== 'info');
    const tl = [...X.timeline.items].sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(design)} – contractor pack</title><style>
      @page{size:A4;margin:12mm}body{font:11px/1.45 Arial,Helvetica,sans-serif;color:#1b2227;margin:0}h1{font-size:22px;margin:0 0 2px}h2{font-size:14px;margin:0 0 4px;border-bottom:2px solid #1f6f8b;padding-bottom:2px}
      .cover{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #1b2227;padding-bottom:6px;margin-bottom:10px}.cover small{color:#555}
      img{max-width:100%}.plan{page-break-after:always;text-align:center}.room{page-break-inside:avoid;margin:0 0 12px}.dim{color:#555;margin:0 0 4px}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccd3d7;padding:4px 6px;vertical-align:top;text-align:left}th{background:#eef2f4;width:90px}
      .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pb{page-break-before:always}ul{margin:4px 0;padding-left:16px}.warn{color:#b3541e}</style></head><body>
      <div class="cover"><div><h1>${esc(design)}</h1><small>Apartment renovation · contractor pack</small></div><small>${date}${window.flatUser ? ' · ' + esc(window.flatUser.name) : ''}</small></div>
      <div class="plan"><h2>Floor plan (inside sizes)</h2><img src="${planImage()}" alt="">${shot ? `<h2 style="margin-top:10px">3D view</h2><img src="${shot}" alt="" style="max-height:330px">` : ''}</div>
      ${rooms}
      ${elec ? `<div class="pb"><h2>Electrical plan</h2><img src="${elec}" alt="">${circ.length ? `<table style="margin-top:6px"><tr><th>Circuit</th><th>Breaker</th><th>Cable</th><th>Points</th><th>Length</th></tr>${circ.map(c => `<tr><td>${esc(c.name)}</td><td>${c.A} A</td><td>${esc(c.mm)}</td><td>${c.n}</td><td>${Math.round(c.len)} m</td></tr>`).join('')}</table><p>Sockets and bathroom on a 30 mA RCD. Check with your electrician.</p>` : ''}</div>` : ''}
      <div class="pb"><h2>Shopping list (totals)</h2><ul>${[...agg.entries()].filter(([, a]) => a.qty > 0.01).map(([n, a]) => `<li>${esc(n)}: <b>${a.unit === 'pcs' ? Math.round(a.qty) : a.unit === 'L' ? Math.ceil(a.qty) : a.qty.toFixed(1)} ${a.unit}</b>${a.extra ? ' – ' + esc(a.extra) : ''}</li>`).join('')}</ul>
      ${lines.filter(l => l.room === 'Furniture and items to buy').map(l => `<h2>Furniture and items</h2><ul>${l.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}
      <h2>Budget</h2><p><b>${esc(tot)}</b> (estimate; see the planner for the breakdown)</p>
      ${tl.length ? `<h2>Timeline</h2><table><tr><th>Job</th><th>Start</th><th>Days</th><th>Who</th><th>Quote</th></tr>${tl.map(t => { const q = (t.quotes || []).find(x => x.chosen); return `<tr><td>${esc(t.name)}</td><td>${t.start || ''}</td><td>${t.days || ''}</td><td>${esc(t.who || '')}</td><td>${q ? esc(q.from || '') + ' ' + X.eur(+q.amount || 0) : ''}</td></tr>`; }).join('')}</table>` : ''}
      ${X.pdfExtra ? X.pdfExtra() : ''}
      ${checks.length ? `<h2>Open points from the checks</h2><ul>${checks.map(c => `<li class="warn">${esc(c.text)}</li>`).join('')}</ul>` : ''}</div>
      </body></html>`;
    const name = `${design} - contractor pack`.replace(/[^\w\- ]+/g, '').trim();
    if (window.flatDesktop && window.flatDesktop.savePdf) { const r = await window.flatDesktop.savePdf(html, name); if (r && r.ok) FP.toast('PDF saved and opened.'); return; }
    // web and phone: a real PDF file made in the browser with jsPDF (MIT, github.com/parallax/jsPDF)
    try { await X.htmlToPdf(html, name); FP.toast('PDF downloaded.'); return; } catch (e) { console.warn('jsPDF', e); }
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(fr);
    fr.srcdoc = html; await new Promise(r => fr.onload = r); fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 60000);
    FP.toast('Choose “Save as PDF” in the print window.');
  }

  /* =====================================================================
     MENU, HELP, UPDATES, WELCOME
     ===================================================================== */
  const drop = $('hDrop');
  const sec = t => X.el(`<div class="hdrop-h">${t}</div>`);
  const btn = (txt, fn, id) => { const b = X.el(`<button${id ? ` id="${id}"` : ''}>${txt}</button>`); b.onclick = () => { drop.hidden = true; fn(); }; return b; };
  const pick = sel => drop.querySelector(sel);
  const byDo = d => drop.querySelector(`[data-do="${d}"]`);
  const signOut = [...drop.querySelectorAll('button')].find(b => /Sign out/.test(b.textContent));
  const view = [byDo('nightBtn'), byDo('lab'), byDo('ceilTog'), byDo('shadTog')], media = [byDo('shot'), byDo('tourBtn'), byDo('recBtn')];
  drop.innerHTML = '';
  drop.append(sec('Project'), btn('🗂️ Project tools', () => openHub()), btn('✅ Checks', () => openHub('checks')), btn('📄 Contractor pack (PDF)', () => openHub('pdf')), btn('🎨 Style presets', () => openHub('styles')));
  drop.append(sec('Family'), $('hShare'), btn('👪 Votes and comments', () => openHub('family')), btn('📅 Timeline and quotes', () => openHub('timeline')));
  drop.append(sec('View'), ...view.filter(Boolean), sec('Pictures and video'), ...media.filter(Boolean));
  drop.append(sec('App'), btn('❓ Help and keys', () => showHelp()));
  if (window.flatDesktop) drop.append(btn(`🔄 Check for updates <small>v${esc(window.flatDesktop.version || '')}</small>`, () => checkUpdates()));
  else drop.append($('hInstall'), btn('🔄 Get the latest version', () => location.reload()));
  if (signOut) drop.append(signOut); else addEventListener('DOMContentLoaded', () => {});
  // backend.js adds "Sign out" when it is ready; keep it last
  new MutationObserver(() => { const so = [...drop.children].find(b => /Sign out/.test(b.textContent)); if (so && so !== drop.lastElementChild) drop.append(so); }).observe(drop, { childList: true });

  const up = X.overlay('upd', '🔄 Updates', 'gx-small');
  function checkUpdates() {
    const b = up.querySelector('.gx-body'); X.open(up);
    b.innerHTML = `<p>You have version <b>${esc(window.flatDesktop.version)}</b>.</p><p id="updSt">Checking…</p><div class="hub-bar big" id="updBar" hidden><span style="width:0"></span></div><div class="row2" id="updAct"></div>`;
    window.flatDesktop.checkUpdates();
  }
  if (window.flatDesktop && window.flatDesktop.onUpdate) window.flatDesktop.onUpdate(s => {
    const st = $('updSt'), bar = $('updBar'), act = $('updAct'); if (!st) return;
    if (s.state === 'checking') st.textContent = 'Checking…';
    if (s.state === 'latest') { st.textContent = s.dev ? 'This is a development copy; updates only work in the installed app.' : '✅ You have the newest version.'; }
    if (s.state === 'available') st.textContent = `Version ${s.version} found. Downloading…`;
    if (s.state === 'downloading') { st.textContent = `Downloading… ${s.percent}%`; bar.hidden = false; bar.firstElementChild.style.width = s.percent + '%'; }
    if (s.state === 'ready') { st.textContent = `✅ Version ${s.version} is ready.`; bar.hidden = true; act.innerHTML = '<button class="pill big gold">Restart and update</button>'; act.firstElementChild.onclick = () => window.flatDesktop.restartToUpdate(); }
    if (s.state === 'error') st.textContent = '😕 Could not check right now: ' + s.message + '. It tries again by itself every hour.';
  });

  const help = X.overlay('help', '❓ How it works', 'gx-small');
  function showHelp() {
    help.querySelector('.gx-body').innerHTML = `<div class="help">
      <p><b>Pick a tool</b> at the bottom (or press its number key), then tap in the model.</p>
      <table class="sh-specs">${[['1 👆 Explore', 'Look around. Tap doors, lamps and switches. Tap furniture to change it.'], ['2 🧱 Build', 'Move inside walls, type room sizes, draw new walls, knock walls down, add or change doors and windows.'], ['3 🎨 Paint', 'Paint walls, or lay wall tiles with real tile size, pattern and grout.'], ['4 🪵 Floors', 'Lay floors and floor tiles.'], ['5 🛋️ Furnish', 'Place your downloaded shop items or basic furniture. Drag to move; it snaps to walls and shows distances (hold Alt to switch snapping off).'], ['6 🛒 Shop', 'Browse IKEA and Keramika Outlet, download items for the whole family, or paste any shop link.'], ['7 ⚡ Electrics', 'Move and add sockets, switches and lights; see circuits and cables.'], ['8 📏 Measure', 'Tap two points.'], ['9 📌 Notes', 'Pin to-dos in the rooms.'], ['0 💰 Budget', 'Costs, quotes and the shopping list.']].map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
      <p><b>Keys:</b> R turns the selected piece · Delete removes it · Ctrl+Z undo · Ctrl+Shift+Z redo · Esc back to Explore · W A S D to walk.</p>
      <p><b>🗂️ Project</b> (top right) has the checks, timeline and quotes, family votes and comments, style presets, the helper, measuring on site, photo match and the contractor PDF.</p></div>`;
    X.open(help);
  }
  const ob = document.querySelector('#onboard ul');
  if (ob) ob.innerHTML = `<li>🖱️ <b>Drag</b> to look around, scroll to zoom</li><li>🧰 Pick a <b>tool</b> at the bottom (keys 1–0), then tap the room</li><li>🛒 <b>Shop</b> IKEA and Keramika Outlet and place the real things</li><li>🧱 <b>Build</b> walls and doors, 🎨 paint, 🪵 lay floors</li><li>🗂️ <b>Project</b> (top right): checks, timeline, family votes and the PDF for builders</li>`;
}
