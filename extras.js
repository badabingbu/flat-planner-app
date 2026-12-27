// Ideas from the research, using well-known open-source libraries (loaded only when needed):
// Frappe Gantt (MIT) timeline chart, Tesseract.js (Apache-2.0) to read labels and receipts, ZXing (Apache-2.0) barcodes,
// Konva (MIT) to mark up site photos, Pannellum (MIT) for 360° photos, Poly Haven (CC0) light for realistic reflections.
// Plus usability: place items under the mouse before dropping them, live collision warnings, Q/E to turn, room and saved views,
// a room-by-room progress board, and a big-button "site" panel on phones.
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const CDN = 'https://cdn.jsdelivr.net/npm/';
const loaded = new Map();
const script = src => { if (!loaded.has(src)) loaded.set(src, new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { loaded.delete(src); rej(new Error('Could not load ' + src.split('/npm/')[1])); }; document.head.appendChild(s); })); return loaded.get(src); };
const css = href => { if (!document.querySelector(`link[href="${href}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); } };

export function initExtras(FP, X) {
  const { THREE, state, ROOMS, $, esc } = FP;

  /* =====================================================================
     PLACE BEFORE YOU DROP: new pieces follow the mouse; click to put them down
     ===================================================================== */
  let placing = null;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p3 = new THREE.Vector3();
  const warnBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: .28, depthWrite: false })); warnBox.visible = false; warnBox.raycast = FP.noRay; FP.scene.add(warnBox);
  const groupOf = id => FP.furnG.children.find(c => c.userData.furnId === id);
  function collides(f) {
    if (X.flat(f)) return null; const a = X.foot(f);
    for (const q of state.furn) { if (q.id === f.id || X.flat(q)) continue; const b = X.foot(q);
      if (a.x0 < b.x1 - 0.02 && a.x1 > b.x0 + 0.02 && a.z0 < b.z1 - 0.02 && a.z1 > b.z0 + 0.02 && a.y0 < b.y1 - 0.02 && b.y0 < a.y1 - 0.02) return q; }
    const rid = FP.roomAtPoint(f.x, f.z); if (!rid) return 'outside'; const ir = FP.interior(FP.roomById(rid));
    if (!(state.removed || []).length && (a.x0 < ir.x0 - 0.02 || a.x1 > ir.x1 + 0.02 || a.z0 < ir.z0 - 0.02 || a.z1 > ir.z1 + 0.02)) return 'wall';
    return null;
  }
  function showWarn(f) {
    const c = collides(f); if (!c) { warnBox.visible = false; return null; }
    const a = X.foot(f); warnBox.scale.set(a.x1 - a.x0 + 0.02, a.y1 - a.y0 + 0.02, a.z1 - a.z0 + 0.02); warnBox.position.set((a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, (a.z0 + a.z1) / 2); warnBox.visible = true; FP.invalidate(2);
    return c === 'wall' ? 'It goes into a wall' : c === 'outside' ? 'Outside the flat' : `It hits ${X.nameOf(c)}`;
  }
  X.startPlacing = f => {
    if (!f || FP.walk.on || matchMedia('(pointer: coarse)').matches) return; // phones: tap and drag as before
    placing = f.id; X.placingNow = true; FP.canvas.style.cursor = 'copy';
    FP.toast('Move the mouse to put it where you want, then click. Q / E turn it, Esc cancels.');
  };
  const prevUse = X.useItem; X.useItem = it => { prevUse(it); if (it && it.kind !== 'tile') X.startPlacing(state.furn[state.furn.length - 1]); };
  const prevCab = X.newCabinet; X.newCabinet = k => { prevCab(k); X.startPlacing(state.furn[state.furn.length - 1]); };
  $('tray').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b || ['photo', 'kitchenauto'].includes(b.dataset.f)) return; setTimeout(() => X.startPlacing(state.furn[state.furn.length - 1]), 0); });
  FP.canvas.addEventListener('pointermove', e => {
    if (!placing) return; const f = state.furn.find(q => q.id === placing); if (!f) { placing = null; return; }
    const r = FP.canvas.getBoundingClientRect(); FP.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); FP.ray.setFromCamera(FP.ndc, FP.camera);
    if (!FP.ray.ray.intersectPlane(plane, p3)) return;
    f.x = Math.round(p3.x * 100) / 100; f.z = Math.round(p3.z * 100) / 100; X.onDrag(f, e);
    const g = groupOf(f.id); if (g) { g.position.set(f.x, f.y || 0, f.z); g.rotation.y = -f.rot * Math.PI / 2; }
    const w = showWarn(f); FP.canvas.style.cursor = w ? 'not-allowed' : 'copy'; FP.selectFurn(f.id); FP.invalidate(2);
  });
  const finishPlacing = cancel => {
    const id = placing; placing = null; X.placingNow = false; warnBox.visible = false; FP.canvas.style.cursor = '';
    X.onDragEnd();
    if (cancel) { state.furn = state.furn.filter(q => q.id !== id); FP.selectFurn(null); FP.buildFurniture(); FP.toast('Cancelled.'); }
    FP.save(); FP.invalidate(2);
  };
  const prevClick = X.click;
  X.click = (hit, ud, slot, e) => { if (placing) { const f = state.furn.find(q => q.id === placing); const w = f && collides(f); finishPlacing(false); if (w) FP.toast('Placed, but it overlaps something; see the red box when you move it.'); return true; } return prevClick(hit, ud, slot, e); };
  addEventListener('keydown', e => {
    if (FP.typing(e)) return;
    if (placing && e.key === 'Escape') { e.stopImmediatePropagation(); finishPlacing(true); return; }
    const id = placing || FP.furnSel; if (!id || FP.walk.on) return;
    if (e.code === 'KeyQ' || e.code === 'KeyE') { const f = state.furn.find(q => q.id === id); if (!f) return; f.rot = (((f.rot || 0) + (e.code === 'KeyE' ? 1 : -1) / 6) % 4 + 4) % 4; const g = groupOf(id); if (g) g.rotation.y = -f.rot * Math.PI / 2; FP.selectFurn(id); showWarn(f); FP.invalidate(2); if (!placing) FP.save(); }
  }, true);
  // dragging an existing piece also shows the red box when it hits something
  const prevDrag = X.onDrag; X.onDrag = (f, e) => { prevDrag(f, e); if (!placing) { const w = showWarn(f); if (w) dragWarn = w; } };
  let dragWarn = null; const prevEnd = X.onDragEnd; X.onDragEnd = () => { prevEnd(); if (!placing) { if (dragWarn) FP.toast(dragWarn + '.'); dragWarn = null; setTimeout(() => { warnBox.visible = false; FP.invalidate(2); }, 1500); } };

  /* =====================================================================
     ROOMS AND SAVED VIEWS (top left)
     ===================================================================== */
  const vbtn = X.el(`<div class="hmenu"><button class="hchip dbtn" id="hViews" title="Go to a room or a saved view">📍 <b>Rooms</b> ▾</button><div class="hdrop" id="viewDrop" hidden style="left:0;right:auto"></div></div>`);
  $('hRedo').after(vbtn);
  let views = []; try { views = JSON.parse(localStorage.getItem('fp-views') || '[]'); } catch (e) {}
  const keepViews = () => { try { localStorage.setItem('fp-views', JSON.stringify(views)); } catch (e) {} };
  function flyTo(t, pos) {
    const c = FP.camera, ctl = FP.controls, t0 = ctl.target.clone(), p0 = c.position.clone(), t1 = new THREE.Vector3(...t), p1 = new THREE.Vector3(...pos), T = performance.now();
    (function step() { const k = Math.min(1, (performance.now() - T) / 600), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; ctl.target.lerpVectors(t0, t1, e); c.position.lerpVectors(p0, p1, e); ctl.update(); FP.invalidate(2); if (k < 1) requestAnimationFrame(step); })();
  }
  X.flyToRoom = id => { const r = FP.roomById(id); if (FP.view === 'walk') { FP.walkToRoom(r); return; } if (FP.view !== 'iso') FP.setView('iso'); const cx = r.x + r.w / 2, cz = r.z + r.d / 2, s = Math.max(r.w, r.d); flyTo([cx, 0, cz], [cx + s * 0.9, s * 1.5 + 1.5, cz + s * 1.3]); FP.selectRoom(id, 'all'); };
  function renderViews() {
    $('viewDrop').innerHTML = `<div class="hdrop-h">Rooms</div>${ROOMS.map(r => `<button data-room="${r.id}">${r.id} · ${esc(r.name)}</button>`).join('')}<div class="hdrop-h">My views</div>${views.map((v, i) => `<button data-view="${i}">🎥 ${esc(v.name)}<small data-delv="${i}" title="Delete">✕</small></button>`).join('')}<button data-save>＋ Save this view</button>`;
  }
  $('hViews').onclick = () => { renderViews(); $('viewDrop').hidden = !$('viewDrop').hidden; };
  $('viewDrop').addEventListener('click', e => {
    const d = e.target.closest('[data-delv]'); if (d) { views.splice(+d.dataset.delv, 1); keepViews(); renderViews(); return; }
    const b = e.target.closest('button'); if (!b) return; $('viewDrop').hidden = true;
    if (b.dataset.room) X.flyToRoom(+b.dataset.room);
    if (b.dataset.view) { const v = views[+b.dataset.view]; if (FP.view !== 'iso') FP.setView('iso'); flyTo(v.t, v.p); }
    if (b.dataset.save != null) { const name = prompt('Name for this view', `View ${views.length + 1}`); if (!name) return; const t = FP.controls.target, p = FP.camera.position; views.push({ name, t: [t.x, t.y, t.z], p: [p.x, p.y, p.z] }); keepViews(); FP.toast('View saved. Find it under 📍.'); }
  });
  FP.canvas.addEventListener('pointerdown', () => { $('viewDrop').hidden = true; });

  /* =====================================================================
     ROOM-BY-ROOM PROGRESS
     ===================================================================== */
  X.roomBoard = X.sharedList('rooms', () => { if (!document.getElementById('hub').hidden && X.hubView() === 'rooms') X.openHub('rooms'); });
  const RS = [['plan', '📝 Planning'], ['decided', '✅ Decided'], ['work', '🔨 Work going on'], ['done', '🎉 Finished'], ['checked', '🔍 Checked']];
  const boardOf = id => X.roomBoard.items.find(b => b.id === 'r' + id) || { id: 'r' + id, status: 'plan', todo: [] };
  function viewRooms(hb) {
    const checks = X.runChecks();
    hb.innerHTML = `<p class="hub-lead">Every room at a glance: where it stands, what still has to be decided, and what is on its way.</p><div class="rb-grid">${ROOMS.map(r => {
      const b = boardOf(r.id), si = RS.findIndex(s => s[0] === b.status), open = (b.todo || []).filter(t => !t.done);
      const ph = X.diary.items.filter(d => +d.room === r.id).length, ord = X.orders.items.filter(o => +o.room === r.id && ['idea', 'ordered'].includes(o.status)).length;
      const iss = checks.filter(c => c.sev !== 'info' && FP.roomAtPoint(c.x, c.z) === r.id).length, conf = X.roomConfidence ? X.roomConfidence(r.id) : 'plan';
      return `<div class="rb" data-r="${r.id}"><div class="rb-h"><b>${esc(r.name)}</b><button class="rb-go" data-go title="Show in the model">📍</button></div>
        <div class="hub-bar"><span style="width:${(si + 1) / RS.length * 100}%"></span></div>
        <select data-st>${RS.map(([k, n]) => `<option value="${k}"${b.status === k ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <div class="rb-facts"><span>${conf === 'measured' ? '📏 measured' : '📄 plan sizes'}</span>${iss ? `<span class="bad">⚠️ ${iss}</span>` : ''}${ord ? `<span>📦 ${ord} to buy</span>` : ''}${ph ? `<span>📷 ${ph}</span>` : ''}</div>
        <div class="rb-todo">${(b.todo || []).map((t, i) => `<label class="${t.done ? 'done' : ''}"><input type="checkbox" data-t="${i}" ${t.done ? 'checked' : ''}> ${esc(t.text)}</label>`).join('')}</div>
        <form data-add><input placeholder="Still to decide… (e.g. tile colour)"><button>＋</button></form>${open.length ? `<small class="rb-open">${open.length} open decision${open.length > 1 ? 's' : ''}</small>` : ''}</div>`; }).join('')}</div>`;
    hb.querySelectorAll('.rb').forEach(box => {
      const id = +box.dataset.r, get = () => JSON.parse(JSON.stringify(boardOf(id)));
      box.querySelector('[data-st]').onchange = e => { const b = get(); b.status = e.target.value; X.roomBoard.put(b); };
      box.querySelector('[data-go]').onclick = () => { X.close(document.getElementById('hub')); X.flyToRoom(id); };
      box.querySelectorAll('[data-t]').forEach(c => c.onchange = () => { const b = get(); b.todo[+c.dataset.t].done = c.checked; X.roomBoard.put(b); });
      box.querySelector('[data-add]').onsubmit = e => { e.preventDefault(); const i = e.target.querySelector('input'), t = i.value.trim(); if (!t) return; const b = get(); b.todo = [...(b.todo || []), { text: t, done: false, by: X.me() }]; X.roomBoard.put(b); };
    });
  }
  X.hubExtra.unshift({ v: 'rooms', ico: '🏠', t: 'Rooms', sub: () => { const d = ROOMS.filter(r => ['done', 'checked'].includes(boardOf(r.id).status)).length; return `${d} of ${ROOMS.length} rooms finished`; }, prog: () => ROOMS.reduce((a, r) => a + (RS.findIndex(s => s[0] === boardOf(r.id).status) + 1) / RS.length, 0) / ROOMS.length, view: viewRooms });

  /* =====================================================================
     TIMELINE CHART (Frappe Gantt, MIT)
     ===================================================================== */
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-gantt]'); if (!b) return;
    const box = document.querySelector('#hub .tl-gantt'); if (!box) return;
    if (box.dataset.chart) { X.openHub('timeline'); return; }
    b.textContent = 'Loading…';
    try {
      css(CDN + 'frappe-gantt@0.6.1/dist/frappe-gantt.css'); await script(CDN + 'frappe-gantt@0.6.1/dist/frappe-gantt.min.js');
      const items = X.timeline.items.filter(t => t.start).sort((a, b2) => a.start.localeCompare(b2.start));
      const add = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
      box.innerHTML = '<div class="gx-gantt"></div>'; box.dataset.chart = 1; b.textContent = '☰ List view';
      new window.Gantt(box.firstChild, items.map(t => ({ id: t.id, name: t.name, start: t.start, end: add(t.start, Math.max(1, +t.days || 1) - 1), progress: t.status === 'done' ? 100 : t.status === 'doing' ? 50 : 0 })), {
        view_mode: 'Day', bar_height: 22, padding: 14, language: 'en',
        on_date_change: (task, start, end) => { const t = { ...X.timeline.items.find(x => x.id === task.id) }; const s = new Date(start.getTime() - start.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); t.start = s; t.days = Math.max(1, Math.round((end - start) / 864e5)); X.timeline.items.splice(X.timeline.items.findIndex(x => x.id === t.id), 1, t); X.timeline.put(t); },
        on_progress_change: (task, prog) => { const t = { ...X.timeline.items.find(x => x.id === task.id) }; t.status = prog >= 99 ? 'done' : prog > 0 ? 'doing' : 'todo'; X.timeline.put(t); },
      });
      box.insertAdjacentHTML('beforeend', '<p class="hub-note">Drag a bar to move a job, drag its end to change how long it takes, drag the inside to set progress.</p>');
    } catch (er) { b.textContent = '📊 Chart view'; FP.toast(er.message); }
  });

  /* =====================================================================
     READ LABELS, RECEIPTS AND BARCODES (Tesseract.js, ZXing)
     ===================================================================== */
  let tess = null;
  async function ocr(file) {
    FP.toast('Reading the text… (the first time takes a little longer)');
    tess = tess || import(CDN + 'tesseract.js@5.1.1/dist/tesseract.esm.min.js');
    const T = (await tess).default || (await tess);
    const { data } = await T.recognize(file, 'slv+eng');
    return data.text || '';
  }
  const priceIn = t => { const m = [...t.matchAll(/(\d{1,5}(?:[.,]\d{2}))\s*(?:€|eur)/gi)].map(x => parseFloat(x[1].replace('.', '').replace(',', '.'))).filter(v => v > 0); return m.length ? m : [...t.matchAll(/€\s*(\d{1,5}(?:[.,]\d{2})?)/g)].map(x => parseFloat(x[1].replace(',', '.'))); };
  const sizeIn = t => { const m = t.match(/(\d{2,3}(?:[.,]\d)?)\s*[x×]\s*(\d{2,3}(?:[.,]\d)?)(?:\s*[x×]\s*(\d{2,3}(?:[.,]\d)?))?\s*(cm|mm)?/i); if (!m) return null; const k = /mm/i.test(m[4] || '') ? 0.1 : 1; return [m[1], m[2], m[3]].map(v => v ? Math.round(parseFloat(v.replace(',', '.')) * k * 10) / 10 : null); };
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-srocr],[data-vocr]'); if (!b) return;
    try {
      if (b.dataset.srocr != null) {
        const sr = X.sr.get(); if (!sr.file) { FP.toast('Take a photo of the label first.'); return; }
        b.disabled = true; b.textContent = 'Reading…'; const t = await ocr(sr.file), pr = priceIn(t), sz = sizeIn(t);
        const firstLine = t.split('\n').map(x => x.trim()).filter(x => x.length > 3 && /[A-Za-zČŠŽčšž]{3}/.test(x))[0];
        const box = t.match(/(\d+[.,]\d+)\s*m\s*[2²]/i);
        X.sr.set({ name: sr.name || firstLine || '', price: sr.price ?? (pr.length ? pr[pr.length - 1] : null), w: sr.w || (sz && sz[0]), d: sr.d || (sz && sz[1]), h: sr.h || (sz && sz[2]), box: sr.box || (box ? parseFloat(box[1].replace(',', '.')) : null), kind: sr.kind || (/m\s*[2²]|plošč|tile/i.test(t) ? 'tile' : 'furniture') });
        FP.toast(pr.length || sz ? 'Filled in what I could read. Please check it.' : 'Could not read a price or size. Type them in.');
      } else {
        const d = X.vault.items.find(x => x.id === b.dataset.vocr); if (!d) return; if (!/image/.test(d.type || '')) { FP.toast('Reading works on photos of documents.'); return; }
        b.textContent = '…'; const blob = await (await fetch(d.url)).blob(), t = await ocr(blob), pr = priceIn(t);
        const dt = t.match(/(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d{2})/); const total = t.match(/(skupaj|za plačilo|total|znesek)[^\d]{0,20}(\d{1,6}[.,]\d{2})/i);
        const amount = total ? parseFloat(total[2].replace('.', '').replace(',', '.')) : (pr.length ? Math.max(...pr) : null);
        X.vault.put({ ...d, amount: d.amount ?? amount, date: dt ? `${dt[3]}-${dt[2].padStart(2, '0')}-${dt[1].padStart(2, '0')}` : d.date, text: t.slice(0, 2000) });
        FP.toast(amount ? `Found ${X.eur(amount)}. Check it.` : 'No amount found.');
      }
    } catch (er) { FP.toast('Could not read it: ' + er.message); b.disabled = false; }
  });
  let zx = null;
  X.readBarcode = async file => {
    zx = zx || import(CDN + '@zxing/browser@0.1.5/+esm');
    const Z = await zx, url = URL.createObjectURL(file);
    try { const r = await new Z.BrowserMultiFormatReader().decodeFromImageUrl(url); return r && r.getText(); } catch (e) { return null; } finally { URL.revokeObjectURL(url); }
  };

  /* =====================================================================
     MARK UP SITE PHOTOS (Konva) AND 360° PHOTOS (Pannellum)
     ===================================================================== */
  const mk = X.overlay('markup', '✏️ Mark up the photo');
  document.addEventListener('click', async e => {
    const m = e.target.closest && e.target.closest('[data-markup],[data-pano],[data-unmark]'); if (!m) return;
    const id = m.dataset.markup || m.dataset.pano || m.dataset.unmark, d = X.diary.items.find(x => x.id === id); if (!d) return;
    if (m.dataset.unmark) { X.diary.put({ ...d, url: d.orig, orig: null }); X.close(document.getElementById('photoView')); return; }
    if (m.dataset.pano) {
      const b = mk.querySelector('.gx-body'); mk.querySelector('.gx-title').textContent = '🌐 360° photo'; X.open(mk); b.innerHTML = '<div id="pano" style="width:100%;height:min(70vh,620px);border-radius:14px;overflow:hidden"></div>';
      try { css(CDN + 'pannellum@2.5.6/build/pannellum.css'); await script(CDN + 'pannellum@2.5.6/build/pannellum.js'); window.pannellum.viewer('pano', { type: 'equirectangular', panorama: d.url, autoLoad: true, compass: false }); } catch (er) { b.innerHTML = `<p class="sh-err">${esc(er.message)}</p>`; }
      return;
    }
    mk.querySelector('.gx-title').textContent = '✏️ Mark up the photo'; X.open(mk); const b = mk.querySelector('.gx-body');
    b.innerHTML = `<div class="mk-tools"><button data-t="arrow" class="on">➜ Arrow</button><button data-t="ring">◯ Circle</button><button data-t="pen">✎ Draw</button><button data-t="text">T Text</button>${['#ff3b30', '#ffd43b', '#34c759', '#0a84ff', '#ffffff'].map((c, i) => `<button class="gdot${i ? '' : ' on'}" data-c="${c}" style="background:${c}"></button>`).join('')}<button data-t="undo">↶</button><button class="pill gold" data-t="save">💾 Save</button></div><div id="mkStage" class="mk-stage"><div class="sh-busy"><div class="sh-spin"></div></div></div>`;
    try {
      await script(CDN + 'konva@9.3.6/konva.min.js'); const K = window.Konva;
      const img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = d.url; });
      const host = $('mkStage'); host.innerHTML = ''; const W = Math.min(host.clientWidth || 900, 1000), k = W / img.width, H = img.height * k;
      const st = new K.Stage({ container: host, width: W, height: H }), base = new K.Layer(), draw = new K.Layer(); st.add(base, draw); base.add(new K.Image({ image: img, width: W, height: H }));
      let tool = 'arrow', color = '#ff3b30', cur = null, start = null;
      b.querySelector('.mk-tools').onclick = async ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.c) { color = t.dataset.c; b.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === t)); return; }
        if (t.dataset.t === 'undo') { const ch = draw.getChildren(); if (ch.length) ch[ch.length - 1].destroy(); return; }
        if (t.dataset.t === 'save') { t.disabled = true; t.textContent = 'Saving…'; try { const k2 = img.width / W, url = st.toDataURL({ pixelRatio: Math.min(3, k2), mimeType: 'image/jpeg', quality: .88 }); const blob = await (await fetch(url)).blob(); const up = await X.upload(new File([blob], 'markup.jpg', { type: 'image/jpeg' })); X.diary.put({ ...d, orig: d.orig || d.url, url: up }); X.close(mk); X.close(document.getElementById('photoView')); FP.toast('Marked-up photo saved. "↩ Original" brings the plain one back.'); } catch (er) { FP.toast('Saving failed: ' + er.message); t.disabled = false; t.textContent = '💾 Save'; } return; }
        tool = t.dataset.t; b.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === t));
      };
      st.on('pointerdown', () => { const p = st.getPointerPosition(); start = p;
        if (tool === 'text') { const txt = prompt('Text'); if (txt) draw.add(new K.Text({ x: p.x, y: p.y, text: txt, fontSize: Math.max(18, W / 30), fill: color, fontStyle: 'bold', shadowColor: '#000', shadowBlur: 4 })); return; }
        cur = tool === 'arrow' ? new K.Arrow({ points: [p.x, p.y, p.x, p.y], stroke: color, fill: color, strokeWidth: Math.max(4, W / 180), pointerLength: 16, pointerWidth: 16 })
          : tool === 'ring' ? new K.Ellipse({ x: p.x, y: p.y, radiusX: 1, radiusY: 1, stroke: color, strokeWidth: Math.max(4, W / 180) })
          : new K.Line({ points: [p.x, p.y], stroke: color, strokeWidth: Math.max(4, W / 200), lineCap: 'round', lineJoin: 'round', tension: .4 });
        draw.add(cur); });
      st.on('pointermove', () => { if (!cur) return; const p = st.getPointerPosition();
        if (tool === 'arrow') cur.points([start.x, start.y, p.x, p.y]); else if (tool === 'ring') { cur.x((start.x + p.x) / 2); cur.y((start.y + p.y) / 2); cur.radiusX(Math.abs(p.x - start.x) / 2); cur.radiusY(Math.abs(p.y - start.y) / 2); } else cur.points(cur.points().concat([p.x, p.y])); });
      st.on('pointerup pointerleave', () => { cur = null; });
    } catch (er) { b.querySelector('#mkStage').innerHTML = `<p class="sh-err">Could not open the editor: ${esc(er.message)}</p>`; }
  });

  /* =====================================================================
     REALISTIC REFLECTIONS (Poly Haven HDRI, CC0) — switch in ⋯
     ===================================================================== */
  let hdr = null, envOrig = FP.scene.environment;
  async function setReal(on) {
    if (!on) { FP.scene.environment = envOrig; FP.invalidate(3); localStorage.setItem('fp-real', '0'); return; }
    try {
      if (!hdr) { FP.toast('Loading realistic light (about 1.5 MB)…'); const t = await new RGBELoader().loadAsync('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/lebombo_1k.hdr'); t.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(FP.renderer); hdr = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); }
      FP.scene.environment = hdr; FP.invalidate(3); localStorage.setItem('fp-real', '1'); FP.toast('Realistic light on (HDRI: Poly Haven, CC0).');
    } catch (e) { FP.toast('Could not load the realistic light.'); }
  }
  const drop = $('hDrop'), viewH = [...drop.querySelectorAll('.hdrop-h')].find(h => h.textContent === 'View');
  if (viewH) { const b = X.el('<button>✨ Realistic reflections on/off</button>'); b.onclick = () => { drop.hidden = true; setReal(FP.scene.environment !== hdr || !hdr); }; viewH.after(b); }
  if (localStorage.getItem('fp-real') === '1') setTimeout(() => setReal(true), 3000);

  /* =====================================================================
     ON A PHONE AT THE FLAT: big buttons for the things you do on site
     ===================================================================== */
  const phone = matchMedia('(pointer: coarse)').matches;
  const site = X.el(`<button class="site-fab" id="siteFab" ${phone ? '' : 'hidden'} aria-label="On site">🦺</button>`); X.hud.appendChild(site);
  const so = X.overlay('site', '🦺 At the flat', 'gx-small');
  site.onclick = () => {
    so.querySelector('.gx-body').innerHTML = `<div class="site-grid">${[['photo', '📷', 'Take a site photo'], ['measure', '📐', 'Measure a room'], ['showroom', '🏬', 'In a shop: add a product'], ['orders', '📦', 'Deliveries'], ['rooms', '🏠', 'Room progress'], ['note', '📌', 'Pin a note'], ['vault', '🧾', 'Save a receipt'], ['checks', '✅', 'Checks']].map(([k, i, t]) => `<button data-s="${k}"><i>${i}</i>${t}</button>`).join('')}</div>`;
    so.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { X.close(so); const k = b.dataset.s;
      if (k === 'photo') { FP.setSlot('note'); document.querySelector('#tray [data-dm=photo]')?.click(); FP.toast('Tap where you are standing in the model.'); }
      else if (k === 'note') FP.setSlot('note'); else X.openHub(k === 'measure' ? 'wizard' : k); });
    X.open(so);
  };
  // a phone also gets the site button in the ⋯ menu, for tablets in landscape
  const appH = [...drop.querySelectorAll('.hdrop-h')].find(h => h.textContent === 'App');
  if (appH) { const b = X.el('<button>🦺 On-site quick buttons</button>'); b.onclick = () => { drop.hidden = true; site.hidden = false; site.click(); }; appH.after(b); }
}
