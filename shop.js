// The shop: browse IKEA Slovenija by department and Keramika Outlet by category, see the specs,
// download an item (picture, real size, IKEA 3D model) and it appears in the Furnish, Paint and Floors trays.
// Paste-a-link import for any other shop. Downloaded items are shared with the whole family.

// IKEA Slovenija departments and their categories (from ikea.com/si/sl, December 2026)
const IKEA_TREE = `Pohištvo za shranjevanje in organizacijo#st001#🗄️#Sistemi rešitev za shranjevanje|46052;Garderobne omare|19053;Predalniki in komode|st004;Knjižne omare in regali|st002;Omarice, kredence in vitrine|st003;Kredence, bife omare in konzolne mize|30454;Pohištvo za TV in avdio-video opremo|10475;Rešitve za shranjevanje v pisarni|10385;Otroško pohištvo za shranjevanje in organizacijo|18706;Pohištvo za predsobo|700411;Omarice za čevlje|10456;Sobne pregrade|46080;Vozički|fu005
Postelje in ležišča#bm001#🛏️#Postelje|bm003;Ležišča|bm002;Kompleti postelje z ležiščem|700513;Kompleti spalnic|54992;Nočne omarice|20656;Shranjevanje pod posteljo|19059;Letvena dna|24827;Vzglavja za posteljo|19064;Osnove za vzmetnico|24825;Posteljne noge|24822
Oblazinjeno pohištvo#700640#🛋️#Sedežne garniture|fu003;Kavči z ležiščem in raztegljive sedežne garniture|10663;Modularne sedežne garniture|31786;Fotelji in počivalniki|fu006;Divani in počivalne enote|57527;Podnožniki in tabureti|20926
Kuhinja in aparati#ka001#🍳#Kuhinjske omarice|700292;Kuhinjski sistemi|ka003;Kuhinjska vrata in ličnice predalov|700293;Električne naprave|ka002;Kuhinjski pulti|24264;Regali za shrambo|16200;Rešitve za shranjevanje v kuhinji|20676;Kuhinjski otoki in vozički|10471;Kuhinjska korita|24263;Kuhinjske armature|10482;Mini kuhinje|22957;Kuhinjska svetila|16282
Mize in stoli#fu002#🍽️#Mize|700675;Stoli|700676;Stolčki|22659;Pohištvo za jedilnice|700417;Barsko pohištvo|16244;Klubske in pomožne mize|10705;Otroške mize|18768;Otroški stoli|bc004;Klopi|700319;Stoli in stolčki za toaletne mize|59250
Kopalnica#ba001#🛁#Kopalniški sistemi|700450;Visoke kopalniške omare in regali|20804;Umivalniške enote za kopalnico|20719;Kopalniške viseče omarice|20808;Kopalniške police in držala za brisače|20615;Kopalniška ogledala|20490;Kopalniški vozički|20858;Kopalniški stolčki in klopi|20859;Kopalniška svetila|10736;Prhe|40690;Kopalniški umivalniki|20723;Kopalniške armature|20724;Kopalniški pulti|30565
Pisarna in delo od doma#fu004#💻#Pisalne mize|20649;Pisarniški stoli|20652;Kompleti pisalnih miz in stolov|53249;Gaming pohištvo|55002
Preproge in tekstil#tl001#🟫#Preproge|10653;Blazine in prevleke za blazine|10659;Odeje|20528;Posteljni tekstil|tl004;Kopalniški tekstil|tl003
Zavese in senčila#tl002#🪟#Zavese|10700;Senčila|10701;Drogovi in vodila za zavese|18891
Svetila#li001#💡#Svetilke|li002;Vgradna svetila|16280;Kopalniška svetila|10736;Okrasna svetila|14971;Pametna svetila|36812;LED žarnice|20514
Organizacija in shranjevanje#st007#📦#Zaboji in košare za shranjevanje|10550;Shranjevanje in organizacija oblačil|10452;Kopalniški dodatki|10555;Kljuke in stenski organizatorji|st006;Koši za ločevanje odpadkov|34470
Balkon in vrt#od001#🌿#Zunanje pohištvo|od003;Zunanji izdelki za shranjevanje|21958;Senčniki in paviljoni|17887;Zunanje talne obloge|21957;Zunanja svetila|17897;Zunanje preproge|34204
Izboljšave doma#hi001#🔧#Orodje in okovje|16292;Kuhinjske obloge in stenske plošče|19121;Akustične plošče|46077;Pohištveni gumbi in ročaji|16298;SKYTTA sistem drsnih vrat|55984`
  .split('\n').map(l => { const [n, id, ic, subs] = l.split('#'); return { n, id, ic, subs: subs.split(';').map(s => { const [sn, sid] = s.split('|'); return { n: sn, id: sid }; }) }; });
