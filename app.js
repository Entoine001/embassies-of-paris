const MAPW = 4660, MAPH = 2720, MPU = 4.422;
const CITY = [281, 241, 4069, 2180];
const QUARTER = [810, 573, 1358, 1108];
const REG = {
  EU: { label: 'Europe', color: 'var(--eu)' },
  AF: { label: 'Africa', color: 'var(--af)' },
  AM: { label: 'Americas', color: 'var(--am)' },
  AS: { label: 'Asia & Pacific', color: 'var(--as)' },
  ME: { label: 'Middle East', color: 'var(--me)' }
};
const TAGS = {
  P: ['Politics', 'Political dialogue', 'High-level visits, positions on world crises and the bilateral agenda.'],
  T: ['Trade', 'Trade & investment', 'Exports, investors, energy and business partnerships.'],
  C: ['Culture', 'Culture & education', 'Cultural centres, languages, students and heritage.'],
  D: ['People', 'Consular & diaspora', 'Passports, visas and support for a large community living in France.'],
  S: ['Defence', 'Security & defence', 'Military cooperation, arms programmes and shared security concerns.'],
  V: ['Aid', 'Development & humanitarian', 'Development funding, crisis response and reconstruction.'],
  F: ['Franc.', 'Francophonie', 'Shared use of French and membership of La Francophonie (OIF).'],
  E: ['EU', 'European Union', 'Fellow EU member: coordination in Brussels on shared European laws.']
};
const CATS = {
  power: { label: 'Seats of power', color: 'var(--ink)' },
  intl: { label: 'International organisation', color: 'var(--intl)' },
  landmark: { label: 'Landmark', color: 'var(--landmark)' },
  station: { label: 'Railway station', color: 'var(--station)' }
};
const LAYERS = [
  ['emb', 'Embassies', 'var(--eu)', '50%'], ['power', 'Seats of power', 'var(--ink)', '2px'], ['intl', 'International orgs', 'var(--intl)', '2px'],
  ['landmark', 'Landmarks', 'var(--landmark)', '2px'], ['station', 'Stations', 'var(--station)', '2px'], ['streets', 'Street names', 'var(--street)', '1px'], ['arrs', 'Arrondissements', 'var(--arr)', '0']
];
const PICKS = [['US', 'oldest ally'], ['GB', 'Entente Cordiale'], ['DE', 'Élysée Treaty'], ['VA', 'dean of the corps'], ['MA', 'large diaspora'], ['CN', 'since 1964']];
const dist = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const fmtD = (m) => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km';
const ord = (n) => n + (n === 1 ? 'er' : 'e');

class Component extends DCLogic {
  constructor(props) {
    super(props);
    const v = this.fit(CITY, 0.04, 1000, 620);
    let theme = 'dark';
    try { if (localStorage.getItem('embassies-theme') === 'light') theme = 'light'; } catch (e) { /* storage blocked: keep the default */ }
    this.state = { theme, q: '', reg: 'ALL', sel: null, poi: null, arr: null, cw: 1000, ch: 620, vx: v.vx, vy: v.vy, vw: v.vw,
      layers: { emb: true, power: true, intl: true, landmark: true, station: false, streets: true, arrs: true } };
    this.pointers = new Map();
    this.touched = false;
    this.dragEnd = 0;
    this.mapRef = (el) => { if (el === this.el) return; this.detach(); this.el = el; if (el) this.attach(el); };
  }
  componentWillUnmount() { this.detach(); if (this.raf) cancelAnimationFrame(this.raf); }

