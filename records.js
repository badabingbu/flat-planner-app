// Renovation records: money in stages, purchases and deliveries, a site photo diary pinned in the rooms,
// a document vault, tile layout per wall with cut warnings, measurement confidence and showroom mode on the phone.
export function initRecords(FP, X) {
  const { THREE, state, ROOMS, OPENINGS, $, esc } = FP;
  const eur = v => X.eur(+v || 0);
  const today = () => new Date().toISOString().slice(0, 10);
  const roomOpts = sel => `<option value="">—</option>` + ROOMS.map(r => `<option value="${r.id}"${+sel === r.id ? ' selected' : ''}>${esc(r.name)}</option>`).join('');
  const rn = id => { const r = FP.roomById(+id); return r ? r.name : ''; };
  let assets = null; FP.capUse('assets').then(a => { assets = a; });
  // photos are shrunk before upload; other files go up as they are
  async function upload(file) {
    if (!assets) assets = await FP.capUse('assets');
    if (!assets) throw new Error('Not connected to the family server.');
    let blob = file;
    if (/^image\/(jpeg|png|webp|heic)/.test(file.type)) {
      try { const bmp = await createImageBitmap(file); const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); } catch (e) { blob = file; }
    }
    const r = await assets.upload(blob); return r.url;
  }
  X.upload = f => upload(f);
  const pickFile = (accept, capture) => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.capture = 'environment'; i.onchange = () => res(i.files[0] || null); i.click(); });
  const rerenderIf = v => () => { if (!document.getElementById('hub').hidden && X.hubView() === v) X.openHub(v); };

  /* =====================================================================
     1 + 2. MONEY IN STAGES, PURCHASES AND DELIVERIES
     ===================================================================== */
  X.money = X.sharedList('money', rerenderIf('money'));
  X.orders = X.sharedList('orders', rerenderIf('orders'));
  const STAT = [['idea', '💡 Idea'], ['ordered', '🛒 Ordered'], ['delivered', '📦 Delivered'], ['installed', '✅ Installed'], ['returned', '↩ Returned']];
  const settings = () => X.money.items.find(m => m.id === 'settings') || { id: 'settings', contingency: 10, vat: true };
  function moneyLines() {
    const lines = [];
    // contractor quotes: the chosen quote is "agreed"
    X.timeline.items.forEach(t => { const q = (t.quotes || []).find(x => x.chosen); const best = q || (t.quotes || []).filter(x => x.amount).sort((a, b) => a.amount - b.amount)[0];
      if (best) lines.push({ src: 'quote', id: 'q-' + t.id, name: t.name + (best.from ? ' · ' + best.from : ''), kind: 'labour', est: q ? null : +best.amount, agreed: q ? +q.amount : null, paid: +(t.paid || 0) || null, ref: t.id }); });
    // purchases
    X.orders.items.forEach(o => { if (o.status === 'returned') return; const v = (+o.price || 0) * (+o.qty || 1);
      lines.push({ src: 'order', id: 'o-' + o.id, name: o.name, kind: 'material', est: o.status === 'idea' ? v : null, agreed: o.status !== 'idea' ? v : null, paid: o.paid ? v : null, ref: o.id }); });
    // materials from the plan that are not ordered yet (floors, tiles, paint), from the cost estimate
    try { const c = state.cost, k = 1 + c.waste / 100;
      ROOMS.forEach(r => { const a = FP.roomAreas(r), P = state.prod[r.id] || {}, fp = (P.floor && P.floor.price != null) ? P.floor.price : (c.floor[r.id] ?? 40);
        const v = a.floor * k * fp + a.paint * ((P.wall && P.wall.price != null) ? P.wall.price : c.paint) + a.tile * k * ((P.band && P.band.price != null) ? P.band.price : c.tile);
        if (!X.orders.items.some(o => +o.room === r.id && o.planned)) lines.push({ src: 'plan', id: 'p-' + r.id, name: `${r.name}: floor, paint and tiles (from the plan)`, kind: 'material', est: v, agreed: null, paid: null }); }); } catch (e) {}
    // furniture in the design that is not in the purchase list yet
    state.furn.filter(f => f.price && !X.orders.items.some(o => o.furn === f.id)).forEach(f => lines.push({ src: 'furn', id: 'f-' + f.id, name: X.nameOf(f), kind: 'material', est: +f.price, agreed: null, paid: null, ref: f.id }));
    // your own lines
    X.money.items.filter(m => m.id !== 'settings').forEach(m => lines.push({ src: 'own', id: m.id, name: m.name, kind: m.kind || 'other', est: m.est, agreed: m.agreed, paid: m.paid, note: m.note }));
    return lines;
  }
  const expected = l => l.agreed != null ? +l.agreed : (+l.est || 0);
  function viewMoney(hb) {
    const L = moneyLines(), st = settings();
    const sum = (f, kind) => L.filter(l => !kind || l.kind === kind).reduce((a, l) => a + f(l), 0);
    const est = sum(l => l.agreed == null ? (+l.est || 0) : 0), agr = sum(l => +l.agreed || 0), paid = sum(l => +l.paid || 0), exp = sum(expected), cont = est * (st.contingency || 0) / 100;
    const tile = (t, v, s) => `<div class="mo-tile"><small>${t}</small><b>${eur(v)}</b>${s ? `<em>${s}</em>` : ''}</div>`;
    const groups = [['labour', '👷 Labour'], ['material', '🧱 Materials and furniture'], ['other', '📎 Other']];
    hb.innerHTML = `<div class="mo-tiles">${tile('Expected total', exp + cont, `incl. ${st.contingency || 0}% reserve on estimates`)}${tile('Agreed', agr, 'chosen quotes, ordered items')}${tile('Paid', paid)}${tile('Still to pay', Math.max(0, exp - paid) + cont)}</div>
      <div class="mo-split"><span>👷 Labour ${eur(sum(expected, 'labour'))}</span><span>🧱 Materials ${eur(sum(expected, 'material'))}</span><span>📎 Other ${eur(sum(expected, 'other'))}</span><label>Reserve <input type="number" id="moCont" min="0" max="50" value="${st.contingency || 0}">%</label></div>
      ${groups.map(([k, n]) => { const g = L.filter(l => l.kind === k); return g.length ? `<h3 class="mo-h">${n}</h3><table class="mo-t"><tr><th>What</th><th>Estimate</th><th>Agreed</th><th>Paid</th><th></th></tr>${g.map(l => `<tr data-id="${esc(l.id)}" data-src="${l.src}"><td>${esc(l.name)}<small>${{ quote: 'quote from the timeline', order: 'from purchases', plan: 'from the plan', furn: 'furniture in the design', own: l.note ? esc(l.note) : 'added by hand' }[l.src]}</small></td>
        <td>${l.src === 'own' ? `<input type="number" data-m="est" value="${l.est ?? ''}">` : l.est != null ? eur(l.est) : ''}</td><td>${l.src === 'own' ? `<input type="number" data-m="agreed" value="${l.agreed ?? ''}">` : l.agreed != null ? eur(l.agreed) : ''}</td>
        <td>${l.src === 'own' || l.src === 'quote' ? `<input type="number" data-m="paid" value="${l.paid ?? ''}">` : l.src === 'order' ? `<label class="mo-paid"><input type="checkbox" data-m="opaid" ${l.paid ? 'checked' : ''}> paid</label>` : ''}</td>
        <td>${l.src === 'own' ? '<button data-m="del" title="Remove">✕</button>' : ''}</td></tr>`).join('')}</table>` : ''; }).join('')}
      <form class="mo-add" id="moAdd"><input name="name" placeholder="Add a cost: permit, skip hire, cleaning…" required><select name="kind"><option value="other">Other</option><option value="labour">Labour</option><option value="material">Material</option></select><input name="est" type="number" placeholder="€ estimate"><button class="pill">＋ Add</button></form>
      <p class="hub-note">Each line counts once: what was agreed replaces the estimate, so a quote that becomes an invoice is not counted twice. Prices from shops are the ones shown when you downloaded them; check them before ordering.</p>`;
    $('moCont').onchange = e => X.money.put({ ...st, contingency: Math.max(0, +e.target.value || 0) });
    $('moAdd').onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target); X.money.put({ id: 'm' + X.uid(), name: fd.get('name'), kind: fd.get('kind'), est: fd.get('est') ? +fd.get('est') : null, agreed: null, paid: null, by: X.me() }); };
    hb.querySelectorAll('.mo-t tr[data-id]').forEach(tr => {
      tr.addEventListener('change', e => { const k = e.target.dataset.m, src = tr.dataset.src, id = tr.dataset.id;
        if (src === 'own') { const m = { ...X.money.items.find(x => x.id === id) }; m[k] = e.target.value === '' ? null : +e.target.value; X.money.put(m); }
        if (src === 'quote') { const t = { ...X.timeline.items.find(x => 'q-' + x.id === id) }; t.paid = e.target.value === '' ? null : +e.target.value; X.timeline.put(t); }
        if (src === 'order') { const o = { ...X.orders.items.find(x => 'o-' + x.id === id) }; o.paid = e.target.checked; X.orders.put(o); } });
      const del = tr.querySelector('[data-m=del]'); if (del) del.onclick = () => X.money.remove(tr.dataset.id);
    });
  }
  function viewOrders(hb) {
    const items = [...X.orders.items].sort((a, b) => STAT.findIndex(s => s[0] === a.status) - STAT.findIndex(s => s[0] === b.status) || (a.delivery || '9').localeCompare(b.delivery || '9'));
    const shopItems = state.furn.filter(f => (f.shop || f.price) && !X.orders.items.some(o => o.furn === f.id));
    const late = items.filter(o => o.status === 'ordered' && o.delivery && o.delivery < today());
    hb.innerHTML = `<div class="tl-sum">${STAT.map(([k, n]) => `<span>${n} ${items.filter(o => o.status === k).length}</span>`).join('')}${shopItems.length ? `<button class="pill" id="orFurn">＋ Add the ${shopItems.length} shop piece${shopItems.length > 1 ? 's' : ''} in the design</button>` : ''}<button class="pill" id="orPlan">＋ Add materials from the shopping list</button></div>
      ${late.length ? `<p class="sh-err">⏰ ${late.length} order${late.length > 1 ? 's are' : ' is'} past the delivery date.</p>` : ''}
      <div class="or-list">${items.map(o => `<div class="or ${o.status}" data-id="${o.id}"><button class="or-st" title="Next status">${(STAT.find(s => s[0] === o.status) || STAT[0])[1]}</button>
        <input class="or-name" data-o="name" value="${esc(o.name)}"><input type="number" data-o="qty" value="${o.qty ?? 1}" min="0" step="any" title="Quantity"><input data-o="unit" value="${esc(o.unit || 'pcs')}" title="Unit"><input type="number" data-o="price" value="${o.price ?? ''}" placeholder="€ each" step="any">
        <input data-o="shop" value="${esc(o.shop || '')}" placeholder="shop"><select data-o="room">${roomOpts(o.room)}</select><label title="Delivery date">🚚<input type="date" data-o="delivery" value="${o.delivery || ''}"></label>
        <label class="mo-paid"><input type="checkbox" data-o="paid" ${o.paid ? 'checked' : ''}> paid</label>${o.url ? `<a href="${esc(o.url)}" target="_blank" rel="noopener">↗</a>` : ''}<button data-o="del" title="Remove">✕</button></div>`).join('') || '<div class="hub-empty"><i>🛒</i><p>Nothing in the purchase list yet. Add the shop pieces from your design, the materials from the shopping list, or anything by hand.</p></div>'}</div>
      <form class="mo-add" id="orAdd"><input name="name" placeholder="Add something to buy" required><input name="qty" type="number" value="1" step="any"><input name="price" type="number" placeholder="€ each" step="any"><button class="pill">＋ Add</button></form>`;
    const f = $('orFurn'); if (f) f.onclick = () => shopItems.forEach(x => X.orders.put({ id: 'o' + X.uid(), name: X.nameOf(x), qty: 1, unit: 'pcs', price: x.price ?? null, shop: x.shop || '', url: x.url || '', room: FP.roomAtPoint(x.x, x.z) || '', status: 'idea', furn: x.id, by: X.me() }));
    $('orPlan').onclick = () => { const { agg } = FP.shoppingList(); agg.forEach((a, k) => { if (a.qty < 0.01 || /^(Sockets|Light switches|Breaker|RCD|Cable)/.test(k)) return; if (X.orders.items.some(o => o.name === k)) return;
      X.orders.put({ id: 'o' + X.uid(), name: k, qty: a.unit === 'pcs' ? Math.round(a.qty) : Math.ceil(a.qty * 10) / 10, unit: a.unit, price: null, url: a.extra || '', status: 'idea', planned: true, by: X.me() }); }); };
    $('orAdd').onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target); X.orders.put({ id: 'o' + X.uid(), name: fd.get('name'), qty: +fd.get('qty') || 1, unit: 'pcs', price: fd.get('price') ? +fd.get('price') : null, status: 'idea', by: X.me() }); };
    hb.querySelectorAll('.or').forEach(row => {
      const get = () => ({ ...X.orders.items.find(x => x.id === row.dataset.id) });
      row.querySelector('.or-st').onclick = () => { const o = get(), i = STAT.findIndex(s => s[0] === o.status); o.status = STAT[(i + 1) % (STAT.length - 1)][0]; if (o.status === 'ordered' && !o.ordered) o.ordered = today(); X.orders.put(o); };
      row.addEventListener('change', e => { const k = e.target.dataset.o; if (!k) return; const o = get(); o[k] = k === 'paid' ? e.target.checked : ['qty', 'price'].includes(k) ? (e.target.value === '' ? null : +e.target.value) : e.target.value; X.orders.put(o); });
      row.querySelector('[data-o=del]').onclick = () => X.orders.remove(row.dataset.id);
    });
  }

  /* =====================================================================
     3. SITE PHOTO DIARY, PINNED IN THE ROOMS
     ===================================================================== */
  X.diary = X.sharedList('diary', () => { buildPins(); rerenderIf('diary')(); });
  const TAGS = [['before', '🏚 Before'], ['hidden', '🔧 Hidden work'], ['progress', '🔨 Progress'], ['issue', '⚠️ Problem'], ['after', '✨ After'], ['pano', '🌐 360° photo']];
  const pinG = new THREE.Group(); FP.scene.add(pinG);
  const pinTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#1971c2'; g.beginPath(); g.arc(48, 44, 38, 0, 7); g.fill(); g.font = '44px system-ui'; g.textAlign = 'center'; g.fillText('📷', 48, 60); return new THREE.CanvasTexture(c); })();
  function buildPins() {
    FP.clearGroup(pinG);
    X.diary.items.forEach(d => { if (!d.p) return; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pinTex, depthTest: false })); s.scale.set(0.3, 0.3, 1); s.position.set(d.p[0], Math.max(0.4, d.p[1]) + 0.15, d.p[2]); s.renderOrder = 35; s.userData.diary = d.id; pinG.add(s); });
    pinG.visible = showPins; FP.invalidate(2);
  }
  let showPins = true, diaryMode = false;
  async function addPhotoAt(point) {
    const file = await pickFile('image/*', true); if (!file) return;
    const rid = FP.roomAtPoint(point.x, point.z); FP.toast('Uploading the photo…');
    try { const url = await upload(file); const d = { id: 'd' + X.uid(), url, p: [point.x, point.y, point.z], room: rid || '', at: Date.now(), date: today(), by: X.me(), tag: 'progress', text: '' }; X.diary.put(d); openPhoto(d.id); }
    catch (e) { FP.toast('Upload failed: ' + e.message); }
  }
  const pv = X.overlay('photoView', '📷 Site photo', 'gx-small');
  function openPhoto(id) {
    const d = X.diary.items.find(x => x.id === id); if (!d) return;
    pv.querySelector('.gx-body').innerHTML = `<img src="${esc(d.url)}" alt="" class="pv-img"><div class="ic-grid"><label class="wide">Note<input data-d="text" value="${esc(d.text || '')}" placeholder="what is in the photo"></label>
      <label>Date<input type="date" data-d="date" value="${d.date || ''}"></label><label>Kind<select data-d="tag">${TAGS.map(([k, n]) => `<option value="${k}"${d.tag === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="wide">Room<select data-d="room">${roomOpts(d.room)}</select></label></div><p class="hub-note">by ${esc(d.by || '')} · ${new Date(d.at).toLocaleString('sl-SI')}</p>
      <div class="row2"><a class="pill ghost" href="${esc(d.url)}" target="_blank" rel="noopener">Open full size ↗</a><button class="pill ghost" data-markup="${d.id}">✏️ Mark up</button>${d.tag === 'pano' ? `<button class="pill ghost" data-pano="${d.id}">🌐 Look around</button>` : ''}${d.orig ? `<button class="pill ghost" data-unmark="${d.id}">↩ Original</button>` : ''}<button class="pill ghost" data-d="del">🗑 Delete</button></div>`;
    const b = pv.querySelector('.gx-body');
    b.onchange = e => { const k = e.target.dataset.d; if (!k) return; X.diary.put({ ...X.diary.items.find(x => x.id === id), [k]: e.target.value }); };
    b.querySelector('[data-d=del]').onclick = ev => { if (ev.target.dataset.armed) { X.diary.remove(id); X.close(pv); } else { ev.target.dataset.armed = 1; ev.target.textContent = '❗ Tap again to delete'; } };
    X.open(pv);
  }
  function viewDiary(hb) {
    const f = viewDiary.f = viewDiary.f || { room: '', tag: '' };
    const items = X.diary.items.filter(d => (!f.room || +d.room === +f.room) && (!f.tag || d.tag === f.tag)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.at - a.at);
    const byDate = {}; items.forEach(d => { (byDate[d.date || 'no date'] = byDate[d.date || 'no date'] || []).push(d); });
    hb.innerHTML = `<div class="tl-sum"><select id="dyRoom">${roomOpts(f.room).replace('<option value="">—</option>', '<option value="">All rooms</option>')}</select><select id="dyTag"><option value="">All kinds</option>${TAGS.map(([k, n]) => `<option value="${k}"${f.tag === k ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <label class="tchk"><input type="checkbox" id="dyPins" ${showPins ? 'checked' : ''}> 📍 Show in the model</label><button class="pill" id="dyAdd">📷 Add a photo</button></div>
      ${Object.keys(byDate).length ? Object.entries(byDate).map(([dt, ds]) => `<h3 class="mo-h">${dt}</h3><div class="dy-grid">${ds.map(d => `<button class="dy" data-id="${d.id}"><img loading="lazy" src="${esc(d.url)}" alt=""><span>${(TAGS.find(t => t[0] === d.tag) || ['', ''])[1]} ${esc(rn(d.room))}</span>${d.text ? `<small>${esc(d.text)}</small>` : ''}</button>`).join('')}</div>`).join('')
      : '<div class="hub-empty"><i>📷</i><p>Take photos as the work goes on: before, during and after. Most important: <b>photograph pipes and cables before the walls are closed</b>, so you know where they are later.<br><br>In the model, pick 📌 Notes → 📷 Photo and tap the spot; on a phone the camera opens.</p></div>'}`;
    $('dyRoom').onchange = e => { f.room = e.target.value; viewDiary(hb); }; $('dyTag').onchange = e => { f.tag = e.target.value; viewDiary(hb); };
    $('dyPins').onchange = e => { showPins = e.target.checked; pinG.visible = showPins; FP.invalidate(2); };
    $('dyAdd').onclick = () => { X.close(document.getElementById('hub')); FP.setSlot('note'); diaryMode = true; $('tray').innerHTML = FP.trayHTML('note'); FP.toast('Tap the spot in the model where you took the photo.'); };
    hb.querySelectorAll('.dy').forEach(b => b.onclick = () => openPhoto(b.dataset.id));
  }

  /* =====================================================================
     4. DOCUMENT VAULT
     ===================================================================== */
  X.vault = X.sharedList('vault', rerenderIf('vault'));
  const DK = [['invoice', '🧾 Invoice'], ['receipt', '🧾 Receipt'], ['quote', '📝 Quote'], ['warranty', '🛡 Warranty'], ['manual', '📘 Manual'], ['approval', '✅ Approval / permit'], ['drawing', '📐 Drawing'], ['other', '📎 Other']];
  function viewVault(hb) {
    const f = viewVault.f = viewVault.f || { kind: '', q: '' };
    const items = X.vault.items.filter(d => (!f.kind || d.kind === f.kind) && (!f.q || (d.name + ' ' + (d.note || '')).toLowerCase().includes(f.q.toLowerCase()))).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const soon = X.vault.items.filter(d => d.until && d.until >= today() && d.until <= new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10));
    hb.innerHTML = `<div class="tl-sum"><select id="vaK"><option value="">All documents</option>${DK.map(([k, n]) => `<option value="${k}"${f.kind === k ? ' selected' : ''}>${n}</option>`).join('')}</select><input id="vaQ" placeholder="Search" value="${esc(f.q)}"><button class="pill" id="vaAdd">⬆ Add a document or photo of one</button></div>
      ${soon.length ? `<p class="sh-err">🛡 ${soon.length} warrant${soon.length > 1 ? 'ies end' : 'y ends'} in the next 60 days.</p>` : ''}
      <div class="va-list">${items.map(d => `<div class="va" data-id="${d.id}"><a class="va-ico" href="${esc(d.url)}" target="_blank" rel="noopener">${/image/.test(d.type || '') ? `<img src="${esc(d.url)}" alt="">` : (DK.find(k => k[0] === d.kind) || DK[7])[1].split(' ')[0]}</a>
        <div class="ic-grid va-f"><label class="wide">Name<input data-v="name" value="${esc(d.name)}"></label><label>Kind<select data-v="kind">${DK.map(([k, n]) => `<option value="${k}"${d.kind === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>Date<input type="date" data-v="date" value="${d.date || ''}"></label>
        <label>Amount €<input type="number" data-v="amount" value="${d.amount ?? ''}" step="any"></label><label>Room<select data-v="room">${roomOpts(d.room)}</select></label>${d.kind === 'warranty' || d.until ? `<label>Warranty until<input type="date" data-v="until" value="${d.until || ''}"></label>` : ''}<label class="wide">Note<input data-v="note" value="${esc(d.note || '')}"></label></div>
        <div class="va-b"><button data-vocr="${d.id}" title="Read the amount and date from it">🔤</button><button data-v="del" title="Remove">✕</button></div></div>`).join('') || '<div class="hub-empty"><i>🗄</i><p>Keep invoices, receipts, quotes, warranties, manuals and permits here, linked to a room. Everyone in the family can find them, also years later.</p></div>'}</div>`;
    $('vaK').onchange = e => { f.kind = e.target.value; viewVault(hb); }; $('vaQ').onchange = e => { f.q = e.target.value; viewVault(hb); };
    $('vaAdd').onclick = async () => { const file = await pickFile('image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt'); if (!file) return; FP.toast('Uploading…');
      try { const url = await upload(file); const kind = /račun|invoice|faktura/i.test(file.name) ? 'invoice' : /garancij|warrant/i.test(file.name) ? 'warranty' : /ponudb|quote|predra/i.test(file.name) ? 'quote' : 'other';
        X.vault.put({ id: 'v' + X.uid(), name: file.name.replace(/\.[^.]+$/, ''), url, type: file.type, kind, date: today(), by: X.me() }); FP.toast('Saved in the vault.'); } catch (e) { FP.toast('Upload failed: ' + e.message); } };
    hb.querySelectorAll('.va').forEach(row => {
      row.addEventListener('change', e => { const k = e.target.dataset.v; if (!k) return; const d = { ...X.vault.items.find(x => x.id === row.dataset.id) }; d[k] = k === 'amount' ? (e.target.value === '' ? null : +e.target.value) : e.target.value; X.vault.put(d); });
      row.querySelector('[data-v=del]').onclick = ev => { if (ev.target.dataset.armed) X.vault.remove(row.dataset.id); else { ev.target.dataset.armed = 1; ev.target.textContent = '❗'; } };
    });
  }

  /* =====================================================================
     5. TILE LAYOUT PER WALL AND FLOOR, WITH CUT WARNINGS
     ===================================================================== */
  function surfacesOf(r) {
    const st = state.rooms[r.id], ir = FP.interior(r), out = [];
    if (st.floor.tw) out.push({ key: 'floor', name: 'Floor', W: ir.x1 - ir.x0, H: ir.z1 - ir.z0, s: st.floor, holes: [] });
    if (st.band.tw) FP.edgesOf(r).forEach((e, i) => {
      const h = Math.min(FP.bandH(r.id, i), state.H); if (h < 0.05) return;
      const along = e.line === 'z' ? [ir.x0, ir.x1] : [ir.z0, ir.z1], W = along[1] - along[0];
      const uOf = p => e.side === 0 || e.side === 3 ? p - along[0] : along[1] - p; // left to right, looking at the wall
      const holes = [];
      OPENINGS.forEach(o => { if (o.closed || o.line !== e.line || Math.abs(o.at - e.at) > 1e-4) return; const u = uOf(o.c); if (u < -o.w / 2 || u > W + o.w / 2) return; const [vb, vt] = FP.openingRange(o, state.H); if (vb >= h) return; holes.push({ x: u - o.w / 2, w: o.w, y: vb, h: Math.min(vt, h) - vb }); });
      out.push({ key: 'w' + i, name: ['North wall', 'South wall', 'West wall', 'East wall'][i], W, H: h, s: st.band, holes, side: i });
    });
    return out;
  }
  function layout(sf, origin) {
    const s = sf.s, tw = (+s.tw || 60) / 100, th = (+s.th || s.tw || 60) / 100, g = (s.grout ?? 2) / 1000, pat = s.pattern || 'grid';
    const px = tw + g, py = th + g, W = sf.W, H = sf.H, o = origin || {};
    // where the first full tile starts: left / centred / right; bottom / centred
    const ox = o.x === 'center' ? (W % px) / 2 : o.x === 'right' ? (W % px) : 0;
    const oy = o.y === 'center' ? (H % py) / 2 : 0;
    const tiles = [], small = Math.min(0.05, tw / 3);
    const rows = Math.ceil((H - oy) / py) + 1;
    for (let r = -1; r < rows; r++) {
      const y0 = oy + r * py, shift = pat === 'brick' ? (r % 2 ? px / 2 : 0) : pat === 'third' ? (((r % 3) + 3) % 3) * px / 3 : 0;
      for (let x0 = ox + shift - px * Math.ceil((ox + shift) / px + 1); x0 < W; x0 += px) {
        const a = Math.max(0, x0), b = Math.min(W, x0 + tw), c = Math.max(0, y0), d = Math.min(H, y0 + th);
        if (b - a <= 0.002 || d - c <= 0.002) continue;
        if (sf.holes.some(hh => a >= hh.x && b <= hh.x + hh.w && c >= hh.y && d <= hh.y + hh.h)) continue; // fully in a door or window
        const cut = (b - a) < tw - 0.002 || (d - c) < th - 0.002;
        const thin = cut && ((b - a) < small || (d - c) < small);
        tiles.push({ x: a, y: c, w: b - a, h: d - c, cut, thin });
      }
    }
    // offcut reuse (idea from Tile Planner): the piece left over from one cut tile is used for another cut when it fits
    const cuts = tiles.filter(t => t.cut), offs = [], kerf = 0.003; let reused = 0, n = 0;
    [...cuts].sort((p, q) => q.w * q.h - p.w * p.h).forEach(c => {
      const i = offs.findIndex(o => (o.w >= c.w - 0.001 && o.h >= c.h - 0.001) || (tw === th && o.h >= c.w - 0.001 && o.w >= c.h - 0.001));
      let src;
      if (i >= 0) { src = offs.splice(i, 1)[0]; reused++; c.from = src.n; }
      else { src = { w: tw, h: th, n: ++n }; c.tile = n; }
      const rw = src.w - c.w - kerf, rh = src.h - c.h - kerf;
      if (rw > 0.05) offs.push({ w: rw, h: src.h, n: src.n });
      else if (rh > 0.05) offs.push({ w: c.w, h: rh, n: src.n });
    });
    const full = tiles.filter(t => !t.cut).length, buy = full + cuts.length - reused;
    return { tiles, full, cuts, thin: tiles.filter(t => t.thin), tw, th, reused, buy, spare: Math.ceil(buy * 1.1) };
  }
  function drawLayout(sf, L) {
    const S = Math.min(560 / sf.W, 300 / sf.H), c = document.createElement('canvas'); c.width = Math.round(sf.W * S) + 2; c.height = Math.round(sf.H * S) + 2; const g = c.getContext('2d');
    g.fillStyle = '#9a9893'; g.fillRect(0, 0, c.width, c.height);
    L.tiles.forEach((t, i) => { g.fillStyle = t.thin ? '#ff8787' : t.cut ? '#ffe8a3' : '#f1efe9'; g.fillRect(1 + t.x * S, c.height - 1 - (t.y + t.h) * S, Math.max(1, t.w * S - 1), Math.max(1, t.h * S - 1)); });
    g.fillStyle = 'rgba(30,40,50,.75)'; sf.holes.forEach(hh => g.fillRect(1 + hh.x * S, c.height - 1 - (hh.y + hh.h) * S, hh.w * S, hh.h * S));
    g.font = '10px sans-serif'; g.fillStyle = '#5a3d00'; let n = 0; L.cuts.forEach(t => { n++; if (t.w * S > 16 && t.h * S > 11) g.fillText(n, 3 + t.x * S, c.height - 3 - t.y * S); });
    return c.toDataURL('image/png');
  }
  function viewTiles(hb) {
    const rooms = ROOMS.filter(r => surfacesOf(r).length);
    if (!rooms.length) { hb.innerHTML = '<div class="hub-empty"><i>🧩</i><p>No tiles with a real size yet. In 🎨 Paint → Wall tiles or 🪵 Floors, open “Tile size, pattern and grout” (or pick a tile from Keramika Outlet) and lay them; the layout for each wall appears here.</p></div>'; return; }
    const rid = viewTiles.rid && rooms.some(r => r.id === viewTiles.rid) ? viewTiles.rid : rooms[0].id, r = FP.roomById(rid);
    const orig = (state.rooms[rid].tileOrigin = state.rooms[rid].tileOrigin || {});
    hb.innerHTML = `<div class="sh-chips">${rooms.map(x => `<button data-r="${x.id}" class="${x.id === rid ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div>
      ${surfacesOf(r).map(sf => { const o = orig[sf.key] || {}, L = layout(sf, o), cuts = L.cuts.map((t, i) => `${i + 1}: ${Math.round(t.w * 1000)}×${Math.round(t.h * 1000)}`).join(' · ');
        return `<div class="tlay" data-k="${sf.key}"><div class="tlay-h"><b>${sf.name}</b><span>${Math.round(sf.W * 100)} × ${Math.round(sf.H * 100)} cm · tile ${sf.s.tw}×${sf.s.th || sf.s.tw} cm · ${({ grid: 'straight', brick: 'half offset', third: 'third offset', diag: 'diagonal' })[sf.s.pattern || 'grid']}</span>
          <span class="tlay-o">Start <select data-o="x"><option value="left">left</option><option value="center"${o.x === 'center' ? ' selected' : ''}>centred</option><option value="right"${o.x === 'right' ? ' selected' : ''}>right</option></select><select data-o="y"><option value="bottom">${sf.key === 'floor' ? 'top' : 'bottom'}</option><option value="center"${o.y === 'center' ? ' selected' : ''}>centred</option></select></span></div>
          <img src="${drawLayout(sf, L)}" alt="Tile layout of the ${sf.name}"><p class="tlay-n">🛒 <b>buy ${L.buy} tiles</b> (${L.spare} with 10% spare) · ✅ ${L.full} whole · ✂️ ${L.cuts.length} cut${L.reused ? ` · ♻️ ${L.reused} cut${L.reused > 1 ? 's' : ''} come from offcuts` : ''}${L.thin.length ? ` · <b class="sh-err">⚠️ ${L.thin.length} thin strip${L.thin.length > 1 ? 's' : ''} under ${Math.round(Math.min(0.05, L.tw / 3) * 100)} cm: try another start</b>` : ''} · ${L.tiles.length} tiles = ${Math.ceil(L.tiles.length * 1.05)} with 5% spare</p>
          ${L.cuts.length ? `<details><summary>Numbered cuts (mm, width × height)</summary><p class="hub-note">${cuts}</p></details>` : ''}</div>`; }).join('')}
      <p><button class="pill" data-tprint>🖨 Tiling plan for the tiler (PDF)</button></p>
      <p class="hub-note">${sf0(r)}Yellow tiles are cut, red ones are thin strips that break easily and look untidy. Diagonal layouts are drawn straight here. Your tiler makes the final decision on site.</p>`;
    hb.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { viewTiles.rid = +b.dataset.r; viewTiles(hb); });
    const pb = hb.querySelector('[data-tprint]'); if (pb) pb.onclick = () => X.printTiles();
    hb.querySelectorAll('.tlay').forEach(box => box.addEventListener('change', e => { const k = box.dataset.k; orig[k] = { ...(orig[k] || {}), [e.target.dataset.o]: e.target.value }; FP.save(); viewTiles(hb); }));
  }
  const sf0 = () => '';

  /* =====================================================================
     6. MEASUREMENT CONFIDENCE
     ===================================================================== */
  const SRC = [['tape', '📏 Tape'], ['laser', '🔴 Laser'], ['pro', '👷 Professional'], ['plan', '📄 From the plan'], ['guess', '🤔 Estimate']];
  X.wizExtra = (k, m) => { const src = (m.src || {})[k] || '', ph = (m.photo || {})[k];
    return `<div class="wz-src">${SRC.map(([s, n]) => `<button data-src="${s}" class="${src === s ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="row2"><button class="pill ghost" data-wzph>📷 ${ph ? 'Change the' : 'Add a'} photo of the tape</button>${ph ? `<a href="${esc(ph)}" target="_blank" rel="noopener"><img class="wz-ph" src="${esc(ph)}" alt=""></a>` : ''}</div>`; };
  X.wizWire = (hb, k, again) => {
    hb.querySelectorAll('[data-src]').forEach(b => b.onclick = () => { const m = { ...X.measureData() }; m.src = { ...(m.src || {}), [k]: b.dataset.src }; X.measure.put(m); again(); });
    const p = hb.querySelector('[data-wzph]'); if (p) p.onclick = async () => { const file = await pickFile('image/*', true); if (!file) return; FP.toast('Uploading…'); try { const url = await upload(file); const m = { ...X.measureData() }; m.photo = { ...(m.photo || {}), [k]: url }; if (!(m.src || {})[k]) m.src = { ...(m.src || {}), [k]: 'tape' }; X.measure.put(m); again(); } catch (e) { FP.toast('Upload failed: ' + e.message); } };
  };
  const confOf = rid => { const m = X.measureData(), v = m.v || {}, s = m.src || {}; const ks = [`r${rid}w`, `r${rid}d`]; const done = ks.filter(k => v[k]);
    if (done.length === 2) return ks.every(k => ['tape', 'laser', 'pro'].includes(s[k] || 'tape')) ? 'measured' : 'estimated'; return done.length ? 'partly' : 'plan'; };
  X.roomConfidence = confOf;
  X.printTiles = async () => {
    const parts = ROOMS.flatMap(r => surfacesOf(r).map(sf => { const L = layout(sf, ((state.rooms[r.id].tileOrigin || {})[sf.key]) || {});
      return `<h2>${esc(r.name)} – ${sf.name}</h2><p>${Math.round(sf.W * 1000)} × ${Math.round(sf.H * 1000)} mm · tile ${sf.s.tw}×${sf.s.th || sf.s.tw} cm · grout ${sf.s.grout ?? 2} mm · start ${(((state.rooms[r.id].tileOrigin || {})[sf.key]) || {}).x || 'left'}</p><img src="${drawLayout(sf, L)}"><p>Buy ${L.buy} tiles (${L.spare} with 10% spare). ${L.full} whole, ${L.cuts.length} cut${L.reused ? `, ${L.reused} from offcuts` : ''}.</p><ul>${L.cuts.map((t, i) => `<li>Cut ${i + 1}: ${Math.round(t.w * 1000)} × ${Math.round(t.h * 1000)} mm${t.from ? ` (from the offcut of tile ${t.from})` : ` (new tile ${t.tile})`}</li>`).join('')}</ul>`; }));
    if (!parts.length) { FP.toast('No tiled surfaces with a real tile size yet.'); return; }
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tiling plan</title><style>body{font:13px sans-serif;margin:24px}img{max-width:100%;border:1px solid #ccc}h2{margin:18px 0 4px}</style></head><body><h1>Tiling plan</h1><p>Sizes in mm. Yellow = cut tile, red = thin strip. Check on site before cutting.</p>${parts.join('')}</body></html>`;
    if (window.flatDesktop && window.flatDesktop.savePdf) { const r = await window.flatDesktop.savePdf(html, 'Tiling plan'); if (r && r.ok) FP.toast('PDF saved and opened.'); return; }
    try { await X.htmlToPdf(html, 'Tiling plan'); FP.toast('PDF downloaded.'); } catch (e) { FP.toast('Could not make the PDF.'); }
  };
  X.extraChecks = out => {
    // things ordered for rooms whose sizes nobody has measured yet
    const ordered = X.orders.items.filter(o => ['ordered', 'idea'].includes(o.status) && o.room);
    const rooms = [...new Set(ordered.map(o => +o.room))].filter(id => confOf(id) !== 'measured');
    rooms.forEach(id => { const r = FP.roomById(id); if (r) out.push({ sev: 'warn', ico: '📏', text: `${r.name} is not measured on site yet, but things are being bought for it. Measure it first (🗂️ → Measure on site).`, x: r.x + r.w / 2, z: r.z + r.d / 2, ids: [] }); });
    // tall furniture and cabinets in rooms that are not measured
    state.furn.filter(f => f.type === 'cab' || (f.shop && FP.dimsOf(f).w > 1.2)).forEach(f => { const id = FP.roomAtPoint(f.x, f.z); if (id && confOf(id) === 'plan' && !rooms.includes(id)) out.push({ sev: 'info', ico: '📏', text: `${X.nameOf(f)} depends on the exact size of ${FP.roomById(id).name}, which comes from the plan, not a tape measure.`, x: f.x, z: f.z, ids: [f.id] }); });
    // tiles: thin cut strips
    ROOMS.forEach(r => surfacesOf(r).forEach(sf => { const L = layout(sf, ((state.rooms[r.id].tileOrigin || {})[sf.key]) || {}); if (L.thin.length) out.push({ sev: 'info', ico: '🧩', text: `${r.name}, ${sf.name.toLowerCase()}: ${L.thin.length} thin tile strip${L.thin.length > 1 ? 's' : ''}. Try another start in 🗂️ → Tile layout.`, x: r.x + r.w / 2, z: r.z + r.d / 2, ids: [] }); }));
  };

  /* =====================================================================
     7. SHOWROOM MODE (best on a phone in the shop)
     ===================================================================== */
  let sr = {};
  X.sr = { get: () => sr, set: p => { Object.assign(sr, p); viewShowroom(X.hubBody); } };
  function viewShowroom(hb) {
    const bd = 'BarcodeDetector' in window;
    hb.innerHTML = `<div class="sr"><p class="hub-lead">In a shop? Snap the product or its label, type what you see, and it is in your items for the whole family, ready to place in the model.</p>
      <div class="sr-shot">${sr.img ? `<img src="${esc(sr.img)}" alt="">` : '<span>📷</span>'}<div class="row2"><button class="pill big gold" id="srPhoto">📷 ${sr.img ? 'Another' : 'Take a'} photo</button><button class="pill big ghost" id="srScan">▥ Read the barcode</button><button class="pill big ghost" data-srocr ${sr.file ? '' : 'disabled'}>🔤 Read the label</button></div></div>
      <div class="ic-grid"><label class="wide">Name<input id="srName" value="${esc(sr.name || '')}" placeholder="e.g. MARSHALL 20×60 white"></label>
        <label>Shop<input id="srShop" value="${esc(sr.shop || '')}" placeholder="Merkur, Bauhaus…"></label><label>Price €<input id="srPrice" type="number" step="any" value="${sr.price ?? ''}"></label>
        <label class="wide">What is it<select id="srKind"><option value="furniture"${sr.kind !== 'tile' ? ' selected' : ''}>Furniture or object (W × D × H)</option><option value="tile"${sr.kind === 'tile' ? ' selected' : ''}>Tile or floor (tile size, price per m²)</option></select></label>
        <label>${sr.kind === 'tile' ? 'Tile width' : 'Width'} cm<input id="srW" type="number" step="any" value="${sr.w ?? ''}"></label><label>${sr.kind === 'tile' ? 'Tile height' : 'Depth'} cm<input id="srD" type="number" step="any" value="${sr.d ?? ''}"></label>
        ${sr.kind === 'tile' ? `<label>Box m²<input id="srBox" type="number" step="any" value="${sr.box ?? ''}"></label>` : `<label>Height cm<input id="srH" type="number" step="any" value="${sr.h ?? ''}"></label>`}<label>For room<select id="srRoom">${roomOpts(sr.room)}</select></label>
        <label class="wide">Code / note<input id="srCode" value="${esc(sr.code || '')}" placeholder="article number, barcode, colour…"></label></div>
      <div class="row2"><button class="pill big gold" id="srSave">⬇ Save to my items</button><button class="pill big ghost" id="srClear">Start over</button></div>
      <p class="hub-note">Barcodes and labels are read from the photo (“Read the label” fills in price and size it can find; check them). Saved items appear under 🛋️ Furnish → My items (tiles under 🎨 Paint and 🪵 Floors).</p></div>`;
    const keep = () => { sr = { ...sr, name: $('srName').value, shop: $('srShop').value, price: $('srPrice').value === '' ? null : +$('srPrice').value, kind: $('srKind').value, w: +$('srW').value || null, d: +$('srD').value || null, h: $('srH') ? +$('srH').value || null : sr.h, box: $('srBox') ? +$('srBox').value || null : sr.box, room: $('srRoom').value, code: $('srCode').value }; };
    hb.querySelector('.sr').addEventListener('change', e => { keep(); if (e.target.id === 'srKind') viewShowroom(hb); });
    $('srPhoto').onclick = async () => { keep(); const file = await pickFile('image/*', true); if (!file) return; sr.file = file; sr.img = URL.createObjectURL(file); viewShowroom(hb); };
    const sc = $('srScan'); if (sc) sc.onclick = async () => { keep(); const file = sr.file || await pickFile('image/*', true); if (!file) return;
      try { let code = null; if (bd) { const codes = await new window.BarcodeDetector().detect(await createImageBitmap(file)); code = codes[0] && codes[0].rawValue; } if (!code && X.readBarcode) code = await X.readBarcode(file);
        if (code) { sr.code = code; FP.toast('Barcode: ' + code); } else FP.toast('No barcode found in the photo. Try closer and sharper.'); } catch (e) { FP.toast('Could not read a barcode.'); }
      if (!sr.file) { sr.file = file; sr.img = URL.createObjectURL(file); } viewShowroom(hb); };
    $('srClear').onclick = () => { sr = {}; viewShowroom(hb); };
    $('srSave').onclick = async () => { keep(); if (!sr.name) { FP.toast('Give it a name first.'); return; }
      const b = $('srSave'); b.disabled = true; b.textContent = 'Saving…';
      try { const image = sr.file ? await upload(sr.file) : null;
        const it = sr.kind === 'tile' ? { kind: 'tile', name: sr.name, shop: sr.shop || 'Showroom', price: sr.price, unit: 'm²', tw: sr.w, th: sr.d || sr.w, boxM2: sr.box, image, note: sr.code }
          : { kind: 'furniture', name: sr.name, shop: sr.shop || 'Showroom', price: sr.price, w: sr.w, d: sr.d, h: sr.h, image, note: sr.code };
        it.id = 'show-' + X.uid(); it.by = X.me(); it.at = Date.now(); it.room = sr.room; X.catalog.put(it);
        if (it.kind === 'tile' && !image) FP.toast('Saved. Add a photo so the tile shows on walls and floors.'); else FP.toast(`${it.name} saved to your items.`);
        sr = {}; viewShowroom(hb);
      } catch (e) { FP.toast('Saving failed: ' + e.message); b.disabled = false; b.textContent = '⬇ Save to my items'; } };
  }

  /* =====================================================================
     HUB CARDS, NOTES TRAY, CLICKS, PDF
     ===================================================================== */
  const money = () => { const L = moneyLines(); return { exp: L.reduce((a, l) => a + expected(l), 0), paid: L.reduce((a, l) => a + (+l.paid || 0), 0) }; };
  X.hubExtra = [
    { v: 'money', ico: '💶', t: 'Money', sub: () => { const m = money(); return `${eur(m.exp)} expected · ${eur(m.paid)} paid`; }, prog: () => { const m = money(); return m.exp ? Math.min(1, m.paid / m.exp) : null; }, view: viewMoney },
    { v: 'orders', ico: '📦', t: 'Purchases and deliveries', sub: () => { const o = X.orders.items; return o.length ? `${o.filter(x => x.status === 'ordered').length} ordered · ${o.filter(x => x.status === 'delivered' || x.status === 'installed').length} arrived` : 'What to buy, what is on its way'; }, prog: () => { const o = X.orders.items.filter(x => x.status !== 'returned'); return o.length ? o.filter(x => x.status === 'delivered' || x.status === 'installed').length / o.length : null; }, view: viewOrders },
    { v: 'diary', ico: '📷', t: 'Site photo diary', sub: () => `${X.diary.items.length} photo${X.diary.items.length === 1 ? '' : 's'} pinned in the rooms`, view: viewDiary },
    { v: 'vault', ico: '🗄', t: 'Documents', sub: () => `${X.vault.items.length} invoices, warranties, manuals…`, view: viewVault },
    { v: 'tiles', ico: '🧩', t: 'Tile layout', sub: () => { const n = ROOMS.reduce((a, r) => a + surfacesOf(r).length, 0); return n ? `${n} tiled surface${n > 1 ? 's' : ''} with cut plans` : 'Where tiles start, cuts and thin strips'; }, view: viewTiles },
    { v: 'showroom', ico: '🏬', t: 'Showroom mode', sub: () => 'Snap a product in the shop, add it here', view: viewShowroom },
  ];
  const prevAfter = X.trayAfter;
  X.trayAfter = (s, h) => {
    h = prevAfter(s, h);
    if (s !== 'note') return h;
    return h + `<div class="tray-tabs" style="margin-top:10px"><button data-dm="note" class="${diaryMode ? '' : 'on'}">📌 Note</button><button data-dm="photo" class="${diaryMode ? 'on' : ''}">📷 Photo here</button><button data-dm="diary">🗂 Photo diary (${X.diary.items.length})</button></div>${diaryMode ? '<p class="tip">Tap the spot where you took (or will take) the photo. On a phone the camera opens.</p>' : ''}`;
  };
  $('tray').addEventListener('click', e => { const b = e.target.closest('[data-dm]'); if (!b) return; if (b.dataset.dm === 'diary') { X.openHub('diary'); return; } diaryMode = b.dataset.dm === 'photo'; $('tray').innerHTML = FP.trayHTML('note'); });
  const prevClick = X.click;
  X.click = (hit, ud, slot, e) => {
    if (ud.diary) { openPhoto(ud.diary); return true; }
    if (slot === 'note' && diaryMode && hit.point) { addPhotoAt(hit.point); return true; }
    return prevClick(hit, ud, slot, e);
  };
  const prevSlot = X.slotOn; X.slotOn = s => { if (s !== 'note') diaryMode = false; prevSlot(s); };
  X.pdfExtra = () => {
    const parts = [];
    try { parts.push(X.cabPdf ? X.cabPdf() : ''); } catch (e) {}
    const conf = ROOMS.map(r => `<tr><td>${esc(r.name)}</td><td>${({ measured: '✅ measured on site', estimated: '≈ measured, partly estimated', partly: '◐ partly measured', plan: '📄 from the plan only' })[confOf(r.id)]}</td></tr>`).join('');
    parts.push(`<div class="pb"><h2>How sure are the sizes?</h2><table>${conf}</table>`);
    const tl = ROOMS.flatMap(r => surfacesOf(r).map(sf => { const L = layout(sf, ((state.rooms[r.id].tileOrigin || {})[sf.key]) || {}); return `<h3 style="margin:8px 0 2px">${esc(r.name)} – ${sf.name} (${Math.round(sf.W * 100)}×${Math.round(sf.H * 100)} cm, tile ${sf.s.tw}×${sf.s.th || sf.s.tw})</h3><img src="${drawLayout(sf, L)}" style="max-width:100%"><p>${L.full} whole · ${L.cuts.length} cut${L.thin.length ? ` · ${L.thin.length} thin strips` : ''}: ${L.cuts.map((t, i) => `${i + 1}: ${Math.round(t.w * 1000)}×${Math.round(t.h * 1000)}`).join(', ')}</p>`; }));
    if (tl.length) parts.push(`<h2>Tile layouts (mm)</h2>${tl.join('')}`);
    const ord = X.orders.items.filter(o => o.status !== 'returned');
    if (ord.length) parts.push(`<h2>Purchases</h2><table><tr><th>Item</th><th>Qty</th><th>Status</th><th>Delivery</th></tr>${ord.map(o => `<tr><td>${esc(o.name)}</td><td>${o.qty ?? 1} ${esc(o.unit || '')}</td><td>${(STAT.find(s => s[0] === o.status) || ['', ''])[1]}</td><td>${o.delivery || ''}</td></tr>`).join('')}</table>`);
    return parts.join('') + '</div>';
  };
  // the Build card shows how sure the room size is
  const bc = document.getElementById('buildCard');
  if (bc) new MutationObserver(() => { const n = bc.querySelector('.ic-head small'); const rw = bc.querySelector('[data-k="rw"]'); if (!rw || bc.querySelector('.conf')) return;
    const nameInp = bc.querySelector('[data-k="name"]'); const r = ROOMS.find(x => x.name === (nameInp && nameInp.value)); if (!r || !n) return;
    const c = confOf(r.id); n.insertAdjacentHTML('afterend', `<span class="conf ${c}">${({ measured: '✅ measured', estimated: '≈ partly estimated', partly: '◐ partly measured', plan: '📄 size from the plan' })[c]}</span>`); }).observe(bc, { childList: true, subtree: false });
  buildPins();
}
