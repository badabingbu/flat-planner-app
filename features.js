// Flat planner add-ons: shop items with real 3D models, the item card, snapping with live distances,
// tile patterns and grout, and the shared helpers the other add-on files use.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoundedBoxGeometry as RBox } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { initBuild } from './build.js';
import { initShop } from './shop.js';
import { initProject } from './project.js';
import { initRecords } from './records.js';
import { initCabinets } from './cabinets.js';
import { initExtras } from './extras.js';
import { initUI } from './ui.js';
import { initGame } from './game.js';
import { initRound2 } from './round2.js';

export async function start(FP) {
  const X = window.FPX = window.FPX || {};
  const { THREE, state, $, esc } = FP;
  X.FP = FP; X.htmlToPdf = htmlToPdf;

  /* ---------- small UI helpers shared by all add-ons ---------- */
  X.el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  X.hud = document.querySelector('.hud');
  X.eur = v => '€' + (Math.round(v * 100) / 100).toLocaleString('sl-SI', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  X.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  X.me = () => (window.flatUser && window.flatUser.name) || 'Me';
  X.call = async (body) => {
    const sb = window.flatSb; if (!sb) throw new Error('Not connected to the family server.');
    const { data, error } = await sb.functions.invoke('import-product', { body });
    if (error) { let msg = error.message; try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) {} throw new Error(msg); }
    if (data && data.error) throw new Error(data.error);
    return data;
  };
  X.db = await FP.capUse('db');
  // a simple shared list stored on the family server, with a copy on this device
  X.sharedList = (name, onChange) => {
    const key = 'fp-' + name.replace(/\W/g, '-');
    let items = []; try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
    const api = {
      get items() { return items; },
      put(item) { item.updatedAt = Date.now(); const i = items.findIndex(x => x.id === item.id); if (i >= 0) items[i] = item; else items.push(item); keep(); if (X.db) X.db.doc(`family/${name}/${item.id}`).set(item).catch(() => {}); onChange && onChange(items); },
      remove(id) { items = items.filter(x => x.id !== id); keep(); if (X.db) X.db.doc(`family/${name}/${id}`).delete().catch(() => {}); onChange && onChange(items); },
    };
    const keep = () => { try { localStorage.setItem(key, JSON.stringify(items)); } catch (e) {} };
    if (X.db) try {
      X.db.collection(`family/${name}`).onSnapshot(snap => {
        const remote = snap.docs.map(d => d.data()).filter(Boolean);
        // anything made on this device while offline goes up; the server copy wins otherwise
        items.filter(x => !remote.some(r => r.id === x.id) && !x.syncedOnce).forEach(x => { x.syncedOnce = true; X.db.doc(`family/${name}/${x.id}`).set(x).catch(() => {}); remote.push(x); });
        items = remote.map(r => ({ ...r, syncedOnce: true })); keep(); onChange && onChange(items);
      }, () => {});
    } catch (e) {}
    setTimeout(() => onChange && onChange(items), 0);
    return api;
  };
  X.overlay = (id, title, cls = '') => {
    let o = document.getElementById(id);
    if (!o) {
      o = X.el(`<div class="gx-over ${cls}" id="${id}" hidden><div class="gx-win" role="dialog" aria-label="${esc(title)}"><div class="gx-head"><button class="gx-back" hidden aria-label="Back">‹</button><h2 class="gx-title">${esc(title)}</h2><div class="gx-tools"></div><button class="gx-x" aria-label="Close">✕</button></div><div class="gx-body"></div></div></div>`);
      document.body.appendChild(o);
      o.querySelector('.gx-x').onclick = () => X.close(o);
      o.addEventListener('pointerdown', e => { if (e.target === o) X.close(o); });
    }
    return o;
  };
  X.open = o => { o.hidden = false; document.body.classList.add('gx-modal'); };
  X.close = o => { o.hidden = true; if (!document.querySelector('.gx-over:not([hidden])')) document.body.classList.remove('gx-modal'); if (o.onclose) o.onclose(); };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; const o = [...document.querySelectorAll('.gx-over:not([hidden])')].pop(); if (o) { e.stopImmediatePropagation(); X.close(o); } }, true);

  /* ---------- 3D models from shops ---------- */
  const map = JSON.parse(document.querySelector('script[type=importmap]').textContent).imports;
  const draco = new DRACOLoader(); draco.setDecoderPath(map['three/addons/'] + 'libs/draco/gltf/');
  const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
  const models = new Map();
  // three-mesh-bvh (MIT, github.com/gkjohnson/three-mesh-bvh): fast picking on detailed shop models, so
  // hovering and dragging stay smooth even with many IKEA pieces in the room. Optional: skipped if it fails to load.
  const bvh = import('three-mesh-bvh').catch(() => null);
  X.bvhRay = null;
  bvh.then(m => { if (m) X.bvhRay = m.acceleratedRaycast; });
  const withBVH = scene => bvh.then(m => { if (m) scene.traverse(o => { if (o.isMesh && o.geometry && !o.geometry.boundsTree) { try { o.geometry.boundsTree = new m.MeshBVH(o.geometry); } catch (e) {} } }); return scene; });
  X.loadModel = url => {
    if (!models.has(url)) models.set(url, new Promise((res, rej) => loader.load(url, g => res(g.scene), undefined, rej)).then(withBVH).catch(e => { models.delete(url); throw e; }));
    return models.get(url);
  };
  const ready = new Map();
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: .7 });
  const texCache = new Map();
  const imgTex = url => { if (!texCache.has(url)) { const t = new THREE.TextureLoader().load(url, () => FP.invalidate(3)); t.colorSpace = THREE.SRGBColorSpace; texCache.set(url, t); } return texCache.get(url); };
  X.furnBody = (f, g, w, d, h) => {
    if (f.glb) {
      const sc = ready.get(f.glb);
      if (sc) {
        const m = sc.clone(true), box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const k = new THREE.Vector3(w / (size.x || 1), h / (size.y || 1), d / (size.z || 1));
        m.position.set(-c.x * k.x, -box.min.y * k.y, -c.z * k.z); m.scale.copy(k);
        m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (X.bvhRay && o.geometry.boundsTree) o.raycast = X.bvhRay; } });
        g.add(m); return;
      }
      X.loadModel(f.glb).then(s => { ready.set(f.glb, s); FP.buildFurniture(); FP.invalidate(4); }).catch(() => { f.glbFailed = true; });
    }
    // no 3D model from the shop: a block at the real size, coloured like the piece, with the product photo
    // (cropped to just the piece, white background removed) on the front
    if (f.glb && !f.glbFailed) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0xd9d4ca, transparent: true, opacity: .35 })); b.position.y = h / 2; g.add(b); return; }
    const look = f.image ? photoLook(f.image) : null;
    if (f.image && !look) { photoLookLoad(f.image).then(() => { FP.buildFurniture(); FP.invalidate(3); }).catch(() => {}); }
    const side = new THREE.MeshStandardMaterial({ color: look ? look.color : 0xd9d4ca, roughness: .6 });
    const b = new THREE.Mesh(new RBox(w, h, d), side); b.position.y = h / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
    if (look) {
      // keep the picture's proportions inside the front face
      const ar = look.w / look.h, fw = Math.min(w * .98, h * .98 * ar), fh = fw / ar;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ map: look.tex, transparent: true, alphaTest: .4, roughness: .6 }));
      p.position.set(0, fh / 2 + Math.max(0, (h - fh) / 2) * 0, d / 2 + 0.004); p.position.y = Math.min(h - fh / 2, Math.max(fh / 2, h / 2)); g.add(p);
    }
  };
  // the product photo, cropped to the piece and with its white background made see-through
  const looks = new Map(), loading = new Map();
  const photoLook = url => looks.get(url) || null;
  const photoLookLoad = url => {
    if (loading.has(url)) return loading.get(url);
    const pr = new Promise((res, rej) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        try {
          const S = 512, k = Math.min(1, S / Math.max(im.width, im.height)), W = Math.round(im.width * k), H = Math.round(im.height * k);
          const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(im, 0, 0, W, H);
          const id = g.getImageData(0, 0, W, H), dd = id.data; let x0 = W, y0 = H, x1 = 0, y1 = 0, r = 0, gg = 0, b = 0, n = 0;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, wd = 765 - dd[i] - dd[i + 1] - dd[i + 2];
            if (wd < 30) dd[i + 3] = 0; else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; r += dd[i]; gg += dd[i + 1]; b += dd[i + 2]; n++; } }
          g.putImageData(id, 0, 0);
          if (!n) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; n = 1; r = gg = b = 217; }
          const cw = x1 - x0 + 1, ch = y1 - y0 + 1, out = document.createElement('canvas'); out.width = cw; out.height = ch; out.getContext('2d').drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
          const tex = new THREE.CanvasTexture(out); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
          looks.set(url, { tex, w: cw, h: ch, color: new THREE.Color(`rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`) }); res();
        } catch (e) { rej(e); }
      };
      im.onerror = rej; im.src = url;
    });
    loading.set(url, pr); return pr;
  };

  /* ---------- footprints, used by snapping, checks and walls ---------- */
  X.foot = f => {
    const dm = FP.dimsOf(f), a = (f.rot || 0) * Math.PI / 2, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a));
    const hw = (dm.w * ca + dm.d * sa) / 2, hd = (dm.w * sa + dm.d * ca) / 2;
    return { x0: f.x - hw, x1: f.x + hw, z0: f.z - hd, z1: f.z + hd, y0: f.y || 0, y1: (f.y || 0) + dm.h, hw, hd };
  };
  X.flat = f => ['rug', 'curtain', 'blind'].includes(f.type) || f.flat;
  X.nameOf = f => f.name || (FP.FURN[f.type] || FP.FURN.model).name;

  /* ---------- the item card (replaces the old bar) ---------- */
  const card = X.el(`<div class="gx-card" id="insp" hidden></div>`); X.hud.appendChild(card);
  let cardFor = null;
  X.onFurnSel = f => {
    if (!f) { card.hidden = true; cardFor = null; return; }
    if (cardFor === f.id && !card.hidden) { syncCard(f); return; }
    cardFor = f.id; renderCard(f); card.hidden = false;
  };
  const cm = v => Math.round(v * 100);
  function renderCard(f) {
    const dm = FP.dimsOf(f), icon = FP.FURN_ICON[f.type] || (f.type === 'photo' ? '📷' : '📦');
    const deg = Math.round(((f.rot || 0) * 90) % 360 + 360) % 360;
    card.innerHTML = `
      <div class="ic-head">${f.image ? `<img src="${esc(f.image)}" alt="">` : `<i>${icon}</i>`}<div><b>${esc(X.nameOf(f))}</b><small>${f.shop ? esc(f.shop) + (f.price ? ' · ' + X.eur(f.price) : '') : 'Tap and drag it in the model'}</small></div><button class="ic-x" data-a="close" aria-label="Close">✕</button></div>
      <div class="ic-grid">
        <label>Width<input type="number" data-k="w" value="${cm(dm.w)}" min="5" step="1"></label>
        <label>Depth<input type="number" data-k="d" value="${cm(dm.d)}" min="2" step="1"></label>
      </div>
      <div class="ic-rot"><span>Turn</span><button data-a="rl" aria-label="Turn left 90°">⟲</button><input type="range" min="0" max="345" step="15" value="${deg}" data-k="rot" aria-label="Angle"><output>${deg}°</output><button data-a="rr" aria-label="Turn right 90°">⟳</button></div>
      <div class="ic-actions main"><button data-a="fit" title="Push it against the nearest wall">⇲ To the wall</button><button data-a="del" class="danger" title="Remove (Delete key)">🗑 Remove</button></div>
      <details class="ic-more"><summary>More options</summary>
      <div class="ic-grid">
        <label>Height<input type="number" data-k="h" value="${cm(dm.h)}" min="1" step="1"></label>
        <label>Off floor<input type="number" data-k="y" value="${cm(f.y || 0)}" min="0" max="280" step="1"></label>
      </div><p class="ic-unit">Sizes in cm. "Off floor" lifts wall-hung pieces like shelves, mirrors and wall cabinets.</p>
      <div class="ic-row">
        <label class="ic-price">€<input type="number" data-k="price" value="${f.price ?? ''}" min="0" step="1" placeholder="price"></label>
        ${f.url ? `<a class="ic-btn" href="${esc(f.url)}" target="_blank" rel="noopener">🔗 Shop page</a>` : ''}
      </div>
      <div class="ic-actions">
        <button data-a="flip" title="Mirror left and right">⇋ Mirror</button>
        <button data-a="dup" title="Make a copy">⧉ Copy</button>
        <button data-a="ar" title="See it in your real room on a phone">📱 AR</button>
      </div></details>`;
  }
  function syncCard(f) {
    const dm = FP.dimsOf(f), set = (k, v) => { const i = card.querySelector(`[data-k="${k}"]`); if (i && document.activeElement !== i) i.value = v; };
    set('w', cm(dm.w)); set('d', cm(dm.d)); set('h', cm(dm.h)); set('y', cm(f.y || 0));
    const deg = Math.round(((f.rot || 0) * 90) % 360 + 360) % 360; set('rot', deg); const o = card.querySelector('output'); if (o) o.textContent = deg + '°';
  }
  const cur = () => state.furn.find(q => q.id === FP.furnSel);
  const groupOf = id => FP.furnG.children.find(c => c.userData.furnId === id);
  card.addEventListener('input', e => {
    const f = cur(), k = e.target.dataset.k; if (!f || !k) return;
    if (k === 'rot') { f.rot = (+e.target.value) / 90; const g = groupOf(f.id); if (g) g.rotation.y = -f.rot * Math.PI / 2; card.querySelector('output').textContent = e.target.value + '°'; FP.selectFurn(f.id); FP.invalidate(2); }
    if (k === 'y') { f.y = Math.max(0, +e.target.value || 0) / 100; const g = groupOf(f.id); if (g) g.position.y = f.y; FP.selectFurn(f.id); FP.invalidate(2); }
  });
  card.addEventListener('change', e => {
    const f = cur(), k = e.target.dataset.k; if (!f || !k) return;
    const v = +e.target.value;
    if (['w', 'd', 'h'].includes(k)) { f[k] = Math.max(1, v || 1) / 100; FP.buildFurniture(); }
    if (k === 'price') { f.price = e.target.value === '' ? null : Math.max(0, v); }
    FP.save(); FP.selectFurn(f.id);
  });
  card.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const f = cur(); if (!f) return;
    const a = b.dataset.a;
    if (a === 'close') { FP.selectFurn(null); return; }
    if (a === 'rl' || a === 'rr') { f.rot = Math.round(((f.rot || 0) + (a === 'rr' ? 1 : -1)) * 6) / 6; f.rot = ((f.rot % 4) + 4) % 4; FP.buildFurniture(); FP.selectFurn(f.id); FP.save(); renderCard(f); }
    if (a === 'fit') { FP.snapFurn(f); FP.buildFurniture(); FP.selectFurn(f.id); FP.save(); renderCard(f); }
    if (a === 'flip') { f.flip = !f.flip; FP.buildFurniture(); FP.selectFurn(f.id); FP.save(); }
    if (a === 'dup') { const c = JSON.parse(JSON.stringify(f)); c.id = 'f' + X.uid(); c.x += 0.3; c.z += 0.3; state.furn.push(c); FP.buildFurniture(); FP.selectFurn(c.id); FP.save(); FP.toast('Copied. Drag the copy into place.'); }
    if (a === 'ar') X.showAR && X.showAR(f);
    if (a === 'del') { state.furn = state.furn.filter(q => q.id !== f.id); FP.selectFurn(null); FP.buildFurniture(); FP.save(); FP.toast('Removed. ↶ brings it back.'); }
  });

  /* ---------- snapping and live distances while dragging ---------- */
  const guides = new THREE.Group(); FP.scene.add(guides);
  const gMat = new THREE.LineBasicMaterial({ color: 0xffd43b, depthTest: false, transparent: true });
  const labelCache = new Map();
  const label = (text) => {
    let tex = labelCache.get(text);
    if (!tex) { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const g = c.getContext('2d'); g.fillStyle = 'rgba(16,20,24,.85)'; g.beginPath(); g.roundRect(2, 2, 124, 44, 14); g.fill(); g.fillStyle = '#ffd43b'; g.font = '700 26px Figtree, system-ui'; g.textAlign = 'center'; g.fillText(text, 64, 33); tex = new THREE.CanvasTexture(c); labelCache.set(text, tex); if (labelCache.size > 300) labelCache.clear(); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.scale.set(0.42, 0.16, 1); s.renderOrder = 30; return s;
  };
  const clearGuides = () => { while (guides.children.length) { const o = guides.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== gMat) o.material.dispose(); } };
  let fadeT = 0;
  X.onDrag = (f, e) => {
    clearTimeout(fadeT); clearGuides();
    const rid = FP.roomAtPoint(f.x, f.z); if (!rid) return;
    const ir = FP.interior(FP.roomById(rid)), free = !(e && e.altKey);
    let p = X.foot(f);
    const obstacles = state.furn.filter(q => q.id !== f.id && !X.flat(q) && FP.roomAtPoint(q.x, q.z) === rid).map(X.foot)
      .filter(o => !(o.y1 <= p.y0 + 0.01 || o.y0 >= p.y1 - 0.01));
    (X.partitionBoxes ? X.partitionBoxes() : []).forEach(b => obstacles.push(b));
    if (free && !X.flat(f)) {
      const S = 0.08; // snap within 8 cm
      if (Math.abs(p.x0 - ir.x0) < S) f.x += ir.x0 - p.x0 + 0.005; else if (Math.abs(p.x1 - ir.x1) < S) f.x += ir.x1 - p.x1 - 0.005;
      if (Math.abs(p.z0 - ir.z0) < S) f.z += ir.z0 - p.z0 + 0.005; else if (Math.abs(p.z1 - ir.z1) < S) f.z += ir.z1 - p.z1 - 0.005;
      p = X.foot(f);
      for (const o of obstacles) {
        const overZ = p.z1 > o.z0 - 0.3 && p.z0 < o.z1 + 0.3, overX = p.x1 > o.x0 - 0.3 && p.x0 < o.x1 + 0.3;
        if (overZ) { if (Math.abs(p.x0 - o.x1) < S) f.x += o.x1 - p.x0; else if (Math.abs(p.x1 - o.x0) < S) f.x += o.x0 - p.x1; }
        if (overX) { if (Math.abs(p.z0 - o.z1) < S) f.z += o.z1 - p.z0; else if (Math.abs(p.z1 - o.z0) < S) f.z += o.z0 - p.z1; }
        p = X.foot(f);
      }
      f.x = Math.round(f.x * 1000) / 1000; f.z = Math.round(f.z * 1000) / 1000; p = X.foot(f);
    }
    // distance to the first wall or piece in each direction
    const y = 0.05, dirs = [
      { lim: ir.x0, axis: 'x', sgn: -1, from: p.x0 }, { lim: ir.x1, axis: 'x', sgn: 1, from: p.x1 },
      { lim: ir.z0, axis: 'z', sgn: -1, from: p.z0 }, { lim: ir.z1, axis: 'z', sgn: 1, from: p.z1 }];
    dirs.forEach(dd => {
      let to = dd.lim;
      obstacles.forEach(o => {
        if (dd.axis === 'x' && o.z1 > p.z0 && o.z0 < p.z1) { if (dd.sgn < 0 && o.x1 <= p.x0 + 1e-3 && o.x1 > to) to = o.x1; if (dd.sgn > 0 && o.x0 >= p.x1 - 1e-3 && o.x0 < to) to = o.x0; }
        if (dd.axis === 'z' && o.x1 > p.x0 && o.x0 < p.x1) { if (dd.sgn < 0 && o.z1 <= p.z0 + 1e-3 && o.z1 > to) to = o.z1; if (dd.sgn > 0 && o.z0 >= p.z1 - 1e-3 && o.z0 < to) to = o.z0; }
      });
      const gap = Math.abs(to - dd.from); if (gap < 0.005) return;
      const a = dd.axis === 'x' ? [dd.from, y, f.z] : [f.x, y, dd.from], b = dd.axis === 'x' ? [to, y, f.z] : [f.x, y, to];
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]), gMat); ln.renderOrder = 29; ln.raycast = FP.noRay; guides.add(ln);
      const s = label(Math.round(gap * 100) + ' cm'); s.position.set((a[0] + b[0]) / 2, 0.22, (a[2] + b[2]) / 2); s.raycast = FP.noRay; guides.add(s);
    });
    FP.invalidate(2);
  };
  X.onDragEnd = () => { fadeT = setTimeout(() => { clearGuides(); FP.invalidate(2); }, 1600); };

  /* ---------- tiles with a real size, laying pattern and grout ---------- */
  const tileCache = new Map();
  X.tileSurf = s => {
    const img = FP.imgCache.get(s.src); if (!img || !img.width) return null;
    const key = `tile:${s.src.length > 200 ? s.src.slice(0, 80) + s.src.length + s.src.slice(-60) : s.src}|${s.tw}|${s.th}|${s.pattern}|${s.grout}|${s.groutColor}`;
    if (!tileCache.has(key)) {
      const tw = +s.tw || 60, th = +s.th || tw, pat = s.pattern || 'grid', gr = Math.max(0, +s.grout || 0) / 10; // cm
      const pxPerCm = Math.min(6, 1400 / Math.max(tw, th) / (pat === 'grid' ? 1 : 2));
      let pw = tw, ph = th; if (pat === 'brick') ph = th * 2; if (pat === 'third') ph = th * 3; if (pat === 'diag') { pw = ph = tw * Math.SQRT2; }
      const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(pw * pxPerCm)); c.height = Math.max(8, Math.round(ph * pxPerCm));
      const g = c.getContext('2d'); g.fillStyle = s.groutColor || '#d8d6d0'; g.fillRect(0, 0, c.width, c.height);
      const P = v => v * pxPerCm, gp = P(gr) / 2;
      const draw = (x, y, w, h) => { // cover-crop the photo into one tile
        const ar = w / h, iar = img.width / img.height; let sw = img.width, sh = img.height, sx = 0, sy = 0;
        if (iar > ar) { sw = img.height * ar; sx = (img.width - sw) / 2; } else { sh = img.width / ar; sy = (img.height - sh) / 2; }
        g.drawImage(img, sx, sy, sw, sh, x + gp, y + gp, Math.max(1, w - 2 * gp), Math.max(1, h - 2 * gp));
      };
      if (pat === 'grid') draw(0, 0, P(tw), P(th));
      else if (pat === 'brick' || pat === 'third') {
        const rows = pat === 'brick' ? 2 : 3;
        for (let r = 0; r < rows; r++) { const off = (r / rows) * P(tw); for (let k = -1; k <= 1; k++) draw(off + k * P(tw), r * P(th), P(tw), P(th)); }
      } else if (pat === 'diag') {
        const W = c.width; g.save();
        [[0, 0], [W, 0], [0, W], [W, W], [W / 2, W / 2]].forEach(([cx, cy]) => { g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4); draw(-P(tw) / 2, -P(tw) / 2, P(tw), P(tw)); g.restore(); });
        g.restore();
      }
      FP.imgCache.set(key, c); tileCache.set(key, { kind: 'tex', src: key, sizeCm: pw, rot: !!s.rot, color: s.color });
    }
    return tileCache.get(key);
  };
  X.tileProps = () => {
    const b = FP.brush; if (!b.tiled) return { tw: 0 };
    return { tw: b.tw, th: b.th, pattern: b.pattern || 'grid', grout: b.grout ?? 2, groutColor: b.groutColor || '#d8d6d0' };
  };

  /* ---------- the rest ---------- */
  initBuild(FP, X);
  initShop(FP, X);
  initProject(FP, X);
  initCabinets(FP, X);
  initRecords(FP, X);
  initExtras(FP, X);
  initUI(FP, X);
  try { initGame(FP, X); } catch (e) { console.error('game layer', e); }
  try { initRound2(FP, X); } catch (e) { console.error('round 2', e); }
  X.applyGeo(); FP.rebuildAll(); FP.buildFurniture(); FP.invalidate(4);
}