  fit(bb, pad, cw, ch) {
    const [bx, by, bw, bh] = bb;
    const w = Math.max(bw, bh * cw / ch) * (1 + pad);
    return { vx: bx + bw / 2 - w / 2, vy: by + bh / 2 - (w * ch / cw) / 2, vw: w };
  }
  clamp(v, cw, ch) {
    const vw = Math.min(this.fit(CITY, 0.04, cw, ch).vw * 1.25, Math.max(cw / 3.2, v.vw));
    const vh = vw * ch / cw;
    let cx = v.vx + v.vw / 2, cy = v.vy + (v.vw * ch / cw) / 2;
    cx = Math.min(MAPW, Math.max(0, cx)); cy = Math.min(MAPH, Math.max(0, cy));
    return { vx: cx - vw / 2, vy: cy - vh / 2, vw };
  }
  setView(v) { const { cw, ch } = this.state; this.setState(this.clamp(v, cw, ch)); }
  zoomAt(f, px, py) {
    const { vx, vy, vw, cw, ch } = this.state;
    const u = vw / cw, mx = vx + px * u, my = vy + py * u;
    const nw = this.clamp({ vx, vy, vw: vw / f }, cw, ch).vw;
    this.setView({ vx: mx - px * nw / cw, vy: my - py * nw / cw, vw: nw });
  }
  reduced() { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  flyTo(target) {
    this.touched = true;
    const { cw, ch } = this.state;
    const t = this.clamp(target, cw, ch);
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.reduced()) { this.setState(t); return; }
    const s = { vx: this.state.vx, vy: this.state.vy, vw: this.state.vw };
    const sc = { x: s.vx + s.vw / 2, y: s.vy + s.vw * ch / cw / 2 }, tc = { x: t.vx + t.vw / 2, y: t.vy + t.vw * ch / cw / 2 };
    const t0 = performance.now(), dur = 420;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const w = Math.exp(Math.log(s.vw) + (Math.log(t.vw) - Math.log(s.vw)) * e);
      const cx = sc.x + (tc.x - sc.x) * e, cy = sc.y + (tc.y - sc.y) * e;
      this.setState({ vx: cx - w / 2, vy: cy - w * ch / cw / 2, vw: w });
      if (k < 1) this.raf = requestAnimationFrame(step); else this.raf = null;
    };
    this.raf = requestAnimationFrame(step);
  }
  flyToPoint(x, y, z) {
    const { cw, ch, vw } = this.state;
    const w = Math.min(vw, cw / z);
    this.flyTo({ vx: x - w / 2, vy: y - (w * ch / cw) / 2, vw: w });
  }

  attach(el) {
    el.tabIndex = 0;
    const local = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    this.onWheel = (e) => {
      e.preventDefault(); this.touched = true;
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      const p = local(e);
      this.zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0022)), p.x, p.y);
    };
    this.onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.pointers.set(e.pointerId, local(e));
      if (this.pointers.size === 1) { this.moved = false; this.downAt = local(e); }
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
      window.addEventListener('pointermove', this.onMove);
      window.addEventListener('pointerup', this.onUp);
      window.addEventListener('pointercancel', this.onUp);
    };
    this.onMove = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const p = local(e), prev = this.pointers.get(e.pointerId);
      const { vx, vy, vw, cw } = this.state, u = vw / cw;
      if (this.pointers.size === 1) {
        if (!this.moved && Math.hypot(p.x - this.downAt.x, p.y - this.downAt.y) > 5) this.moved = true;
        if (this.moved) { this.touched = true; this.setView({ vx: vx - (p.x - prev.x) * u, vy: vy - (p.y - prev.y) * u, vw }); }
        this.pointers.set(e.pointerId, p);
      } else if (this.pointers.size === 2) {
        const ids = [...this.pointers.keys()], other = this.pointers.get(ids[0] === e.pointerId ? ids[1] : ids[0]);
        const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(p.x - other.x, p.y - other.y);
        this.pointers.set(e.pointerId, p);
        this.moved = true; this.touched = true;
        if (d0 > 0) this.zoomAt(d1 / d0, (p.x + other.x) / 2, (p.y + other.y) / 2);
      }
    };
    this.onUp = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size === 0) {
        if (this.moved) this.dragEnd = performance.now();
        window.removeEventListener('pointermove', this.onMove);
        window.removeEventListener('pointerup', this.onUp);
        window.removeEventListener('pointercancel', this.onUp);
      }
    };
    this.onDbl = (e) => { const p = local(e); this.touched = true; this.zoomAt(2, p.x, p.y); };
    this.onKey = (e) => {
      if (e.target !== el) return;
      const { vx, vy, vw, cw, ch } = this.state, u = vw / cw, s = 90 * u;
      const k = e.key;
      if (k === 'ArrowLeft') this.setView({ vx: vx - s, vy, vw });
      else if (k === 'ArrowRight') this.setView({ vx: vx + s, vy, vw });
      else if (k === 'ArrowUp') this.setView({ vx, vy: vy - s, vw });
      else if (k === 'ArrowDown') this.setView({ vx, vy: vy + s, vw });
      else if (k === '+' || k === '=') this.zoomAt(1.5, cw / 2, ch / 2);
      else if (k === '-' || k === '_') this.zoomAt(1 / 1.5, cw / 2, ch / 2);
      else if (k === '0') this.flyTo(this.fit(CITY, 0.04, cw, ch));
      else return;
      e.preventDefault(); this.touched = true;
    };
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('dblclick', this.onDbl);
    el.addEventListener('keydown', this.onKey);
    if (typeof ResizeObserver === 'function') {
      this.ro = new ResizeObserver(() => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const { vx, vy, vw, cw, ch } = this.state;
        if (!this.touched) { this.setState({ cw: r.width, ch: r.height, ...this.fit(CITY, 0.04, r.width, r.height) }); return; }
        const cx = vx + vw / 2, cy = vy + (vw * ch / cw) / 2, nw = vw * r.width / cw;
        this.setState({ cw: r.width, ch: r.height, vx: cx - nw / 2, vy: cy - (nw * r.height / r.width) / 2, vw: nw });
      });
      this.ro.observe(el);
    }
  }
  detach() {
    const el = this.el;
    if (!el) return;
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('dblclick', this.onDbl);
    el.removeEventListener('keydown', this.onKey);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    if (this.ro) this.ro.disconnect();
  }
  dragging() { return performance.now() - this.dragEnd < 250; }

  renderVals() {
    const { q, reg, sel, poi, arr, vx, vy, vw, cw, ch, layers } = this.state;
    const theme = this.state.theme;
    const emb = DATA.emb;
    const byIso = {};
    emb.forEach((e) => { byIso[e.iso] = e; });
    const u = vw / cw, z = 1 / u, vh = vw * ch / cw;
    const z0 = cw / (CITY[2] * 1.04);
    const pinBase = z > 2.2 ? 7 : 5.5;
    const inView = (x, y, m) => x > vx - m && x < vx + vw + m && y > vy - m && y < vy + vh + m;
    const ql = q.trim().toLowerCase();
    const match = (e) => (reg === 'ALL' || e.reg === reg) && (!ql || e.name.toLowerCase().includes(ql) || e.iso.toLowerCase() === ql);
    const shownList = emb.filter(match);
    const pickEmb = (iso) => () => {
      if (this.dragging()) return;
      const e = byIso[iso];
      this.setState({ sel: iso, poi: null });
      this.flyToPoint(e.x, e.y, Math.max(1.1, z));
    };
    const pickPoi = (p) => () => {
      if (this.dragging()) return;
      this.setState({ poi: p.id, sel: null });
      this.flyToPoint(p.x, p.y, Math.max(0.9, z));
    };
    const pickArr = (a) => () => {
      if (this.dragging()) return;
      this.setState({ arr: a.n, sel: null, poi: null });
      this.flyTo(this.fit(a.bb, 0.12, cw, ch));
    };

    const toMap = () => { if (this.el && this.el.scrollIntoView) this.el.scrollIntoView({ behavior: this.reduced() ? 'auto' : 'smooth', block: 'center' }); };
    const go = {};
    emb.forEach((e) => { go[e.iso] = () => { this.dragEnd = 0; this.setState({ reg: 'ALL', q: '', layers: { ...layers, emb: true } }); pickEmb(e.iso)(); toMap(); }; });
    const euh = DATA.pois.find((p) => p.name.startsWith('EU House'));
    go.EUH = () => { this.dragEnd = 0; this.setState({ layers: { ...layers, intl: true } }); pickPoi(euh)(); toMap(); };
    go.AFU = () => { this.setState({ reg: 'AF', q: '', sel: null, poi: null, arr: null, layers: { ...layers, emb: true } }); this.flyTo(this.fit(CITY, 0.04, cw, ch)); toMap(); };
    const regions = [{ id: 'ALL', label: 'All regions', color: 'var(--ink)' }].concat(Object.keys(REG).map((id) => ({ id, label: REG[id].label, color: REG[id].color }))).map((r) => {
      const on = reg === r.id;
      return { ...r, on, count: r.id === 'ALL' ? emb.length : emb.filter((e) => e.reg === r.id).length,
        bg: on ? 'var(--ink)' : 'var(--card)', fg: on ? 'var(--card)' : 'var(--ink)', border: on ? 'var(--ink)' : 'var(--field)', ring: on ? 'var(--card)' : 'transparent',
        pick: () => this.setState({ reg: r.id }) };
    });
    const layerChips = LAYERS.map(([id, label, swatch, radius]) => {
      const on = !!layers[id];
      return { label, swatch, radius, on, op: on ? 1 : 0.35, bg: on ? 'var(--hover)' : 'var(--card)', border: on ? 'var(--chip-line)' : 'var(--line3)',
        pick: () => this.setState({ layers: { ...layers, [id]: !on } }) };
    });

    // base-map tiles: sharper levels only where needed
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const r = z * dpr, lvl = r > 1.1 ? 2 : r > 0.55 ? 1 : 0.5;
    const tiles = DATA.tiles.filter((t) => t.s > 0.5 && t.s <= lvl && t.x < vx + vw && t.x + t.w > vx && t.y < vy + vh && t.y + t.h > vy);

    const counts = {};
    emb.forEach((e) => { counts[e.arr] = (counts[e.arr] || 0) + 1; });
    const arrs = layers.arrs || arr ? DATA.arrs.filter((a) => layers.arrs || a.n === arr).map((a) => ({ ...a,
      fill: a.n === arr ? 'rgba(47,91,211,0.10)' : 'rgba(255,255,255,0)',
      stroke: a.n === arr ? 'var(--eu)' : 'var(--arr)', sw: (a.n === arr ? 3 : 1.4) * u, dash: a.n === arr ? 'none' : (6 * u) + ' ' + (4 * u),
      title: ord(a.n) + ' arrondissement · ' + (counts[a.n] || 0) + ' embassies', pick: pickArr(a) })) : [];
    const arrLabels = layers.arrs && z < 0.75 ? DATA.arrs.map((a) => ({ lx: a.lx, ly: a.ly, short: ord(a.n), fs: 15 * u, halo: 4 * u })) : [];

    const kept = [], hit = (sx, sy, hw) => kept.some((k) => Math.abs(k.sx - sx) < k.hw + hw + 6 && Math.abs(k.sy - sy) < 15);
    const pinLabels = [];
    if (layers.emb && z >= 1.6) {
      for (const p of shownList) {
        if (p.iso === sel || !inView(p.x, p.y, 0)) continue;
        const hw = p.name.length * 3.3, sx = (p.x - vx) * z + 10 + hw, sy = (p.y - vy) * z;
        if (hit(sx, sy, hw)) continue;
        kept.push({ sx, sy, hw });
        pinLabels.push({ name: p.name, tx: p.x + (pinBase + 4) * u, ty: p.y, fs: 11 * u, halo: 3 * u });
      }
    }
    const streets = [];
    if (layers.streets && z >= 0.55) {
      const cmax = z < 1.6 ? 0 : z < 2.4 ? 1 : 2, nMax = z < 0.9 ? 22 : Infinity;
      for (let i = 0; i < DATA.labels.length && i < nMax && kept.length < 140; i++) {
        const [n, x, y, a, c] = DATA.labels[i];
        if (c > cmax) break;
        if (!inView(x, y, -20 * u)) continue;
        const sx = (x - vx) * z, sy = (y - vy) * z, hw = n.length * 3.3;
        if (hit(sx, sy, hw)) continue;
        kept.push({ sx, sy, hw });
        streets.push({ n, x, y, a, fs: 11 * u, halo: 3.5 * u });
      }
    }

    const poiOn = DATA.pois.filter((p) => layers[p.cat]);
    const pois = poiOn.map((p) => {
      const s = (p.id === poi ? 15 : 10) * u;
      return { ...p, size: s, rx: p.x - s / 2, ry: p.y - s / 2, round: 2 * u, sw: 1.5 * u, fill: CATS[p.cat].color, pick: pickPoi(p) };
    });
    const poiLabels = poiOn.filter((p) => p.id !== poi && (z >= 0.75 || ((p.cat === 'power' || p.cat === 'intl') && z >= 0.45)) && inView(p.x, p.y, 0))
      .map((p) => ({ name: p.name, tx: p.x + 9 * u, ty: p.y, fs: 12 * u, halo: 3.5 * u, fill: CATS[p.cat].color }));

    const pins = layers.emb ? shownList.filter((e) => z < 1 || inView(e.x, e.y, 40 * u)).map((e) => ({ ...e, color: REG[e.reg].color,
      r: (sel === e.iso ? pinBase + 2.5 : pinBase) * u, sw: 1.5 * u, op: arr && e.arr !== arr ? 0.3 : 1, pick: pickEmb(e.iso) })) : [];

    const s = sel ? byIso[sel] : null;
    const ps = poi ? DATA.pois.find((p) => p.id === poi) : null;
    let mark = { x: 0, y: 0, ty: 0, ring: 0, rw: 0, fs: 0, halo: 0, name: '' };
    if (s) mark = { x: s.x, y: s.y, ty: s.y - (pinBase + 9) * u, ring: (pinBase + 7) * u, rw: 2 * u, fs: 15 * u, halo: 4 * u, name: s.name };
    else if (ps) mark = { x: ps.x, y: ps.y, ty: ps.y - 16 * u, ring: 14 * u, rw: 2 * u, fs: 15 * u, halo: 4 * u, name: ps.name };

    let showList = false, listItems = [], listKicker = '', listTitle = '', listSub = '';
    if (!s && !ps && arr) {
      showList = true;
      const inArr = emb.filter((e) => e.arr === arr && match(e));
      const a = DATA.arrs.find((x) => x.n === arr);
      listKicker = 'Arrondissement';
      listTitle = ord(arr) + ' · ' + (a ? a.name : '');
      listSub = inArr.length ? inArr.length + (inArr.length === 1 ? ' embassy' : ' embassies') + (reg !== 'ALL' || ql ? ' matching your filters' : '') : 'No embassy here' + (reg !== 'ALL' || ql ? ' matching your filters.' : '.');
      listItems = inArr.map((e) => ({ name: e.name, color: REG[e.reg].color, meta: REG[e.reg].label, pick: pickEmb(e.iso) }));
    } else if (!s && !ps && (ql || reg !== 'ALL')) {
      showList = true;
      listKicker = ql ? 'Search' : 'Region';
      listTitle = ql ? 'Results for “' + q.trim() + '”' : REG[reg].label;
      listSub = shownList.length ? shownList.length + (shownList.length === 1 ? ' embassy' : ' embassies') : (reg !== 'ALL' ? 'No match in ' + REG[reg].label + '. Try All regions, or the English name.' : 'No embassy matches. Try another spelling, or the English name.');
      listItems = shownList.map((e) => ({ name: e.name, color: REG[e.reg].color, meta: e.arr ? ord(e.arr) : e.where, pick: pickEmb(e.iso) }));
    }

    let selV = { approx: false }, selTags = [];
    if (s) {
      const near = DATA.pois.map((p) => ({ p, d: dist(s, p) })).sort((a, b) => a.d - b.d).slice(0, 2);
      selV = { ...s, color: REG[s.reg].color, regName: REG[s.reg].label, addrText: s.addr || 'See the embassy’s official website',
        near: near.map((n) => n.p.name + ' (' + fmtD(n.d) + ')').join(', '),
        osm: 'https://www.openstreetmap.org/?mlat=' + s.lat + '&mlon=' + s.lon + '#map=18/' + s.lat + '/' + s.lon };
      selTags = s.tags.split('').map((c) => ({ code: TAGS[c][0], label: TAGS[c][1], desc: TAGS[c][2] }));
    }
    let poiSel = {}, poiNear = [], poiMem = [];
    if (ps) {
      poiMem = (ps.mem || []).map((iso) => byIso[iso]).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name))
        .map((e) => ({ name: e.name, color: REG[e.reg].color, meta: e.arr ? ord(e.arr) : e.where, pick: pickEmb(e.iso) }));
      poiNear = emb.map((e) => ({ e, d: dist(ps, e) })).filter((x) => x.d <= 800).sort((a, b) => a.d - b.d)
        .map(({ e, d }) => ({ name: e.name, color: REG[e.reg].color, meta: fmtD(d), pick: pickEmb(e.iso) }));
      poiSel = { ...ps, catLabel: ps.grp || CATS[ps.cat].label, nearTitle: poiNear.length ? poiNear.length + (poiNear.length === 1 ? ' embassy' : ' embassies') + ' within 800 m' : 'No embassy within 800 m' };
    }

    // scale bar
    const target = 110 * u * MPU;
    const nice = [20, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000].filter((n) => n <= target).pop() || 20;
    const scalePx = Math.round(nice / (u * MPU));

    const arrChips = Object.keys(counts).map(Number).filter((n) => n > 0).sort((a, b) => counts[b] - counts[a]).map((n) => ({ label: ord(n), count: counts[n], pick: pickArr(DATA.arrs.find((a) => a.n === n)) }));

    return {
      total: emb.length, shown: shownList.length, q, regions, layerChips, mapRef: this.mapRef,
      viewBox: vx + ' ' + vy + ' ' + vw + ' ' + vh, tiles, arrs, arrLabels, streets, pois, poiLabels, pins, pinLabels,
      hasMark: !!(s || ps), mark,
      scaleLabel: nice >= 1000 ? nice / 1000 + ' km' : nice + ' m', scalePx, zoomLabel: (z / z0).toFixed(1),
      zoomInBtn: () => this.zoomAt(1.6, cw / 2, ch / 2), zoomOutBtn: () => this.zoomAt(1 / 1.6, cw / 2, ch / 2),
      theme, themeLabel: theme === 'dark' ? 'Light mode' : 'Dark mode',
      themeIcon: theme === 'dark' ? 'M9 5.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7M9 1v1.5M9 15.5V17M1 9h1.5M15.5 9H17M3.3 3.3l1.1 1.1M13.6 13.6l1.1 1.1M3.3 14.7l1.1-1.1M13.6 4.4l1.1-1.1' : 'M15.5 10.8A7 7 0 1 1 7.2 2.5a5.5 5.5 0 0 0 8.3 8.3z',
      toggleTheme: () => {
        const next = theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('embassies-theme', next); } catch (e) { /* choice lasts for this visit only */ }
        this.setState({ theme: next });
      },
      resetBtn: () => this.flyTo(this.fit(CITY, 0.04, cw, ch)), quarterBtn: () => this.flyTo(this.fit(QUARTER, 0.02, cw, ch)),
      showProfile: !!s, sel: selV, selTags, showPoi: !!ps, poiSel, poiNear, poiMem, poiHasMem: poiMem.length > 0, poiMemCount: poiMem.length, go,
      showList, hasArr: !!arr, listItems, listKicker, listTitle, listSub,
      showHome: !s && !ps && !showList, arrChips,
      picks: PICKS.map(([iso, hook]) => ({ name: byIso[iso].name, color: REG[byIso[iso].reg].color, hook, pick: pickEmb(iso) })),
      onSearch: (ev) => this.setState({ q: ev.target.value, sel: null, poi: null }),
      clearSel: () => this.setState({ sel: null }), clearPoi: () => this.setState({ poi: null }),
      clearArr: () => { this.setState({ arr: null }); }
    };
  }
}

mount(Component, document.getElementById('app-template'), document.getElementById('app'));
