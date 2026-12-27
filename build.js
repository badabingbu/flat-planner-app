// Build mode: move walls to resize rooms, type exact room sizes, add and knock down walls,
// add, move, resize and close doors and windows. Everything is saved in state.geo, so it is part
// of each design and goes back with Undo.
export function initBuild(FP, X) {
  const { THREE, state, ROOMS, OPENINGS, $, esc } = FP;
  const BASE_ROOMS = ROOMS.map(r => ({ id: r.id, name: r.name, x: r.x, z: r.z, w: r.w, d: r.d, pillars: (r.pillars || []).map(p => ({ ...p })) }));
  const BASE_OPEN = OPENINGS.map(o => ({ ...o }));
  const NB = BASE_OPEN.length;
  const geo = () => (state.geo = state.geo || {}, state.geo.lines = state.geo.lines || {}, state.geo.open = state.geo.open || {}, state.geo.added = state.geo.added || [], state.geo.walls = state.geo.walls || [], state.geo.names = state.geo.names || {}, state.geo);
  const near = (a, b) => Math.abs(a - b) < 1e-4;
  const key = (line, at) => line + '@' + (+at).toFixed(3);
  // which original wall line a current position came from
  const baseOf = (line, at) => { const g = geo(); for (const [k, v] of Object.entries(g.lines)) { const [l, b] = k.split('@'); if (l === line && near(v, at)) return +b; } return at; };

  function shiftLine(line, from, to, { fix = false, added = false } = {}) {
    const d = to - from; if (Math.abs(d) < 1e-6) return;
    ROOMS.forEach(r => {
      if (line === 'x') { if (near(r.x, from)) { r.x = to; r.w -= d; } else if (near(r.x + r.w, from)) r.w += d; }
      else { if (near(r.z, from)) { r.z = to; r.d -= d; } else if (near(r.z + r.d, from)) r.d += d; }
      (r.pillars || []).forEach(p => { if (line === 'x' && Math.abs(p.x - from) < 0.12) p.x += d; if (line === 'z' && Math.abs(p.z - from) < 0.12) p.z += d; });
    });
    OPENINGS.forEach((o, i) => { if ((i < NB || added) && o.line === line && near(o.at, from)) o.at = to; });
    if (fix) {
      (state.removed || []).forEach(q => { if (q.line === line && near(q.at, from)) q.at = to; });
      state.fix.forEach(f => { if (line === 'x' && f.nx && Math.abs(f.x - from) < 0.2) f.x += d; if (line === 'z' && f.nz && Math.abs(f.z - from) < 0.2) f.z += d; });
      geo().added.forEach(o => { if (o.line === line && near(o.at, from)) o.at = to; });
    }
  }
  X.applyGeo = () => {
    const g = geo();
    ROOMS.forEach((r, i) => { const b = BASE_ROOMS[i]; r.x = b.x; r.z = b.z; r.w = b.w; r.d = b.d; r.name = g.names[r.id] || b.name; if (r.pillars) r.pillars = b.pillars.map(p => ({ ...p })); });
    OPENINGS.length = NB; BASE_OPEN.forEach((b, i) => { OPENINGS[i] = { ...b, ...(g.open[i] || {}) }; });
    Object.entries(g.lines).forEach(([k, v]) => { const [l, b] = k.split('@'); shiftLine(l, +b, v); });
    g.added.forEach(o => OPENINGS.push({ ...o }));
    rebuildFloors(); buildPartitions();
  };
  // the floors and room labels follow the new room sizes
  function rebuildFloors() {
    ROOMS.forEach(r => {
      if (!r.floorMesh) return;
      const geoF = new THREE.PlaneGeometry(r.w, r.d).rotateX(-Math.PI / 2).translate(r.x + r.w / 2, 0, r.z + r.d / 2), pos = geoF.attributes.position, uv = geoF.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
      r.floorMesh.geometry.dispose(); r.floorMesh.geometry = geoF;
      if (r.label) {
        const lc = document.createElement('canvas'); lc.width = 320; lc.height = 120; const c = lc.getContext('2d');
        c.fillStyle = 'rgba(20,28,33,.78)'; c.beginPath(); c.roundRect(4, 4, 312, 112, 22); c.fill();
        c.fillStyle = '#fff'; c.font = '600 38px Figtree, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(`${r.id} · ${r.name}`.slice(0, 22), 160, 54);
        c.font = '500 30px Figtree, system-ui, sans-serif'; c.fillStyle = '#b9c7cf'; c.fillText(`${FP.roomArea(r)} m²`, 160, 96);
        r.label.material.map.dispose(); r.label.material.map = new THREE.CanvasTexture(lc); r.label.material.needsUpdate = true;
        r.label.position.set(r.x + r.w / 2, 0.15, r.z + r.d / 2);
      }
    });
  }
  function rebuildEverything() { FP.rebuildAll(); try { FP.buildAO(); } catch (e) {} FP.buildFixtures(); FP.buildLightPoints(); FP.buildWires(); FP.renderer.shadowMap.needsUpdate = true; FP.invalidate(4); }

  /* ---------- walls the family adds ---------- */
  const partG = new THREE.Group(); FP.scene.add(partG);
  const partMats = new Map();
  const partMat = c => { if (!partMats.has(c)) partMats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: .9 })); return partMats.get(c); };
  function buildPartitions() {
    FP.clearGroup(partG);
    geo().walls.forEach(w => {
      const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L = Math.hypot(dx, dz); if (L < 0.05) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(L, w.h || state.H, w.t || 0.1), partMat(w.c || '#efede8'));
      m.position.set((w.x1 + w.x2) / 2, (w.h || state.H) / 2, (w.z1 + w.z2) / 2); m.rotation.y = -Math.atan2(dz, dx);
      m.castShadow = m.receiveShadow = true; m.userData = { partition: w.id }; partG.add(m);
      if (sel && sel.kind === 'part' && sel.id === w.id) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xe8590c })); e.position.copy(m.position); e.rotation.copy(m.rotation); e.raycast = FP.noRay; partG.add(e); }
    });
    FP.invalidate(3);
  }
  const segDist = (px, pz, w) => { const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L2 = dx * dx + dz * dz || 1; let t = ((px - w.x1) * dx + (pz - w.z1) * dz) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (w.x1 + t * dx), pz - (w.z1 + t * dz)); };
  X.blocked = (x, z) => geo().walls.some(w => segDist(x, z, w) < (w.t || 0.1) / 2 + 0.18);
  X.partitionBoxes = () => geo().walls.map(w => { const t = (w.t || 0.1) / 2; return { x0: Math.min(w.x1, w.x2) - t, x1: Math.max(w.x1, w.x2) + t, z0: Math.min(w.z1, w.z2) - t, z1: Math.max(w.z1, w.z2) + t, y0: 0, y1: w.h || state.H }; });

  /* ---------- selection and the build card ---------- */
  let sub = 'select', sel = null, drag = null, wallStart = null;
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: .45, depthWrite: false })); ghost.visible = false; ghost.raycast = FP.noRay; FP.scene.add(ghost);
  const marker = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xe8590c, transparent: true, opacity: .55, depthWrite: false })); marker.visible = false; marker.raycast = FP.noRay; FP.scene.add(marker);
  const bcard = X.el(`<div class="gx-card" id="buildCard" hidden></div>`); X.hud.appendChild(bcard);
  X.busy = () => !!drag || (FP.slot === 'build' && sub !== 'select');

  // all rooms that touch a wall line, and how far that line may move
  function lineRooms(line, at) { return ROOMS.filter(r => line === 'x' ? (near(r.x, at) || near(r.x + r.w, at)) : (near(r.z, at) || near(r.z + r.d, at))); }
  function lineLimits(line, at) {
    let lo = -Infinity, hi = Infinity;
    lineRooms(line, at).forEach(r => {
      if (line === 'x') { if (near(r.x, at)) hi = Math.min(hi, r.x + r.w - 0.6); else lo = Math.max(lo, r.x + 0.6); }
      else { if (near(r.z, at)) hi = Math.min(hi, r.z + r.d - 0.6); else lo = Math.max(lo, r.z + 0.6); }
    });
    return [lo, hi];
  }
  function moveLine(line, from, to, live) {
    const [lo, hi] = lineLimits(line, from); to = Math.max(lo, Math.min(hi, to)); to = Math.round(to * 1000) / 1000;
    if (near(to, from)) return from;
    const b = baseOf(line, from); shiftLine(line, from, to, { fix: true, added: true });
    geo().lines[key(line, b)] = to; if (near(to, b)) delete geo().lines[key(line, b)];
    rebuildFloors(); if (!live) rebuildEverything(); else { FP.rebuildAll(); FP.invalidate(2); }
    return to;
  }
  const isInner = (line, at) => !FP.isExt(line, at);
  const inside = r => { const ir = FP.interior(r); return { w: ir.x1 - ir.x0, d: ir.z1 - ir.z0 }; };
  const oname = o => ({ door: o.glass ? 'Glass door' : 'Door', entrance: 'Front door', open: 'Opening', window: 'Window', glassdoor: 'Balcony door' }[o.type] || 'Opening');

  function showWall(line, at) {
    sel = { kind: 'wall', line, at }; const [lo, hi] = lineLimits(line, at), rs = lineRooms(line, at);
    const L = line === 'x' ? 'left ↔ right' : 'up ↕ down';
    const between = rs.map(r => r.name.replace(/ \(.*\)/, '')).filter((v, i, a) => a.indexOf(v) === i).slice(0, 4).join(', ');
    bcard.innerHTML = `<div class="ic-head"><i>🧱</i><div><b>Wall</b><small>${esc(between)}</small></div><button class="ic-x" data-a="close">✕</button></div>
      <p class="ic-unit">Drag the wall in the model, or nudge it here. It moves ${L} along its whole length, and every room on both sides changes size.</p>
      <div class="ic-rot"><button data-a="m10">−10</button><button data-a="m1">−1</button><input type="number" id="wallPos" value="${Math.round(at * 100)}" step="1" min="${Math.ceil(lo * 100)}" max="${Math.floor(hi * 100)}" aria-label="Wall position in cm"><span>cm</span><button data-a="p1">+1</button><button data-a="p10">+10</button></div>
      <div class="ic-actions"><button data-a="knock">🔨 Knock down here</button><button data-a="wallreset">↩ Original place</button></div>`;
    bcard.hidden = false; showMarker();
  }
  function showOpening(i) {
    const o = OPENINGS[i]; sel = { kind: 'open', i };
    const ext = FP.isExt(o.line, o.at);
    const span = ROOMS.flatMap(r => FP.edgesOf(r).filter(e => e.line === o.line && near(e.at, o.at)).map(e => o.line === 'x' ? [r.z, r.z + r.d] : [r.x, r.x + r.w])).filter(([a, b]) => o.c >= a - 0.01 && o.c <= b + 0.01);
    const lo = Math.min(...span.map(s => s[0])) + o.w / 2 + 0.05, hi = Math.max(...span.map(s => s[1])) - o.w / 2 - 0.05;
    const types = ext ? [['window', 'Window'], ['glassdoor', 'Balcony door']] : [['door', 'Door'], ['glass', 'Glass door'], ['open', 'Opening (no door)']];
    const tv = o.type === 'door' && o.glass ? 'glass' : o.type;
    bcard.innerHTML = `<div class="ic-head"><i>${o.type === 'window' ? '🪟' : '🚪'}</i><div><b>${oname(o)}</b><small>${ext ? 'outside wall' : 'inside wall'}</small></div><button class="ic-x" data-a="close">✕</button></div>
      <div class="ic-grid"><label>Type<select data-k="type">${types.map(([v, n]) => `<option value="${v}"${v === tv ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Width<input type="number" data-k="w" value="${Math.round(o.w * 100)}" min="40" max="300" step="1"></label></div>
      <div class="ic-rot"><span>Slide</span><input type="range" data-k="c" min="${Math.round(lo * 100)}" max="${Math.round(hi * 100)}" value="${Math.round(o.c * 100)}" step="1" aria-label="Position along the wall"></div>
      <div class="ic-actions">${o.type === 'door' || o.type === 'entrance' ? '<button data-a="hinge">⇆ Hinge side</button><button data-a="swing">⇅ Opens other way</button>' : ''}
      <button data-a="closeup" class="danger">🧱 Wall it up</button></div>`;
    bcard.hidden = false; showMarker();
  }
  function showRoom(id) {
    const r = FP.roomById(id); sel = { kind: 'room', id }; const s = inside(r);
    const canW = isInner('x', r.x + r.w) || isInner('x', r.x), canD = isInner('z', r.z + r.d) || isInner('z', r.z);
    bcard.innerHTML = `<div class="ic-head"><i>📐</i><div><input class="ic-name" data-k="name" value="${esc(r.name)}" aria-label="Room name"><small>${FP.roomArea(r)} m² inside</small></div><button class="ic-x" data-a="close">✕</button></div>
      <div class="ic-grid"><label>Inside width<input type="number" data-k="rw" value="${Math.round(s.w * 100)}" step="1" ${canW ? '' : 'disabled'}></label>
      <label>Inside depth<input type="number" data-k="rd" value="${Math.round(s.d * 100)}" step="1" ${canD ? '' : 'disabled'}></label></div>
      <p class="ic-unit">Type the size you measured (cm). An inside wall moves to make it fit; outside walls stay where they are.</p>`;
    bcard.hidden = false; showMarker();
  }
  function showPart(id) {
    const w = geo().walls.find(q => q.id === id); if (!w) return; sel = { kind: 'part', id };
    const L = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
    bcard.innerHTML = `<div class="ic-head"><i>🧱</i><div><b>New wall</b><small>${Math.round(L * 100)} cm long</small></div><button class="ic-x" data-a="close">✕</button></div>
      <div class="ic-grid"><label>Length<input type="number" data-k="pl" value="${Math.round(L * 100)}" min="10" step="1"></label><label>Thickness<input type="number" data-k="pt" value="${Math.round((w.t || .1) * 100)}" min="3" max="40" step="1"></label>
      <label>Height<input type="number" data-k="ph" value="${Math.round((w.h || state.H) * 100)}" min="20" max="${Math.round(state.H * 100)}" step="1"></label><label>Colour<input type="color" data-k="pc" value="${w.c || '#efede8'}"></label></div>
      <p class="ic-unit">Lower the height for a half wall or a shower screen wall.</p>
      <div class="ic-actions"><button data-a="pdel" class="danger">🔨 Knock it down</button></div>`;
    bcard.hidden = false; buildPartitions(); marker.visible = false;
  }
  function showMarker() {
    marker.visible = false; if (!sel) return;
    if (sel.kind === 'wall') { const rs = lineRooms(sel.line, sel.at); if (!rs.length) return; const a = Math.min(...rs.map(r => sel.line === 'x' ? r.z : r.x)), b = Math.max(...rs.map(r => sel.line === 'x' ? r.z + r.d : r.x + r.w));
      marker.scale.set(sel.line === 'x' ? 0.2 : b - a, 0.04, sel.line === 'x' ? b - a : 0.2); marker.position.set(sel.line === 'x' ? sel.at : (a + b) / 2, state.H + 0.05, sel.line === 'x' ? (a + b) / 2 : sel.at); marker.visible = true; }
    if (sel.kind === 'open') { const o = OPENINGS[sel.i]; marker.scale.set(o.line === 'z' ? o.w : 0.3, 0.06, o.line === 'z' ? 0.3 : o.w); marker.position.set(o.line === 'z' ? o.c : o.at, 2.3, o.line === 'z' ? o.at : o.c); marker.visible = true; }
    if (sel.kind === 'room') { const r = FP.roomById(sel.id); marker.scale.set(r.w - 0.1, 0.01, r.d - 0.1); marker.position.set(r.x + r.w / 2, 0.02, r.z + r.d / 2); marker.visible = true; }
    FP.invalidate(2);
  }
  function deselect() { sel = null; bcard.hidden = true; marker.visible = false; buildPartitions(); }
  const openMod = (i, patch) => { if (i < NB) { const g = geo(); g.open[i] = { ...(g.open[i] || {}), ...patch }; } else Object.assign(geo().added[i - NB], patch); Object.assign(OPENINGS[i], patch); };

  bcard.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || !sel) return; const a = b.dataset.a;
    if (a === 'close') { deselect(); return; }
    if (sel.kind === 'wall') {
      const step = { m10: -0.1, m1: -0.01, p1: 0.01, p10: 0.1 }[a];
      if (step) { const to = moveLine(sel.line, sel.at, sel.at + step); sel.at = to; FP.save(); showWall(sel.line, to); return; }
      if (a === 'wallreset') { const b0 = baseOf(sel.line, sel.at); const to = moveLine(sel.line, sel.at, b0); FP.save(); showWall(sel.line, to); return; }
      if (a === 'knock') { FP.toast('Tap the part of this wall you want to knock down.'); setSub('knock'); return; }
    }
    if (sel.kind === 'open') {
      const o = OPENINGS[sel.i];
      if (a === 'hinge') openMod(sel.i, { hinge: o.hinge === 'hi' ? 'lo' : 'hi' });
      if (a === 'swing') openMod(sel.i, { swing: -(o.swing || 1) });
      if (a === 'closeup') { if (sel.i >= NB) { geo().added.splice(sel.i - NB, 1); X.applyGeo(); } else openMod(sel.i, { closed: true }); deselect(); rebuildEverything(); FP.save(); FP.toast('Walled up. ↶ undoes it.'); return; }
      rebuildEverything(); FP.save(); showOpening(sel.i); return;
    }
    if (sel.kind === 'part' && a === 'pdel') { geo().walls = geo().walls.filter(w => w.id !== sel.id); deselect(); buildPartitions(); FP.save(); FP.toast('Wall knocked down.'); }
  });
  bcard.addEventListener('input', e => {
    const k = e.target.dataset.k; if (!sel || !k) return;
    if (sel.kind === 'open' && k === 'c') { const c = +e.target.value / 100; openMod(sel.i, { c }); FP.rebuildAll(); showMarker(); }
    if (sel.kind === 'part' && k === 'pc') { const w = geo().walls.find(q => q.id === sel.id); w.c = e.target.value; buildPartitions(); }
  });
  bcard.addEventListener('change', e => {
    const k = e.target.dataset.k || e.target.id; if (!sel) return;
    if (sel.kind === 'wall' && k === 'wallPos') { const to = moveLine(sel.line, sel.at, +e.target.value / 100); sel.at = to; FP.save(); showWall(sel.line, to); return; }
    if (sel.kind === 'open') {
      if (k === 'c') { rebuildEverything(); FP.save(); return; }
      if (k === 'w') { openMod(sel.i, { w: Math.max(0.4, +e.target.value / 100) }); }
      if (k === 'type') { const v = e.target.value; openMod(sel.i, v === 'glass' ? { type: 'door', glass: true } : v === 'door' ? { type: 'door', glass: false } : { type: v }); }
      rebuildEverything(); FP.save(); showOpening(sel.i); return;
    }
    if (sel.kind === 'room') {
      const r = FP.roomById(sel.id);
      if (k === 'name') { geo().names[r.id] = e.target.value.trim() || r.name; r.name = geo().names[r.id]; rebuildFloors(); FP.save(); FP.invalidate(2); return; }
      const want = +e.target.value / 100, s = inside(r);
      if (k === 'rw') { const d = want - s.w; if (isInner('x', r.x + r.w)) moveLine('x', r.x + r.w, r.x + r.w + d); else moveLine('x', r.x, r.x - d); }
      if (k === 'rd') { const d = want - s.d; if (isInner('z', r.z + r.d)) moveLine('z', r.z + r.d, r.z + r.d + d); else moveLine('z', r.z, r.z - d); }
      const now = inside(r); if (Math.abs((k === 'rw' ? now.w : now.d) - want) > 0.011) FP.toast('That size does not fit: a room next to it would get smaller than 60 cm.');
      FP.save(); showRoom(r.id); return;
    }
    if (sel.kind === 'part') {
      const w = geo().walls.find(q => q.id === sel.id), v = +e.target.value / 100;
      if (k === 'pl') { const L = Math.hypot(w.x2 - w.x1, w.z2 - w.z1) || 1; w.x2 = w.x1 + (w.x2 - w.x1) / L * Math.max(0.1, v); w.z2 = w.z1 + (w.z2 - w.z1) / L * Math.max(0.1, v); }
      if (k === 'pt') w.t = Math.max(0.03, v); if (k === 'ph') w.h = Math.min(state.H, Math.max(0.2, v));
      buildPartitions(); FP.save(); showPart(w.id);
    }
  });

  /* ---------- clicks and drags in the model ---------- */
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt = new THREE.Vector3();
  const groundAt = e => { const rect = FP.canvas.getBoundingClientRect(); FP.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1); FP.ray.setFromCamera(FP.ndc, FP.camera); return FP.ray.ray.intersectPlane(plane, pt) ? pt.clone() : null; };
  const snap = (v, s = 0.1) => Math.round(v / s) * s;
  function wallOfHit(ud) { if (!ud.room || !(ud.side >= 0)) return null; const e = FP.edgesOf(FP.roomById(ud.room))[ud.side]; return e; }

  X.buildClick = (hit, ud, e) => {
    if (sub === 'wall') return true; // handled by pointer events below
    if (sub === 'knock') { const ed = wallOfHit(ud); if (!ed) { FP.toast('Tap an inside wall.'); return true; } removeWall(ud, hit.point); return true; }
    if (sub === 'door' || sub === 'window') {
      const ed = wallOfHit(ud); if (!ed) { FP.toast('Tap a wall to put it there.'); return true; }
      const ext = FP.isExt(ed.line, ed.at); if (sub === 'door' && ext) { FP.toast('Outside walls get windows or balcony doors. Pick 🪟 for those.'); return true; }
      const c = Math.round((ed.line === 'z' ? hit.point.x : hit.point.z) * 100) / 100;
      const o = sub === 'door' ? { line: ed.line, at: ed.at, c, w: 0.8, type: 'door', swing: ed.n[ed.line === 'z' ? 1 : 0] > 0 ? 1 : -1, hinge: 'lo' } : { line: ed.line, at: ed.at, c, w: 1.0, type: 'window' };
      geo().added.push(o); X.applyGeo(); rebuildEverything(); FP.save(); setSub('select'); showOpening(OPENINGS.length - 1);
      FP.toast(sub === 'door' ? 'Door added. Change its size and side on the card.' : 'Window added.'); return true;
    }
    // select
    if (ud.partition) { showPart(ud.partition); return true; }
    if (ud.door != null) { showOpening(ud.door); return true; }
    const ed = wallOfHit(ud);
    if (ed) { if (FP.isExt(ed.line, ed.at)) { FP.toast('Outside walls stay where they are. Tap an inside wall, a door, a window or a floor.'); return true; } showWall(ed.line, ed.at); return true; }
    if (ud.room) { showRoom(ud.room); return true; }
    deselect(); return true;
  };
  function removeWall(ud, p) {
    const r = FP.roomById(ud.room), ed = FP.edgesOf(r)[ud.side];
    if (FP.isExt(ed.line, ed.at)) { FP.toast('That is an outside wall, so it stays.'); return; }
    const pos = ed.line === 'z' ? p.x : p.z, rng = q => ed.line === 'z' ? [q.x, q.x + q.w] : [q.z, q.z + q.d], [a0, b0] = rng(r);
    for (const q of ROOMS) {
      if (q === r || !FP.edgesOf(q).some(f => f.line === ed.line && near(f.at, ed.at))) continue;
      const [a1, b1] = rng(q), a = Math.max(a0, a1), b = Math.min(b0, b1);
      if (b - a > 0.05 && pos >= a - 0.01 && pos <= b + 0.01) { state.removed.push({ line: ed.line, at: ed.at, a, b }); rebuildEverything(); FP.save(); FP.toast(`Knocked down the wall between ${r.name} and ${q.name}.`); return; }
    }
    FP.toast('Could not find the room on the other side.');
  }

  FP.canvas.addEventListener('pointerdown', e => {
    if (FP.slot !== 'build' || FP.walk.on) return;
    if (sub === 'wall') {
      const p = groundAt(e); if (!p) return; e.stopImmediatePropagation(); FP.controls.enabled = false;
      wallStart = { x: snap(p.x), z: snap(p.z) }; drag = { kind: 'newwall' }; updateGhost(p, e); return;
    }
    if (sub !== 'select' || !sel || sel.kind !== 'wall') return;
    const h = FP.hitAt(e.clientX, e.clientY); if (!h) return; const ud = h.object.userData, ed = wallOfHit(ud);
    if (!ed || ed.line !== sel.line || !near(ed.at, sel.at)) return;
    e.stopImmediatePropagation(); FP.controls.enabled = false; drag = { kind: 'wall', start: sel.at, raf: 0 };
  }, true);
  function updateGhost(p, e) {
    let x2 = snap(p.x), z2 = snap(p.z);
    if (!e.shiftKey) { if (Math.abs(x2 - wallStart.x) > Math.abs(z2 - wallStart.z)) z2 = wallStart.z; else x2 = wallStart.x; }
    const dx = x2 - wallStart.x, dz = z2 - wallStart.z, L = Math.hypot(dx, dz);
    ghost.scale.set(Math.max(L, 0.05), state.H, 0.1); ghost.position.set(wallStart.x + dx / 2, state.H / 2, wallStart.z + dz / 2); ghost.rotation.y = -Math.atan2(dz, dx); ghost.visible = true;
    drag.end = { x: x2, z: z2, L }; FP.invalidate(2);
    setTip(`New wall: ${Math.round(L * 100)} cm · hold Shift for any angle`);
  }
  addEventListener('pointermove', e => {
    if (!drag) return;
    const p = groundAt(e); if (!p) return;
    if (drag.kind === 'newwall') { updateGhost(p, e); return; }
    if (drag.kind === 'wall') {
      let v = sel.line === 'x' ? p.x : p.z; v = e.shiftKey ? snap(v, 0.1) : Math.round(v * 100) / 100;
      cancelAnimationFrame(drag.raf); drag.raf = requestAnimationFrame(() => { const to = moveLine(sel.line, sel.at, v, true); sel.at = to; const i = $('wallPos'); if (i) i.value = Math.round(to * 100); showMarker(); setTip(`Wall at ${Math.round(to * 100)} cm · hold Shift for 10 cm steps`); });
    }
  });
  addEventListener('pointerup', () => {
    if (!drag) return; const d = drag; drag = null; FP.controls.enabled = !FP.walk.on;
    if (d.kind === 'newwall') {
      ghost.visible = false;
      if (d.end && d.end.L >= 0.1) { const w = { id: 'w' + X.uid(), x1: wallStart.x, z1: wallStart.z, x2: d.end.x, z2: d.end.z, t: 0.1, h: state.H, c: '#efede8' }; geo().walls.push(w); buildPartitions(); FP.save(); setSub('select'); showPart(w.id); FP.toast('Wall built. Change its size, height and colour on the card.'); }
      else FP.toast('Press on the floor and drag to draw a wall.');
      wallStart = null; return;
    }
    if (d.kind === 'wall') { cancelAnimationFrame(d.raf); rebuildEverything(); FP.save(); showWall(sel.line, sel.at); }
  });

  /* ---------- the tray ---------- */
  const TIPS = { select: 'Tap an inside wall to move it, a door or window to change it, or a floor to type the room size.', wall: 'Press on the floor and drag to draw a new wall.', knock: 'Tap an inside wall to knock it down.', door: 'Tap an inside wall to put a door there.', window: 'Tap an outside wall to put a window there.' };
  let tipEl = null; const setTip = t => { tipEl = $('buildTip'); if (tipEl) tipEl.textContent = t; };
  function setSub(s) { sub = s; ghost.visible = false; wallStart = null; if (FP.slot === 'build') { $('tray').innerHTML = X.tray('build'); } FP.canvas.style.cursor = s === 'select' ? '' : 'crosshair'; }
  X.buildTray = () => `<div class="tray-tabs gx-tools2">${[['select', '👆', 'Change'], ['wall', '➕', 'New wall'], ['knock', '🔨', 'Knock down'], ['door', '🚪', 'Add door'], ['window', '🪟', 'Add window']].map(([k, i, n]) => `<button data-bs="${k}" class="${sub === k ? 'on' : ''}">${i} ${n}</button>`).join('')}</div>
    <p class="tip" id="buildTip">${TIPS[sub]}</p><div class="row2"><button class="pill ghost" data-bx="restore">↩ Put the flat back as it was</button></div>`;
  document.getElementById('tray').addEventListener('click', e => {
    const b = e.target.closest('[data-bs],[data-bx]'); if (!b) return;
    if (b.dataset.bs) { setSub(b.dataset.bs); deselect(); return; }
    if (b.dataset.bx === 'restore') {
      if (!confirmTwice(b)) return;
      state.geo = null; state.removed = []; X.applyGeo(); rebuildEverything(); deselect(); FP.save(); FP.toast('All walls, doors and windows are back as they were. ↶ undoes this.');
    }
  });
  const confirmTwice = b => { if (b.dataset.armed) return true; b.dataset.armed = '1'; b.textContent = '❗ Tap again to put everything back'; setTimeout(() => { delete b.dataset.armed; b.textContent = '↩ Put the flat back as it was'; }, 3500); return false; };
  X.buildSlotOn = on => { if (!on) { deselect(); sub = 'select'; ghost.visible = false; } };
  X.buildPaintPart = (ud, brush) => { const w = geo().walls.find(q => q.id === ud.partition); if (!w || brush.kind !== 'color') return false; w.c = brush.color; buildPartitions(); FP.save(); return true; };
}
