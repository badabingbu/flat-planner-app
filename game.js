// Game feel for the planner, following the research (The Sims, Tiny Glade, House Flipper, Unpacking):
// a room-select start screen with a smooth camera flight, floating handles on the selected piece,
// hover glow, a little "pop" and sound when things land, a calm "Next up" list and a celebration when a room is done.
// No points, coins or unlocks: the reward is a better plan and real progress.
export function initGame(FP, X) {
  const { THREE, state, ROOMS, $, esc } = FP;
  const hud = X.hud;

  /* ---------- sound: tiny synthesized effects, no files, mute button ---------- */
  let muted = localStorage.getItem('fp-sound') === 'off', ac = null;
  const tone = (f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) => {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  };
  X.sfx = n => ({
    pop: () => { tone(420, 880, 0.12, 'triangle', 0.14); tone(880, 660, 0.08, 'sine', 0.06, 0.08); },
    click: () => tone(1200, 900, 0.04, 'square', 0.03),
    whoosh: () => tone(200, 620, 0.35, 'sine', 0.05),
    del: () => tone(500, 120, 0.18, 'sawtooth', 0.05),
    turn: () => tone(700, 760, 0.05, 'triangle', 0.05),
    done: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.09, i * 0.1)),
  }[n] || (() => {}))();
  const soundBtn = X.el(`<button class="fp-sound" title="Sounds on or off" aria-label="Sounds">${muted ? '🔇' : '🔊'}</button>`);
  soundBtn.onclick = () => { muted = !muted; localStorage.setItem('fp-sound', muted ? 'off' : 'on'); soundBtn.textContent = muted ? '🔇' : '🔊'; X.sfx('click'); };
  const tr = document.querySelector('.hud-tr');
  if (tr) tr.prepend(soundBtn); else hud.appendChild(soundBtn);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#hotbar button, .card2, .hub-card, .fp-hand button, .rs-card')) X.sfx('click'); }, true);

  /* ---------- smooth camera flights ---------- */
  let flight = null;
  X.flyTo = (pos, target, ms = 750) => {
    if (FP.walk && FP.walk.on) return;
    const c = FP.camera, ctl = FP.controls;
    flight = { p0: c.position.clone(), t0: ctl.target.clone(), p1: pos.clone(), t1: target.clone(), s: performance.now(), ms };
    X.sfx('whoosh');
  };
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  X.roomView = r => {
    const cx = r.x + r.w / 2, cz = r.z + r.d / 2, s = Math.max(r.w, r.d);
    return { target: new THREE.Vector3(cx, 0.4, cz), pos: new THREE.Vector3(cx + s * 0.25, s * 1.5 + 5.2, cz + s * 0.9 + 3.4) };
  };
  X.flyToRoom = id => {
    const r = FP.roomById(id); if (!r) return;
    if (FP.view === 'walk') { FP.walkToRoom(r); return; }
    if (FP.view !== 'iso') FP.setView('iso');
    const v = X.roomView(r); X.flyTo(v.pos, v.target); FP.selectRoom(r.id, 'all');
  };

  /* ---------- per-frame: flights, handles, pop animations ---------- */
  const pops = [];
  const v3 = new THREE.Vector3(), box = new THREE.Box3();
  function tick() {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (flight) {
      const k = Math.min(1, (now - flight.s) / flight.ms), e = ease(k);
      FP.camera.position.lerpVectors(flight.p0, flight.p1, e); FP.controls.target.lerpVectors(flight.t0, flight.t1, e);
      FP.controls.update(); FP.invalidate(2); if (k >= 1) flight = null;
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i], k = Math.min(1, (now - p.s) / 380);
      const sc = k < 0.6 ? 0.55 + 0.55 * (k / 0.6) : 1.1 - 0.1 * ((k - 0.6) / 0.4);
      if (p.g.parent) p.g.scale.setScalar(sc); FP.invalidate(1); if (k >= 1) { p.g.scale.setScalar(1); pops.splice(i, 1); }
    }
    placeHandles();
  }

  /* ---------- new pieces land with a little bounce ---------- */
  let known = new Set(state.furn.map(f => f.id));
  setInterval(() => {
    const ids = state.furn.map(f => f.id), fresh = ids.filter(id => !known.has(id));
    if (fresh.length && fresh.length < 4) fresh.forEach(id => { const g = FP.furnG.children.find(c => c.userData.furnId === id); if (g) { pops.push({ g, s: performance.now() }); X.sfx('pop'); } });
    if (ids.length < known.size && known.size - ids.length < 4) X.sfx('del');
    known = new Set(ids);
  }, 250);

  /* ---------- hover glow on furniture ---------- */
  let hoverId = null; const glowCol = new THREE.Color(0x3a6ea5);
  const setGlow = (id, on) => {
    const g = id && FP.furnG.children.find(c => c.userData.furnId === id); if (!g) return;
    g.traverse(o => { if (!o.isMesh || !o.material || !o.material.emissive) return;
      if (on) { if (!o.userData.glowMat) { o.userData.glowMat = o.material; o.material = o.material.clone(); } o.material.emissive.copy(glowCol); o.material.emissiveIntensity = 0.35; }
      else if (o.userData.glowMat) { o.material.dispose(); o.material = o.userData.glowMat; delete o.userData.glowMat; } });
    FP.invalidate(2);
  };
  let hovT = 0;
  FP.canvas.addEventListener('pointermove', e => {
    if (e.buttons || now() - hovT < 60) return; hovT = now();
    let id = null;
    if (!FP.walk.on && ['explore', 'furn'].includes(FP.slot)) { const h = FP.hitAt(e.clientX, e.clientY); id = h && h.object.userData.furn || null; }
    if (id === hoverId) return;
    setGlow(hoverId, false); hoverId = id; if (id && id !== FP.furnSel) setGlow(id, true);
    FP.canvas.classList.toggle('fp-grab', !!id);
  });
  const now = () => performance.now();

  // while a piece follows the mouse, a click places it (it must not start a drag of that same piece)
  const prevBusy = X.busy; X.busy = () => !!X.placingNow || (prevBusy ? prevBusy() : false);

  /* ---------- floating handles on the selected piece (like The Sims) ---------- */
  const hand = X.el(`<div class="fp-hand" hidden>
    <button data-h="turn" title="Turn 90° (drag sideways to turn freely)">⟳</button>
    <button data-h="move" title="Move it: it follows the mouse until you click">✥</button>
    <button data-h="dup" title="Make a copy">⧉</button>
    <button data-h="more" title="Size, height, price and more">⚙</button>
    <button data-h="del" class="danger" title="Remove">🗑</button>
    <span class="fp-hand-name"></span></div>`);
  hud.appendChild(hand);
  const card = () => $('insp');
  const cardBtn = a => { const b = card() && card().querySelector(`[data-a="${a}"]`); if (b) b.click(); };
  let lastSel = null;
  function placeHandles() {
    const id = FP.furnSel;
    if (!id || FP.walk.on || X.placingNow) { if (!hand.hidden) hand.hidden = true; lastSel = null; return; }
    const g = FP.furnG.children.find(c => c.userData.furnId === id); if (!g) { hand.hidden = true; return; }
    if (id !== lastSel) {
      lastSel = id; setGlow(hoverId, false); hoverId = null;
      const f = state.furn.find(q => q.id === id); hand.querySelector('.fp-hand-name').textContent = f ? X.nameOf(f) : '';
      document.body.classList.remove('fp-card-open');
    }
    box.setFromObject(g); box.getCenter(v3); v3.y = box.max.y + 0.05; v3.project(FP.camera);
    if (v3.z > 1) { hand.hidden = true; return; }
    const r = FP.canvas.getBoundingClientRect(), x = r.left + (v3.x + 1) / 2 * r.width, y = r.top + (1 - v3.y) / 2 * r.height;
    hand.hidden = false; hand.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  // turn: click = 90°, drag sideways = free turn in 15° steps
  let turnDrag = null;
  hand.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-h=turn]'); if (!b) return;
    const f = state.furn.find(q => q.id === FP.furnSel); if (!f) return;
    turnDrag = { x: e.clientX, rot: f.rot || 0, moved: false, f }; b.setPointerCapture(e.pointerId); e.preventDefault();
  });
  hand.addEventListener('pointermove', e => {
    if (!turnDrag) return; const dx = e.clientX - turnDrag.x; if (Math.abs(dx) > 4) turnDrag.moved = true; if (!turnDrag.moved) return;
    const steps = Math.round(dx / 12), f = turnDrag.f, nr = turnDrag.rot + steps / 6;
    if (nr !== f.rot) { f.rot = nr; const g = FP.furnG.children.find(c => c.userData.furnId === f.id); if (g) g.rotation.y = -f.rot * Math.PI / 2; FP.selectFurn(f.id); X.sfx('turn'); }
  });
  hand.addEventListener('pointerup', () => {
    if (!turnDrag) return; const t = turnDrag; turnDrag = null;
    if (!t.moved) { t.f.rot = Math.round(((t.f.rot || 0) + 1) * 6) / 6; FP.buildFurniture(); FP.selectFurn(t.f.id); X.sfx('turn'); }
    FP.save(); FP.invalidate(2);
  });
  hand.addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b) return; const h = b.dataset.h, f = state.furn.find(q => q.id === FP.furnSel); if (!f) return;
    if (h === 'move') { if (X.startPlacing && !matchMedia('(pointer: coarse)').matches) X.startPlacing(f); else FP.toast('Drag the piece with your finger to move it.'); }
    if (h === 'dup') cardBtn('dup');
    if (h === 'del') cardBtn('del');
    if (h === 'more') document.body.classList.toggle('fp-card-open');
  });

  /* ---------- room select: a "level select" for the flat ---------- */
  const ICON = n => /bath/i.test(n) ? '🛁' : /kitchen/i.test(n) ? '🍳' : /living/i.test(n) ? '🛋️' : /bed/i.test(n) ? '🛏️' : /hall/i.test(n) ? '🚪' : '📦';
  const STAT = { plan: ['Planning', 0.5], decided: ['Decided', 1.5], work: ['Work going on', 2.5], done: ['Finished', 3.6], checked: ['Checked', 4] };
  const statusOf = id => { try { const b = X.roomBoard && X.roomBoard.items.find(q => q.id === 'r' + id); return b && b.status || 'plan'; } catch (e) { return 'plan'; } };
  const rs = X.el(`<div class="rs-over" hidden><div class="rs-box">
    <div class="rs-head"><div><h2>Where do you want to work?</h2><p>Pick a room and the camera flies you there. Drag to look around, scroll to zoom, double-click a room to jump into it.</p></div>
      <button class="rs-x" aria-label="Close">✕</button></div>
    <div class="rs-grid"></div>
    <div class="rs-foot"><button class="rs-all">🏠 Whole flat</button><button class="rs-walk">🚶 Walk through it</button><button class="rs-views">⭐ My saved views</button>
      <label><input type="checkbox" class="rs-auto"> Show this when the planner opens</label></div></div></div>`);
  document.body.appendChild(rs);
  const auto = rs.querySelector('.rs-auto'); auto.checked = localStorage.getItem('fp-rs') !== 'off';
  auto.onchange = () => localStorage.setItem('fp-rs', auto.checked ? 'on' : 'off');
  X.openRooms = () => {
    rs.querySelector('.rs-grid').innerHTML = ROOMS.map(r => {
      const st = STAT[statusOf(r.id)] || STAT.plan, n = (state.furn || []).filter(f => FP.roomAtPoint(f.x, f.z) === r.id).length;
      return `<button class="rs-card" data-room="${r.id}" style="--wall:${esc(r.wall || '#ddd')}">
        <i>${ICON(r.name)}</i><b>${esc(r.name.replace(/\s*\(.*\)/, ''))}</b><small>${esc((r.name.match(/\((.*)\)/) || [, ''])[1])}</small>
        <span class="rs-meta">${(+(FP.roomArea && FP.roomArea(r)) || r.w * r.d).toFixed(1)} m² · ${n} piece${n === 1 ? '' : 's'}</span>
        <span class="rs-prog" style="--p:${st[1] / 4}"><em>${st[0]}</em></span></button>`;
    }).join('');
    rs.hidden = false;
  };
  rs.addEventListener('click', e => {
    if (e.target === rs || e.target.closest('.rs-x')) { rs.hidden = true; return; }
    const c = e.target.closest('[data-room]'); if (c) { rs.hidden = true; X.flyToRoom(+c.dataset.room); return; }
    if (e.target.closest('.rs-all')) { rs.hidden = true; FP.setView('iso'); X.sfx('whoosh'); }
    if (e.target.closest('.rs-walk')) { rs.hidden = true; FP.setView('walk'); }
    if (e.target.closest('.rs-views')) { rs.hidden = true; if (roomsBtn) roomsBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !rs.hidden) { rs.hidden = true; e.stopImmediatePropagation(); } }, true);
  // the Rooms button in the top bar opens the room select
  const roomsBtn = $('hViews');
  if (roomsBtn) roomsBtn.addEventListener('click', e => { if (e.shiftKey) return; e.stopImmediatePropagation(); e.preventDefault(); X.openRooms(); }, true);
  // room labels in the model: double-click a room to fly into it
  FP.canvas.addEventListener('dblclick', e => {
    if (FP.walk.on || FP.furnSel) return; const h = FP.hitAt(e.clientX, e.clientY); if (!h) return;
    const id = FP.roomAtPoint(h.point.x, h.point.z); if (id) X.flyToRoom(id);
  });
  const startRooms = () => { const ob = $('onboard'); if (ob) { ob.hidden = true; try { localStorage.setItem('apt-welcome', '1'); } catch (e) {} } if (!document.querySelector('.gx-over:not([hidden])')) X.openRooms(); };
  if (localStorage.getItem('fp-tour1') === '1' && auto.checked) setTimeout(startRooms, 900);
  else { // first time: the short tour runs first, then the room select
    const tour = document.querySelector('.fp-tour');
    if (tour) { const mo = new MutationObserver(() => { if (tour.hidden) { mo.disconnect(); setTimeout(startRooms, 300); } }); mo.observe(tour, { attributes: true, attributeFilter: ['hidden'] }); }
  }

  /* ---------- "Next up": three calm suggestions, no scores ---------- */
  const nx = X.el(`<div class="fp-next"><button class="fp-next-t" aria-expanded="true">🧭 Next up</button><ol></ol></div>`);
  hud.appendChild(nx);
  const nxList = nx.querySelector('ol');
  if (localStorage.getItem('fp-next') === 'min') nx.classList.add('min');
  nx.querySelector('.fp-next-t').onclick = () => { nx.classList.toggle('min'); localStorage.setItem('fp-next', nx.classList.contains('min') ? 'min' : 'open'); };
  const suggest = () => {
    const out = [];
    const open = ROOMS.filter(r => !['done', 'checked'].includes(statusOf(r.id)));
    const empty = ROOMS.find(r => /living|bed/i.test(r.name) && !(state.furn || []).some(f => FP.roomAtPoint(f.x, f.z) === r.id));
    if (empty) out.push({ t: `Furnish the ${empty.name.replace(/\s*\(.*\)/, '')}`, go: () => { X.flyToRoom(empty.id); FP.setSlot('furn'); } });
    if (open[0]) out.push({ t: `Choose floor and walls: ${open[0].name.replace(/\s*\(.*\)/, '')}`, go: () => { X.flyToRoom(open[0].id); FP.setSlot('paint'); } });
    let n = 0; try { n = X.runChecks ? X.runChecks().filter(c => c.sev !== 'info').length : 0; } catch (e) {}
    if (n) out.push({ t: `Look at ${n} thing${n === 1 ? '' : 's'} the checks found`, go: () => X.openHub && X.openHub('checks') });
    if (!(state.furn || []).some(f => f.price)) out.push({ t: 'Add prices to see the budget', go: () => FP.setSlot('budget') });
    if (out.length < 3) out.push({ t: 'Pick a room to work on', go: X.openRooms });
    return out.slice(0, 3);
  };
  let sugg = [];
  const renderNext = () => { sugg = suggest(); nxList.innerHTML = sugg.map((s, i) => `<li><button data-n="${i}">${esc(s.t)}</button></li>`).join(''); };
  nxList.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && sugg[+b.dataset.n]) sugg[+b.dataset.n].go(); });
  renderNext(); setInterval(() => { if (!document.hidden) renderNext(); }, 4000);

  /* ---------- a small celebration when a room is marked done ---------- */
  X.celebrate = (msg) => {
    X.sfx('done');
    const c = X.el('<div class="fp-confetti" aria-hidden="true"></div>'); document.body.appendChild(c);
    const cols = ['#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#8e7dbe'];
    for (let i = 0; i < 70; i++) { const s = document.createElement('i'); s.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-delay:${Math.random() * 0.4}s;animation-duration:${1.6 + Math.random() * 1.2}s;transform:rotate(${Math.random() * 360}deg)`; c.appendChild(s); }
    setTimeout(() => c.remove(), 3400);
    if (msg) FP.toast(msg);
  };
  document.addEventListener('change', e => {
    const s = e.target; if (!s.closest || !s.closest('#hub')) return;
    if (s.tagName === 'SELECT' && /^(done|checked)$/.test(s.value)) X.celebrate('🎉 Room finished. Nice work!');
  });
  tick();
}