const EN = { st001: 'Storage', bm001: 'Beds & mattresses', '700640': 'Sofas & armchairs', ka001: 'Kitchen & appliances', fu002: 'Tables & chairs', ba001: 'Bathroom', fu004: 'Home office', tl001: 'Rugs & textiles', tl002: 'Curtains & blinds', li001: 'Lighting', st007: 'Boxes & organisers', od001: 'Balcony & garden', hi001: 'Home improvement' };

export function initShop(FP, X) {
  const { state, esc } = FP;
  const ov = X.overlay('shop', '🛒 Shop', 'gx-shop');
  const body = ov.querySelector('.gx-body'), tools = ov.querySelector('.gx-tools'), back = ov.querySelector('.gx-back');
  tools.innerHTML = `<div class="sh-tabs" role="tablist"><button data-tab="ikea" class="on">IKEA</button><button data-tab="kera">Keramika Outlet</button><button data-tab="link">🔗 Paste a link</button><button data-tab="mine">⬇ My items <b id="shMineN">0</b></button></div>
    <form class="sh-search" id="shSearch"><input type="search" placeholder="Search IKEA…" aria-label="Search"><button aria-label="Search">🔍</button></form>`;
  let tab = 'ikea', stack = [], only3d = false;

  /* ---------- the family's downloaded items ---------- */
  X.catalog = X.sharedList('catalog', items => {
    const n = document.getElementById('shMineN'); if (n) n.textContent = items.length;
    if (FP.slot === 'furn' || FP.slot === 'paint' || FP.slot === 'floor') { const t = document.getElementById('tray'); if (t && !t.hidden) t.innerHTML = FP.trayHTML(FP.slot); }
    if (!ov.hidden && tab === 'mine') showMine();
  });
  const has = id => X.catalog.items.some(c => c.id === id);

  /* ---------- views ---------- */
  const busy = msg => { body.innerHTML = `<div class="sh-busy"><div class="sh-spin"></div><p>${esc(msg)}</p></div>`; };
  const fail = (msg, retry) => { body.innerHTML = `<div class="sh-busy"><p>😕 ${esc(msg)}</p>${retry ? '<button class="pill" data-retry>Try again</button>' : ''}</div>`; if (retry) body.querySelector('[data-retry]').onclick = retry; };
  const go = (fn, push = true) => { if (push && stack.length < 30) stack.push(cur); cur = fn; back.hidden = stack.length === 0; fn(); body.scrollTop = 0; };
  let cur = null;
  back.onclick = () => { const fn = stack.pop(); back.hidden = stack.length === 0; if (fn) { cur = fn; fn(); } };
  const setTab = t => {
    tab = t; stack = []; back.hidden = true;
    tools.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    const s = document.getElementById('shSearch'); s.hidden = !(t === 'ikea' || t === 'kera'); s.querySelector('input').placeholder = t === 'kera' ? 'Search Keramika Outlet tiles…' : 'Search IKEA…';
    go({ ikea: ikeaHome, kera: keraHome, link: linkView, mine: showMine }[t], false);
  };
  tools.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
  document.getElementById('shSearch').addEventListener('submit', e => {
    e.preventDefault(); const q = e.target.querySelector('input').value.trim(); if (!q) return;
    if (tab === 'ikea') go(() => ikeaList({ q, title: `“${q}”` })); else go(() => keraList({ q, title: `“${q}”` }));
  });

  function ikeaHome() {
    body.innerHTML = `<p class="sh-lead">Pick a department. Everything shows the real size and price from IKEA Slovenija; most pieces come with their real 3D model.</p>
      <div class="sh-depts">${IKEA_TREE.map(d => `<button class="sh-dept" data-d="${d.id}"><i>${d.ic}</i><b>${esc(EN[d.id] || d.n)}</b><small>${esc(d.n)}</small></button>`).join('')}</div>`;
    body.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const d = IKEA_TREE.find(x => x.id === b.dataset.d); go(() => ikeaList({ dept: d, cat: d.id, title: EN[d.id] || d.n })); });
  }
  const priceTag = p => p != null ? `<span class="sh-price">${X.eur(p)}</span>` : '';
  async function ikeaList(o) {
    const me = cur;
    const head = `${o.dept ? `<div class="sh-chips">${[{ n: 'All', id: o.dept.id }, ...o.dept.subs].map(s => `<button data-c="${s.id}" class="${s.id === o.cat ? 'on' : ''}">${esc(s.n)}</button>`).join('')}</div>` : ''}<h3 class="sh-h">${esc(o.title)}</h3>`;
    busy('Loading from IKEA…');
    let res; try { res = await X.call(o.q ? { action: 'ikeaSearch', q: o.q, offset: 0 } : { action: 'ikeaList', cat: o.cat, offset: 0 }); }
    catch (e) { fail(e.message, () => ikeaList(o)); return; }
    let items = res.items || [], total = res.total || items.length;
    const paint = () => {
      const known = items.some(p => p.has3d != null) || has3dCache.size > 0, shown = only3d && known ? items.filter(p => p.has3d) : items;
      body.innerHTML = head + `<p class="sh-count">${total} products${known ? ' · ' : ''}<label class="sh-only" ${known ? '' : 'hidden'}><input type="checkbox" data-only ${only3d ? 'checked' : ''}> only with a real 3D model</label></p><div class="sh-grid">${shown.map(prodCard).join('')}</div>${only3d && !shown.length ? '<p class="sh-lead">None of these have a 3D model yet (still checking, or try “Show more”).</p>' : ''}${items.length < total ? '<div class="sh-more"><button class="pill big" data-more>Show more</button></div>' : ''}`;
      body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const s = [{ n: 'All', id: o.dept.id }, ...o.dept.subs].find(x => x.id === b.dataset.c); go(() => ikeaList({ ...o, cat: s.id, title: s.n === 'All' ? (EN[o.dept.id] || o.dept.n) : s.n }), false); });
      wireCards(); let t3 = 0; label3d(items, () => { clearTimeout(t3); t3 = setTimeout(() => { if (cur !== me) return; if (only3d) { const y = body.scrollTop; paint(); body.scrollTop = y; } else refreshBadges(); }, 250); });
      const oc = body.querySelector('[data-only]'); if (oc) oc.onchange = e => { only3d = e.target.checked; const y = body.scrollTop; paint(); body.scrollTop = y; };
      const m = body.querySelector('[data-more]'); if (m) m.onclick = async () => { m.disabled = true; m.textContent = 'Loading…'; try { const r = await X.call(o.q ? { action: 'ikeaSearch', q: o.q, offset: items.length } : { action: 'ikeaList', cat: o.cat, offset: items.length }); items = items.concat(r.items || []); const y = body.scrollTop; paint(); body.scrollTop = y; } catch (e) { m.textContent = 'Could not load more'; } };
    };
    paint();
  }
  const prodCard = p => `<div class="sh-card" data-id="${esc(p.id)}" data-shop="${p.shop || 'ikea'}" tabindex="0">
      <div class="sh-img">${p.img ? `<img loading="lazy" src="${esc(p.img)}" alt="">` : '📦'}${has(idOf(p)) ? '<em class="sh-have">✓ in my items</em>' : ''}${p.has3d === true ? '<em class="sh-3d">3D</em>' : p.has3d === false ? '<em class="sh-3d no">photo</em>' : ''}</div>
      <b>${esc(p.name)}</b><small>${esc(p.type || '')}</small><small class="sh-size">${esc(p.measure || '')}</small>
      <div class="sh-foot">${priceTag(p.price)}<button class="sh-dl" data-dl title="Download to my items" aria-label="Download">${has(idOf(p)) ? '✓' : '⬇'}</button></div></div>`;
  const idOf = p => (p.shop === 'kera' ? 'kera-' : 'ikea-') + p.id;
  function wireCards() {
    body.querySelectorAll('.sh-card').forEach(c => {
      const open = () => go(() => (c.dataset.shop === 'kera' ? keraItem(c.dataset.id) : ikeaItem(c.dataset.id)));
      c.addEventListener('click', e => { if (e.target.closest('[data-dl]')) { e.stopPropagation(); quickDl(c); return; } open(); });
      c.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });
  }

  // which products have a real IKEA 3D model: asked one by one (a few at a time) and remembered
  const has3dCache = new Map(); let q3 = [], running = 0;
  function label3d(items, done) {
    items.forEach(p => { if (p.has3d == null && has3dCache.has(String(p.id))) p.has3d = has3dCache.get(String(p.id)); });
    const todo = items.filter(p => p.has3d == null && !p.shop);
    if (!todo.length) return;
    todo.forEach(p => q3.push({ p, done }));
    pump();
  }
  function pump() {
    while (running < 6 && q3.length) {
      const { p, done } = q3.shift(); if (has3dCache.has(String(p.id))) { p.has3d = has3dCache.get(String(p.id)); done(); continue; }
      running++;
      X.call({ action: 'ikeaItem', id: p.id }).then(r => { p.has3d = !!(r && r.has3d); has3dCache.set(String(p.id), p.has3d); if (r && r.w && !p.dims) p.dims = [r.w, r.d, r.h]; })
        .catch(() => {}).finally(() => { running--; done(); pump(); });
    }
  }
  function refreshBadges() {
    body.querySelectorAll('.sh-card[data-shop="ikea"]').forEach(c => {
      const v = has3dCache.get(String(c.dataset.id)); if (v == null || c.querySelector('.sh-3d')) return;
      c.querySelector('.sh-img').insertAdjacentHTML('beforeend', v ? '<em class="sh-3d">3D</em>' : '<em class="sh-3d no">photo</em>');
    });
    const lab = body.querySelector('.sh-only'); if (lab && lab.hidden && has3dCache.size) { lab.hidden = false; }
  }
  async function quickDl(c) {
    const b = c.querySelector('[data-dl]'); if (has((c.dataset.shop === 'kera' ? 'kera-' : 'ikea-') + c.dataset.id)) { FP.toast('Already in your items.'); return; }
    b.textContent = '…'; b.disabled = true;
    try { const it = await download(c.dataset.shop, c.dataset.id); b.textContent = '✓'; c.querySelector('.sh-img').insertAdjacentHTML('beforeend', '<em class="sh-have">✓ in my items</em>'); FP.toast(`${it.name} is in your items. Find it under 🛋️ Furnish.`); }
    catch (e) { b.textContent = '⬇'; b.disabled = false; FP.toast('Download failed: ' + e.message); }
  }
  async function download(shop, id) {
    const it = await X.call(shop === 'kera' ? { action: 'keraDownload', id } : { action: 'ikeaDownload', id });
    it.id = (shop === 'kera' ? 'kera-' : 'ikea-') + id; it.by = X.me(); it.at = Date.now();
    X.catalog.put(it); return it;
  }
  async function ikeaItem(id) {
    busy('Getting the details…');
    let p; try { p = await X.call({ action: 'ikeaItem', id }); } catch (e) { fail(e.message, () => ikeaItem(id)); return; }
    detail({ ...p, shop: 'ikea' }, [
      ['Size', [p.w, p.d, p.h].every(v => v) ? `${fmt(p.w)} × ${fmt(p.d)} × ${fmt(p.h)} cm (W × D × H)` : (p.measure || '—')],
      ['Price', p.price != null ? X.eur(p.price) : '—'], ['Designer', p.design || '—'], ['3D model', p.has3d ? '✅ yes, the real IKEA model' : '— IKEA has no 3D model for this one: it shows as a block at the real size with its photo'],
      ['Article no.', p.id]]);
  }
  const fmt = v => (Math.round(v * 10) / 10).toLocaleString('sl-SI');
  function detail(p, rows) {
    const id = idOf(p), mine = has(id);
    const imgs = (p.images && p.images.length ? p.images : [p.img]).filter(Boolean).slice(0, 8);
    body.innerHTML = `<div class="sh-detail"><div class="sh-gal"><img class="sh-big" src="${esc(imgs[0] || '')}" alt="">${imgs.length > 1 ? `<div class="sh-thumbs">${imgs.map((u, i) => `<button data-i="${i}" class="${i ? '' : 'on'}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : ''}</div>
      <div class="sh-info"><h3>${esc(p.name)}</h3><p class="sh-type">${esc(p.type || '')}</p>${p.price != null ? `<p class="sh-bigprice">${X.eur(p.price)}${p.unit === 'm²' ? ' <small>/ m²</small>' : ''}${p.regular && p.regular > p.price ? ` <s>${X.eur(p.regular)}</s>` : ''}</p>` : ''}
      <table class="sh-specs">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
      <div class="sh-acts"><button class="pill big sh-go" data-get>${mine ? '✓ In my items' : '⬇ Download to my items'}</button>${mine ? `<button class="pill big ghost" data-place>${p.shop === 'kera' ? '🧩 Use it now' : '📍 Place it now'}</button>` : ''}
      ${p.url ? `<a class="pill ghost" href="${esc(p.url)}" target="_blank" rel="noopener">Open in the shop ↗</a>` : ''}</div>
      <p class="sh-note">${p.shop === 'kera' ? 'Tiles go into 🎨 Paint (wall tiles) and 🪵 Floors at their real size, with the pattern and grout you choose.' : 'Downloaded pieces go into 🛋️ Furnish for the whole family.'}</p></div></div>`;
    body.querySelectorAll('.sh-thumbs button').forEach(b => b.onclick = () => { body.querySelector('.sh-big').src = imgs[+b.dataset.i]; body.querySelectorAll('.sh-thumbs button').forEach(x => x.classList.toggle('on', x === b)); });
    body.querySelector('[data-get]').onclick = async ev => {
      if (has(id)) return; const b = ev.currentTarget; b.textContent = 'Downloading…'; b.disabled = true;
      try { await download(p.shop, p.id); detail(p, rows); FP.toast('Downloaded. It is in your items.'); }
      catch (e) { b.textContent = '⬇ Download to my items'; b.disabled = false; FP.toast('Download failed: ' + e.message); }
    };
    const pl = body.querySelector('[data-place]'); if (pl) pl.onclick = () => { const it = X.catalog.items.find(c => c.id === id); X.close(ov); X.useItem(it); };
  }

  /* ---------- Keramika Outlet ---------- */
  let keraCats = null;
  async function keraHome() {
    busy('Loading the tile categories…');
    try { keraCats = keraCats || (await X.call({ action: 'keraCats' })).cats; } catch (e) { fail(e.message, keraHome); return; }
    const top = keraCats.filter(c => !c.parent && c.count > 0);
    const icon = n => /kopal/i.test(n) ? '🛁' : /kuhinj/i.test(n) ? '🍳' : /sten/i.test(n) ? '🧱' : /tal/i.test(n) ? '🟫' : /zunanj/i.test(n) ? '🌿' : /akcij/i.test(n) ? '🏷️' : /sijaj/i.test(n) ? '✨' : '🧩';
    body.innerHTML = `<p class="sh-lead">Tiles from Keramika Outlet with their real size, box size and price per m².</p><div class="sh-depts">${top.map(c => `<button class="sh-dept" data-k="${c.id}"><i>${icon(c.name)}</i><b>${esc(c.name)}</b><small>${c.count} tiles</small></button>`).join('')}</div>`;
    body.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const c = keraCats.find(x => String(x.id) === b.dataset.k); go(() => keraList({ cat: c.id, parent: c, title: c.name })); });
  }
  async function keraList(o) {
    const subs = o.parent && keraCats ? keraCats.filter(c => c.parent === o.parent.id && c.count > 0) : [];
    const head = `${subs.length ? `<div class="sh-chips">${[o.parent, ...subs].map(s => `<button data-c="${s.id}" class="${s.id === o.cat ? 'on' : ''}">${esc(s === o.parent ? 'All' : s.name)}</button>`).join('')}</div>` : ''}<h3 class="sh-h">${esc(o.title)}</h3>`;
    busy('Loading tiles…');
    let page = 1, res; try { res = await X.call({ action: 'keraList', cat: o.cat, q: o.q, page }); } catch (e) { fail(e.message, () => keraList(o)); return; }
    let items = (res.items || []).map(p => ({ ...p, shop: 'kera' })), more = res.more;
    const paint = () => {
      body.innerHTML = head + `<div class="sh-grid">${items.map(prodCard).join('')}</div>${more ? '<div class="sh-more"><button class="pill big" data-more>Show more</button></div>' : ''}`;
      body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const s = keraCats.find(x => String(x.id) === b.dataset.c); go(() => keraList({ ...o, cat: s.id, title: s === o.parent ? o.parent.name : s.name }), false); });
      wireCards();
      const m = body.querySelector('[data-more]'); if (m) m.onclick = async () => { m.disabled = true; m.textContent = 'Loading…'; try { page++; const r = await X.call({ action: 'keraList', cat: o.cat, q: o.q, page }); items = items.concat((r.items || []).map(p => ({ ...p, shop: 'kera' }))); more = r.more; const y = body.scrollTop; paint(); body.scrollTop = y; } catch (e) { m.textContent = 'Could not load more'; } };
    };
    paint();
  }
  async function keraItem(id) {
    busy('Getting the details…');
    let p; try { p = await X.call({ action: 'keraItem', id }); } catch (e) { fail(e.message, () => keraItem(id)); return; }
    detail({ ...p, shop: 'kera', unit: 'm²' }, [
      ['Tile size', p.tw && p.th ? `${fmt(p.tw)} × ${fmt(p.th)} cm` : '—'], ['Box', p.pack || (p.boxM2 ? p.boxM2 + ' m²' : '—')], ['Thickness', p.thicknessMm ? p.thicknessMm + ' mm' : '—'],
      ['Finish', p.finish || '—'], ['Colour', p.color || '—'], ['Use', p.use || '—'], ['Origin', p.origin || '—'], ['Stock', p.stock || '—']]);
  }

  /* ---------- paste a link ---------- */
  function linkView() {
    body.innerHTML = `<div class="sh-link"><h3>🔗 Any shop</h3><p>Paste the address of a product page: IKEA, Keramika Outlet, Merkur, JYSK, Lesnina, Bauhaus, Amazon and most other shops work. The planner reads the name, price, size and picture.</p>
      <form id="shLink"><input type="url" required placeholder="https://…" aria-label="Product page address"><button class="pill big">Get it</button></form><div id="shLinkOut"></div></div>`;
    body.querySelector('#shLink').onsubmit = async e => {
      e.preventDefault(); const url = e.target.querySelector('input').value.trim(), out = body.querySelector('#shLinkOut');
      out.innerHTML = '<div class="sh-busy"><div class="sh-spin"></div><p>Reading the page…</p></div>';
      try {
        const it = await X.call({ url }); it.id = 'link-' + (it.itemNo || X.uid()); it.by = X.me(); it.at = Date.now();
        if (it.kind === 'tile' && !it.tw) { it.tw = it.tileW; it.th = it.tileH; }
        X.catalog.put(it);
        out.innerHTML = `<div class="sh-got">${it.image ? `<img src="${esc(it.image)}" alt="">` : ''}<div><b>${esc(it.name)}</b><p>${it.price != null ? X.eur(it.price) + (it.unit === 'm²' ? ' / m²' : '') : 'no price found'} · ${it.kind === 'tile' ? (it.tw ? `${it.tw}×${it.th} cm tile` : 'tile') : (it.w ? `${Math.round(it.w)}×${Math.round(it.d || 0)}×${Math.round(it.h || 0)} cm` : 'size not found, change it after placing')}</p><button class="pill" data-use>${it.kind === 'tile' ? '🧩 Use it now' : '📍 Place it now'}</button></div></div>`;
        out.querySelector('[data-use]').onclick = () => { X.close(ov); X.useItem(it); };
      } catch (er) { out.innerHTML = `<p class="sh-err">😕 ${esc(er.message)}</p>`; }
    };
  }

  /* ---------- my items ---------- */
  function showMine() {
    const items = [...X.catalog.items].sort((a, b) => (b.at || 0) - (a.at || 0));
    if (!items.length) { body.innerHTML = `<div class="sh-busy"><p>Nothing downloaded yet.<br>Browse IKEA or Keramika Outlet and press ⬇.</p></div>`; return; }
    body.innerHTML = `<div class="sh-grid">${items.map(it => `<div class="sh-card mine" data-cid="${esc(it.id)}"><div class="sh-img">${it.image ? `<img loading="lazy" src="${esc(it.image)}" alt="">` : '📦'}${it.glb ? '<em class="sh-3d">3D</em>' : ''}</div><b>${esc(it.name)}</b><small>${esc(it.shop || '')}${it.by ? ' · by ' + esc(it.by) : ''}</small>
      <small class="sh-size">${it.kind === 'tile' ? (it.tw ? `${it.tw}×${it.th} cm tile` : 'tile') : (it.w ? `${Math.round(it.w)}×${Math.round(it.d)}×${Math.round(it.h)} cm` : '')}</small>
      <div class="sh-foot">${priceTag(it.price)}<span><button class="sh-dl" data-use title="${it.kind === 'tile' ? 'Use' : 'Place'}">${it.kind === 'tile' ? '🧩' : '📍'}</button><button class="sh-dl ghost" data-rm title="Remove from my items">🗑</button></span></div></div>`).join('')}</div>`;
    body.querySelectorAll('[data-cid]').forEach(c => {
      const it = X.catalog.items.find(x => x.id === c.dataset.cid);
      c.querySelector('[data-use]').onclick = () => { X.close(ov); X.useItem(it); };
      c.querySelector('[data-rm]').onclick = () => { X.catalog.remove(it.id); };
    });
  }

  /* ---------- using a downloaded item ---------- */
  X.useItem = it => {
    if (!it) return;
    if (it.kind === 'tile') {
      const b = FP.brush; b.kind = 'tex'; b.src = it.image; b.sizeCm = it.tw || 60; b.tiled = !!it.tw; b.tw = it.tw; b.th = it.th || it.tw; b.pattern = b.pattern || 'grid'; b.grout = b.grout ?? 2; b.item = it.id;
      const floorish = /tal|floor/i.test((it.use || '') + it.name) && !/sten/i.test(it.use || '');
      b.target = floorish ? 'floor' : 'band';
      FP.setSlot(floorish ? 'floor' : 'paint'); if (!floorish) { b.target = 'band'; b.kind = 'tex'; b.src = it.image; b.tiled = !!it.tw; document.getElementById('tray').innerHTML = FP.trayHTML('paint'); }
      FP.toast(`${it.name}: tap ${floorish ? 'a floor' : 'a wall'} to lay it. Pattern and grout are in the tray.`); return;
    }
    const r = FP.roomById(FP.sel.room) || FP.ROOMS[0];
    const f = { id: 'f' + X.uid(), type: 'model', name: it.name, x: r.x + r.w / 2, z: r.z + r.d / 2, rot: 0,
      w: Math.max(0.05, (it.w || 60) / 100), d: Math.max(0.02, (it.d || 40) / 100), h: Math.max(0.02, (it.h || 80) / 100),
      glb: it.glb || null, image: it.image || null, shop: it.shop, price: it.price ?? null, url: it.url || null, item: it.id };
    if (FP.walk.on) { const w = FP.walk; f.x = w.x + Math.sin(w.yaw) * 1.4; f.z = w.z + Math.cos(w.yaw) * 1.4; }
    if (FP.slot !== 'furn') FP.setSlot('furn');
    state.furn.push(f); FP.buildFurniture(); FP.selectFurn(f.id); FP.save();
    FP.toast(`${it.name} placed in ${r.name}. Drag it into place.`);
  };
  X.openShop = (t) => { X.open(ov); setTab(t || tab); };
  ov.onclose = () => { if (FP.slot === 'shop') FP.setSlot('explore'); };
  X.shopItemsHTML = kind => {
    const items = X.catalog.items.filter(c => kind === 'tile' ? c.kind === 'tile' : c.kind !== 'tile').sort((a, b) => (b.at || 0) - (a.at || 0));
    return items.map(it => `<button class="card2 img" data-item="${esc(it.id)}" title="${esc(it.name)}${it.price != null ? ' · ' + X.eur(it.price) : ''}">${it.image ? `<img src="${esc(it.image)}" alt="">` : '<i>📦</i>'}<span>${esc(it.name)}</span></button>`).join('');
  };
}
