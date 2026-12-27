// A simpler face for the planner: the everyday tools up front, the complex ones one tap away.
// Simple / All tools modes, one tidy "View" menu, a Project hub sorted into Plan / Buy / Build / Keep,
// a short guided tour for first-timers, and a hint line that says what to do next.
export function initUI(FP, X) {
  const { $, esc } = FP;
  const hb = $('hotbar');
  let mode = localStorage.getItem('fp-mode') || 'simple';

  /* ---------- the toolbar: Simple shows the 8 everyday tools, "More" holds the rest ---------- */
  const more = X.el(`<button data-x="more" title="More tools: electrics, measuring, settings"><i>🧰</i><span>More</span></button>`);
  hb.appendChild(more);
  const ADV = ['elec', 'measure'];
  function applyMode() {
    hb.querySelectorAll('[data-slot]').forEach(b => { b.hidden = mode === 'simple' && ADV.includes(b.dataset.slot); });
    document.body.classList.toggle('fp-simple', mode === 'simple');
    localStorage.setItem('fp-mode', mode);
  }
  more.onclick = e => {
    e.stopPropagation();
    const t = $('tray');
    t.innerHTML = `<p class="tip big">🧰 More tools</p><div class="cards">
      <button class="card2" data-go="elec"><i>⚡</i><span>Electrics</span></button>
      <button class="card2" data-go="measure"><i>📏</i><span>Measure</span></button>
      <button class="card2" data-go="hub"><i>🗂️</i><span>Project tools</span></button>
      <button class="card2" data-go="details"><i>⚙️</i><span>Fine settings</span></button>
      <button class="card2" data-go="help"><i>❓</i><span>How it works</span></button></div>
      <div class="row2"><label class="tchk"><input type="checkbox" id="modeAll" ${mode === 'all' ? 'checked' : ''}> Show all tools in the bar</label></div>`;
    t.hidden = false;
  };
  $('tray').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return; const g = b.dataset.go;
    if (g === 'elec' || g === 'measure') FP.setSlot(g);
    if (g === 'hub') { $('tray').hidden = true; X.openHub(); }
    if (g === 'details') { $('tray').hidden = true; FP.openDrawer(); }
    if (g === 'help') { $('tray').hidden = true; [...$('hDrop').querySelectorAll('button')].find(x => /Help/.test(x.textContent))?.click(); }
  });
  $('tray').addEventListener('change', e => { if (e.target.id === 'modeAll') { mode = e.target.checked ? 'all' : 'simple'; applyMode(); } });
  applyMode();

  /* ---------- top right: Project, View, More ---------- */
  ['hWalls', 'hLights', 'hSun', 'hBefore', 'hDetails'].forEach(id => { const b = $(id); if (b) b.classList.add('fp-hide'); });
  const proj = $('hProject'); if (proj) { proj.classList.add('ib-wide'); proj.innerHTML = '🗂️ <span>Project</span><em class="ib-badge" hidden></em>'; }
  const vb = X.el(`<div class="hmenu"><button class="ib ib-wide" id="hView" title="Walls, lights, time of day, before and after">👁 <span>View</span></button><div class="hdrop vgrid" id="vDrop" hidden></div></div>`);
  $('hMore').parentElement.before(vb);
  const drop = $('hDrop');
  const byText = re => [...drop.querySelectorAll('button')].find(b => re.test(b.textContent));
  const tiles = () => {
    const wallsLbl = $('hWalls').textContent.includes('🧱') ? 'Walls: up' : $('hWalls').textContent.includes('▁') ? 'Walls: low' : 'Walls: off';
    return [
      ['walls', '🧱', wallsLbl, false], ['lights', '💡', 'Lights', $('hLights').classList.contains('on')], ['sun', '☀️', 'Time of day', false], ['before', '↔', 'Before / after', $('hBefore').classList.contains('on')],
      ['night', '🌙', 'Day / night', false], ['real', '✨', 'Realistic light', false], ['labels', '🏷️', 'Room names', false], ['ceiling', '⬜', 'Ceiling', false], ['shadow', '🌗', 'Shadows', false], ['details', '⚙️', 'Fine settings', false]];
  };
  const renderV = () => { $('vDrop').innerHTML = tiles().map(([k, i, t, on]) => `<button data-v="${k}" class="${on ? 'on' : ''}"><i>${i}</i>${t}</button>`).join(''); };
  $('hView').onclick = e => { e.stopPropagation(); renderV(); $('vDrop').hidden = !$('vDrop').hidden; drop.hidden = true; };
  $('vDrop').addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b) return; const k = b.dataset.v;
    const map = { walls: () => $('hWalls').click(), lights: () => $('hLights').click(), sun: () => $('hSun').click(), before: () => $('hBefore').click(), details: () => FP.openDrawer(),
      night: () => byText(/Day \/ night/)?.click(), real: () => byText(/Realistic/)?.click(), labels: () => byText(/Room names/)?.click(), ceiling: () => byText(/Ceiling/)?.click(), shadow: () => byText(/Shadows/)?.click() };
    map[k] && map[k](); setTimeout(renderV, 50);
    if (['sun', 'details', 'before'].includes(k)) $('vDrop').hidden = true;
  });
  FP.canvas.addEventListener('pointerdown', () => { $('vDrop').hidden = true; });
  // the ⋯ menu no longer repeats the view switches
  const hideSec = name => { const h = [...drop.querySelectorAll('.hdrop-h')].find(x => x.textContent === name); if (!h) return; let n = h.nextElementSibling; h.classList.add('fp-hide'); while (n && !n.classList.contains('hdrop-h')) { n.classList.add('fp-hide'); n = n.nextElementSibling; } };
  hideSec('View');

  /* ---------- Project hub sorted into Plan / Buy / Build / Keep ---------- */
  const GROUPS = [['🏠 Plan the flat', ['rooms', 'styles', 'checks', 'helper', 'wizard']], ['🛒 Buy', ['orders', 'money', 'showroom']], ['🔨 During the work', ['timeline', 'tiles', 'diary']], ['📁 Share and keep', ['family', 'vault', 'care', 'pdf', 'photo']]];
  const prevOpen = X.openHub;
  X.openHub = (v = 'home') => {
    prevOpen(v);
    if (v !== 'home') return;
    const grid = document.querySelector('#hub .hub-grid'); if (!grid) return;
    const cards = new Map([...grid.querySelectorAll('.hub-card')].map(c => [c.dataset.v, c]));
    const wrap = document.createElement('div'); wrap.className = 'hub-groups';
    GROUPS.forEach(([t, ks]) => { const sec = X.el(`<section><h3>${t}</h3><div class="hub-grid"></div></section>`); ks.forEach(k => { const c = cards.get(k); if (c) { sec.lastElementChild.appendChild(c); cards.delete(k); } }); wrap.appendChild(sec); });
    if (cards.size) { const sec = X.el(`<section><h3>More</h3><div class="hub-grid"></div></section>`); cards.forEach(c => sec.lastElementChild.appendChild(c)); wrap.appendChild(sec); }
    grid.replaceWith(wrap);
  };
  if (proj) proj.onclick = () => X.openHub();
  const hback = document.querySelector('#hub .gx-back'); if (hback) hback.onclick = () => X.openHub('home');

  /* ---------- a hint line that says what to do ---------- */
  const hint = X.el(`<div class="fp-hint" id="fpHint"></div>`); X.hud.appendChild(hint);
  const HINTS = { explore: '👆 Tap a piece to change it · drag to look around · 📍 Rooms (top left) to jump', build: '🧱 Tap an inside wall to move it, a door or window to change it, a floor for the room size', paint: '🎨 Pick a colour or tiles below, then tap a wall', floor: '🪵 Pick a floor below, then tap a room', furn: '🛋️ Pick something below; it follows the mouse until you click', note: '📌 Tap where the note or photo belongs', budget: '', shop: '', elec: '⚡ Tap a socket or switch to move it, or pick ＋ below', measure: '📏 Tap two points' };
  let lastSlot = null;
  setInterval(() => {
    const s = FP.slot, busy = !document.getElementById('insp').hidden || !document.getElementById('buildCard').hidden || document.body.classList.contains('gx-modal');
    const t = busy ? '' : (HINTS[s] ?? ''); if (hint.textContent !== t) hint.textContent = t; hint.hidden = !t || FP.walk.on;
    if (s !== lastSlot) { lastSlot = s; hb.dataset.cur = s; }
  }, 400);

  /* ---------- the short guided tour for first-timers ---------- */
  const STEPS = [
    ['#hotbar', 'Your tools', 'Pick a tool here (or press 1–9), then tap in the model. Build moves walls, Paint and Floors change surfaces, Furnish places furniture.'],
    ['[data-slot="shop"]', 'Real products', 'Browse IKEA and Keramika Outlet. Download what you like and it appears under Furnish, Paint and Floors at its real size.'],
    ['#hViews', 'Jump to a room', 'Fly to any room, or save your favourite views.'],
    ['#hProject', 'The project', 'Rooms, checks, purchases, money, timeline, photos and documents. Everyone in the family sees the same.'],
    ['#hView', 'How it looks', 'Walls up or down, lights, time of day, before and after.'],
    ['#hUndo', 'Nothing can go wrong', 'Every change can be undone. Your designs save by themselves.'],
  ];
  const tour = X.el(`<div class="fp-tour" hidden><div class="fp-spot"></div><div class="fp-tip"><b></b><p></p><div class="row2"><button class="pill ghost" data-t="skip">Skip</button><button class="pill gold" data-t="next">Next</button></div><small></small></div></div>`);
  document.body.appendChild(tour);
  let ti = 0;
  function showStep() {
    const [sel, t, p] = STEPS[ti], el = document.querySelector(sel); if (!el || !el.offsetParent) { next(); return; }
    const r = el.getBoundingClientRect(), sp = tour.querySelector('.fp-spot'), tip = tour.querySelector('.fp-tip');
    Object.assign(sp.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    tip.querySelector('b').textContent = t; tip.querySelector('p').textContent = p; tip.querySelector('small').textContent = `${ti + 1} / ${STEPS.length}`;
    tip.querySelector('[data-t=next]').textContent = ti === STEPS.length - 1 ? "Let's go" : 'Next';
    const below = r.top < innerHeight / 2; tip.style.left = Math.max(12, Math.min(innerWidth - 332, r.left + r.width / 2 - 160)) + 'px';
    tip.style.top = below ? (r.bottom + 16) + 'px' : ''; tip.style.bottom = below ? '' : (innerHeight - r.top + 16) + 'px';
  }
  const end = () => { tour.hidden = true; localStorage.setItem('fp-tour1', '1'); };
  const next = () => { ti++; if (ti >= STEPS.length) end(); else showStep(); };
  tour.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'skip') end(); else next(); });
  X.startTour = () => { ti = 0; tour.hidden = false; showStep(); };
  addEventListener('resize', () => { if (!tour.hidden) showStep(); });
  if (localStorage.getItem('fp-tour1') !== '1') {
    const ob = $('onboard'); if (ob) ob.hidden = true; try { localStorage.setItem('apt-welcome', '1'); } catch (e) {}
    setTimeout(X.startTour, 1200);
  }
  const help = byText(/Help/);
  if (help) help.after(Object.assign(X.el('<button>🎓 Show the tour again</button>'), { onclick: () => { drop.hidden = true; X.startTour(); } }));
}