/* ---------- PDF files in the browser (jsPDF, MIT, github.com/parallax/jsPDF) ---------- */
const loadJsPDF = () => window.jspdf ? Promise.resolve(window.jspdf) : new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = new URL('./lib/jspdf.umd.min.js', document.baseURI).href;
  s.onload = () => window.jspdf ? res(window.jspdf) : rej(new Error('jsPDF missing')); s.onerror = rej; document.head.appendChild(s);
});
export async function htmlToPdf(html, name) {
  const { jsPDF } = await loadJsPDF();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 15, maxW = W - 2 * M;
  let y = M;
  const page = need => { if (y + need > 297 - M) { doc.addPage(); y = M; } };
  const text = (t, size, bold, color) => {
    t = (t || '').replace(/\s+/g, ' ').trim(); if (!t) return;
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...(color || [30, 30, 30]));
    const lines = doc.splitTextToSize(t.normalize('NFKD').replace(/[^\x00-\xFF]/g, ''), maxW), lh = size * 0.42;
    lines.forEach(l => { page(lh); doc.text(l, M, y + lh * 0.8); y += lh; }); y += size * 0.15;
  };
  const dom = new DOMParser().parseFromString(html, 'text/html');
  const walk = el => {
    for (const n of el.children) {
      const tag = n.tagName;
      if (tag === 'STYLE' || tag === 'SCRIPT') continue;
      if (tag === 'H1') { text(n.textContent, 20, true, [20, 60, 90]); continue; }
      if (tag === 'H2') { y += 3; text(n.textContent, 14, true, [20, 60, 90]); doc.setDrawColor(200); doc.line(M, y, W - M, y); y += 2; continue; }
      if (tag === 'H3' || tag === 'H4') { text(n.textContent, 11.5, true); continue; }
      if (tag === 'P' || tag === 'SMALL') { text(n.textContent, 10); continue; }
      if (tag === 'LI') { text('•  ' + n.textContent, 10); continue; }
      if (tag === 'TR') { const cells = [...n.children].map(c => c.textContent.trim()); text(cells.join('   |   '), 9.5, n.querySelector('th') != null); continue; }
      if (tag === 'IMG' && /^data:image\/(png|jpe?g)/.test(n.src)) {
        try { const p = doc.getImageProperties(n.src), w = Math.min(maxW, 120), h = w * p.height / p.width; page(h + 2); doc.addImage(n.src, M, y, w, h); y += h + 3; } catch (e) {}
        continue;
      }
      if (n.children.length) walk(n); else text(n.textContent, 10);
    }
  };
  walk(dom.body);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(140); doc.text(`${name}  ·  page ${i} of ${pages}`, M, 290); }
  doc.save(name + '.pdf');
}
