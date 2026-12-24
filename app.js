(() => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; // phones
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms)), rand = (a, b) => a + Math.random() * (b - a);
  const card = $('#card'), stage = $('#stage'), page = $('#page'), form = $('#form'), silk = $('#silk'), ink = silk.getContext('2d');
  let spider = null, W = 0, H = 0, now = 0, pointer = { x: 0, y: 0 };

  // ---------- slabs: page elements with weight, driven by springs ----------
  const slab = (el, home) => ({ el, home, on: true, p: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 1 }, v: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 0 }, to: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 1 }, k: 60, c: 9, sway: 1, m: new DOMMatrix() });
  const door = slab(card, () => ({ x: -Math.round(card.offsetWidth / 2), y: -Math.round(card.offsetHeight / 2) })), slabs = $$('.stage').map(el => slab(el, () => ({ x: 0, y: 0 }))), title = slabs[0]; door.on = false;
  const set = (s, p, v = {}) => { Object.assign(s.p, p); Object.assign(s.v, v); };
  function move(s, dt) {
    for (const n in s.p) { if (still) { s.p[n] = s.to[n]; s.v[n] = 0; } else { s.v[n] += ((s.to[n] - s.p[n]) * s.k - s.v[n] * s.c) * dt; s.p[n] += s.v[n] * dt; } }
    if (s.flip && s.p.ry > 90) { s.p.ry -= 180; s.flip(); s.flip = null; s.to.ry = 0; } // swap sides edge-on
    const h = s.home(), q = still ? 0 : s.sway, typing = s === door && card.contains(document.activeElement) && document.activeElement.matches('input') ? 0.25 : 1;
    const rz = s.p.rz + Math.sin(now * 0.9) * 0.7 * q * typing, ry = s.p.ry + (Math.sin(now * 0.6) * 1.6 + pointer.x * 4) * q * typing, rx = s.p.rx + (Math.sin(now * 0.75) * 0.8 - pointer.y * 3) * q * typing;
    const t = `perspective(1200px) translate3d(${s.p.x.toFixed(2)}px, ${(s.p.y + Math.sin(now * 1.1) * 3 * q * typing).toFixed(2)}px, ${s.p.z.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
    s.el.style.transform = h.x || h.y ? `translate(${h.x}px, ${h.y}px) ${t}` : t; s.el.style.opacity = clamp(s.p.o);
    if (s === door) card.style.setProperty('--sheen', (ry * 2.4 + rz * 3).toFixed(1));
    s.m = new DOMMatrix(t);
  }
  // a point on a slab (0..1 across and down) in screen pixels, wherever it is flying
  const on = (s, u, v) => () => { const w = s.el.offsetWidth, h = s.el.offsetHeight, q = s.m.transformPoint(new DOMPoint((u - 0.5) * w, (v - 0.5) * h, 0, 1)), at = s === door ? { x: W / 2, y: H / 2 } : base(s.el, w, h); return { x: at.x + q.x / q.w, y: at.y + q.y / q.w, k: clamp(1 / q.w, 0.25, 1.3) }; };
  const base = (el, w, h) => { let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x: x + w / 2, y: y + h / 2 - scrollY }; };
  const within = (s, x, y) => { let best = [0.5, 0.5], d = Infinity; for (let u = 0.02; u < 1; u += 0.04) for (let v = 0.02; v < 1; v += 0.04) { const q = on(s, u, v)(), e = (q.x - x) ** 2 + (q.y - y) ** 2; if (e < d) { d = e; best = [u, v]; } } return on(s, ...best); };

  // ---------- silk ----------
  const N = 28, threads = new Set(), splats = new Set();
  function thread(from, to, thick = 1) { const t = { from, to, thick, age: 0, state: 'fly', off: new Float32Array(N + 1), vel: new Float32Array(N + 1), pts: [], fade: 1, twist: rand(0, 9) }; t.landed = new Promise(r => { t.land = r; }); threads.add(t); return t; }
  const letFall = t => { if (t.state !== 'fall') { t.state = 'fall'; t.old = t.pts.map(p => ({ ...p })); t.end = t.to; } };

  function splat(at, size = 1) {
    const arms = Array.from({ length: 11 + (Math.random() * 4 | 0) }, (_, i, a) => ({ a: 0, r: rand(15, 27) * (Math.random() < 0.3 ? 1.6 : 1) * size })); arms.forEach((m, i) => { m.a = (i + rand(-0.3, 0.3)) / arms.length * Math.PI * 2; m.b = rand(-0.12, 0.12); });
    const s = { at, arms, size, age: 0, life: 2.4, rings: [0.34, 0.6, 0.84].map(r => r + rand(-0.04, 0.04)), blobs: Array.from({ length: 7 }, () => [rand(-5, 5) * size, rand(-5, 5) * size, rand(1.4, 3.6) * size]) }; splats.add(s); return s;
  }

  function shape(t, dt) {
    const a = t.from(), b = t.to(), d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d; t.age += dt;
    if (t.state === 'fly') {
      const f = clamp(t.age / clamp(d / 3000, 0.13, 0.34)), e = 1 - (1 - f) ** 2;
      t.pts = Array.from({ length: N + 1 }, (_, i) => { const u = i / N, w = Math.sin(u * 17 - t.age * 60 + t.twist) * 15 * u * (1 - f * 0.55) * Math.min(1, (1 - u) * 6 + 0.25); t.off[i] = w; return { x: a.x + (b.x - a.x) * e * u + nx * w, y: a.y + (b.y - a.y) * e * u + ny * w }; });
      if (f >= 1 || still) { t.state = 'taut'; t.land(t); }
    } else if (t.state === 'taut') { // a plucked string between two moving ends
      for (let n = 0; n < 4; n++) { for (let i = 1; i < N; i++) t.vel[i] = (t.vel[i] + (t.off[i - 1] + t.off[i + 1] - 2 * t.off[i]) * 0.42) * 0.965; for (let i = 1; i < N; i++) t.off[i] += t.vel[i]; } t.off[0] = t.off[N] = 0;
      t.pts = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return { x: a.x + (b.x - a.x) * u + nx * t.off[i], y: a.y + (b.y - a.y) * u + ny * t.off[i] + Math.sin(u * Math.PI) * d * 0.006 }; });
    } else { // cut loose at the spider: swings and drops
      const P = t.pts, seg = t.seg ??= P.reduce((s, p, i) => i ? s + Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y) : 0, 0) / N; t.fade -= dt / 0.9;
      P.forEach((p, i) => { const o = t.old[i], x = p.x + (p.x - o.x) * 0.985, y = p.y + (p.y - o.y) * 0.985 + 1500 * dt * dt; t.old[i] = { x: p.x, y: p.y }; p.x = x; p.y = y; });
      for (let n = 0; n < 10; n++) { if (t.fade > 0.35) { P[N].x = b.x; P[N].y = b.y; } for (let i = 0; i < N; i++) { const p = P[i], q = P[i + 1], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, k = (l - seg) / l / 2; p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k; } }
      if (t.fade <= 0) threads.delete(t);
    }
  }
  const trace = (P, amp, turns, phase) => { ink.beginPath(); P.forEach((p, i) => { const q = P[Math.min(i + 1, N)], o = P[Math.max(i - 1, 0)], l = Math.hypot(q.x - o.x, q.y - o.y) || 1, w = amp * Math.sin(i * turns + phase), x = p.x - (q.y - o.y) / l * w, y = p.y + (q.x - o.x) / l * w; i ? ink.lineTo(x, y) : ink.moveTo(x, y); }); ink.stroke(); };
  function drawThread(t) {
    const P = t.pts; if (!P.length) return; const k = t.thick, stroke = (w, c, ...r) => { ink.lineWidth = w * k; ink.strokeStyle = c; trace(P, ...r); };
    ink.globalAlpha = clamp(t.fade); ink.lineJoin = ink.lineCap = 'round';
    stroke(7, 'rgba(0,0,0,.28)', 0, 0, 0); stroke(9, 'rgba(225,232,255,.05)', 0, 0, 0);
    stroke(2.6, 'rgba(128,126,134,.95)', 0, 0, 0); // shaded cord, then the fibres wound round it
    stroke(1.1, 'rgba(236,238,246,.95)', 1.0 * k, 1.9, t.twist); stroke(0.9, 'rgba(255,255,255,.85)', 1.3 * k, 1.9, t.twist + 2.1); stroke(0.6, 'rgba(210,212,224,.7)', 2.3 * k, 1.1, t.twist + 4.2); stroke(0.4, 'rgba(255,255,255,.45)', 3.4 * k, 0.7, t.twist + 1);
    ink.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 2; i < N; i += 5) { ink.beginPath(); ink.arc(P[i].x, P[i].y, 1.5 * k, 0, 7); ink.fill(); }
  }
  function drawSplat(s, dt) {
    s.age += dt; if (!s.hold && s.age > s.life) { splats.delete(s); return; }
    const p = s.at(), grow = still ? 1 : 1 - Math.exp(-s.age * 26) * Math.cos(s.age * 42), k = grow * (p.k ?? 1); ink.save(); ink.translate(p.x, p.y); ink.scale(k, k); ink.globalAlpha = s.hold ? s.fade ?? 1 : clamp((s.life - s.age) * 1.6); ink.lineCap = 'round';
    const tip = (m, r) => [Math.cos(m.a + m.b * r) * m.r * r, Math.sin(m.a + m.b * r) * m.r * r];
    for (const [dx, tone, w] of [[1.8, 'rgba(0,0,0,.4)', 1.5], [0, 'rgba(232,234,244,.95)', 1]]) {
      ink.strokeStyle = ink.fillStyle = tone; ink.translate(dx, dx);
      s.arms.forEach((m, i) => { const [x, y] = tip(m, 1), [cx, cy] = tip(m, 0.5), nx = -Math.sin(m.a), ny = Math.cos(m.a); ink.beginPath(); ink.moveTo(nx * 1.7, ny * 1.7); ink.quadraticCurveTo(cx + nx * 0.6, cy + ny * 0.6, x, y); ink.quadraticCurveTo(cx - nx * 0.6, cy - ny * 0.6, -nx * 1.7, -ny * 1.7); ink.fill();
        const o = s.arms[(i + 1) % s.arms.length]; ink.lineWidth = 0.7 * w; s.rings.forEach(r => { const [x1, y1] = tip(m, r), [x2, y2] = tip(o, r); ink.beginPath(); ink.moveTo(x1, y1); ink.quadraticCurveTo((x1 + x2) * 0.4, (y1 + y2) * 0.4, x2, y2); ink.stroke(); }); });
      s.blobs.forEach(([x, y, r]) => { ink.beginPath(); ink.arc(x, y, r, 0, 7); ink.fill(); }); ink.translate(-dx, -dx);
    }
    ink.restore();
  }

  // ---------- lines tied to the page: threads from the text to the spider's feet, and labels ending on its body ----------
  const strings = [], cord = (from, to, thick, show) => { const t = { from, to, thick, show, age: 0, state: 'taut', off: new Float32Array(N + 1), vel: new Float32Array(N + 1), pts: [], fade: 1, twist: rand(0, 9) }; strings.push(t); return t; };
  const part = n => () => spider ? spider.part(n) : { x: W, y: H * 0.4 };
  const settled = i => W < 736 || slabs[i].p.o < 0.9 ? 0 : clamp(1 - Math.abs(slabs[i].el.closest('section').getBoundingClientRect().top) / (H * 0.35));
  // the spider holds the words: two threads on the heading, one on the end of each line below it
  const held = $$('#silk-section .stage > *'), ends = () => held.flatMap((el, i) => { const r = document.createRange(); r.selectNodeContents(el); const q = [...r.getClientRects()]; return i ? q.map(b => [b.right, b.top + b.height / 2]) : [[q[0].right, q[0].top + q[0].height * 0.38], [q[0].right, q[0].top + q[0].height * 0.72]]; });
  let tied = [], tiedAt = -1;
  const strum = [3, 5, 7, 1, 4, 0].map((foot, i) => { const at = () => { if (tiedAt !== now) { tied = ends(); tiedAt = now; } const e = tied[Math.min(i, tied.length - 1)]; return { x: e[0] + 16, y: e[1] }; };
    const t = cord(at, part(foot), 0.62, () => settled(1)); t.knot = splat(at, 0.42); splats.delete(t.knot); t.knot.hold = true; return t; });
  const labels = $$('#parts li').map(li => { const t = cord(() => { const b = li.getBoundingClientRect(); return { x: b.right, y: b.bottom - 1 }; }, part(li.dataset.part), 0.5, () => settled(3)); t.end = true; li.addEventListener('pointerenter', () => bump(t, 0.75, 9)); return t; });
  const bump = (t, at, n) => { for (let i = 1; i < N; i++) t.vel[i] += n * Math.exp(-(((i / N - at) * 9) ** 2)); };
  function strumAt(x0, y0, x1, y1) { strum.forEach(t => { if (!(t.fade > 0.1) || t.pts.length <= N) return; const i = clamp(Math.round((x1 - t.pts[0].x) / (t.pts[N].x - t.pts[0].x || 1) * N), 1, N - 1), y = t.pts[i].y; if (x1 > t.pts[0].x && x1 < t.pts[N].x && (y0 - y) * (y1 - y) <= 0 && y0 !== y1) { bump(t, i / N, clamp((y1 - y0) * 0.5, -11, 11)); sound.play('twang', strum.indexOf(t)); spider?.feel({ x: x1, y: y1 }, 0.12); slabs[1].v.x += 16; slabs[1].v.rz += clamp(y1 - y0, -2, 2); } }); }

  const dragline = cord(() => ({ x: part('silk')().x, y: -20 }), part('silk'), 0.7, () => spider?.line ?? 0);

  // ---------- throwing ----------
  const hand = () => spider ? spider.tip() : { x: W * 0.92, y: -10 };
  // resolves on impact; call done() to cut the thread
  async function shoot(at, { size = 1, thick = 1 } = {}) {
    const act = spider?.cast(at); await wait(spider ? 130 : 0); sound.play('thwip');
    const t = thread(hand, at, thick); await t.landed; sound.play('splat'); const s = splat(at, size);
    return { reel() { s.hold = true; spider?.reel(act); }, done() { s.hold = false; s.age = Math.max(s.age, s.life - 1.1); letFall(t); spider?.letGo(act); }, pluck(n) { for (let i = 1; i < N; i++) t.vel[i] += n * Math.sin(i / N * Math.PI); } };
  }
  // a new section is thrown a line and hauled into place
  async function haul(s) {
    if (s.shown) return; s.shown = true; if (still) { s.to.o = s.p.o = 1; return; }
    set(s, { x: -W * 0.5, y: H * 0.12, z: -700, rx: -12, ry: 48, rz: -9, o: 0 }); s.to = { ...s.p, o: 1 }; s.k = 40; s.c = 8; move(s, 0);
    const w = await shoot(on(s, 0.8, 0.12), { size: 1.5, thick: 1.3 }); w.reel(); w.pluck(8); s.k = 50; s.c = 8.6; s.to = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 1 }; await wait(420); w.done();
  }
  const poke = async at => { const w = await shoot(at, { size: 0.9, thick: 0.85 }); await wait(140); w.done(); };

  // ---------- the door (login / register) ----------
  const nearest = () => slabs.reduce((a, b) => { const d = s => { const q = s.el.closest('section').getBoundingClientRect(); return Math.abs(clamp(H / 2, q.top, q.bottom) - H / 2) + Math.abs(q.top) * 0.001; }; return d(b) < d(a) ? b : a; });
  history.scrollRestoration = 'manual'; // closing the card steps back in history, which must not move the page
  let veil = null, mode = 'login', busy = false, opener = null, user = null, ropes = [];
  const seat = () => W < 736 ? { x: 0, y: 0 } : { x: -Math.min(W * 0.17, 260), y: 8 };
  function dress(m) {
    mode = m; const r = m === 'register', name = r ? 'Create account' : 'Login';
    $('#title').textContent = $('#submit').textContent = name; $('.only-register').hidden = !r; $('#ask').textContent = r ? 'Already have an account?' : 'New here?'; $('#swap').textContent = r ? 'Login instead' : 'Create an account';
    form.password.autocomplete = r ? 'new-password' : 'current-password'; form.password.value = ''; complain('');
  }
  const complain = (text, field) => { $('#error').textContent = text; [...form.elements].forEach(e => e.removeAttribute?.('aria-invalid')); if (field) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', 'error'); field.focus(); } };
  const first = () => (mode === 'register' ? form.name : form.email);
  const field = n => form.elements[n];

  async function open(m, from) {
    opener = from; dress(m); card.hidden = false; document.documentElement.style.overflow = 'hidden'; if (!history.state?.card) history.pushState({ card: true }, '');
    const s0 = nearest(); veil = s0; page.inert = true; door.on = true; door.sway = 0;
    const far = { x: -W * 0.62, y: -H * 0.62, z: -2600, rx: 30, ry: -58, rz: -24, o: 0 };
    set(door, far, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 0 }); door.to = { ...far, o: 1 }; door.k = 26; door.c = 7; move(door, 0);
    s0.shown = true; s0.k = 50; s0.c = 9; s0.to = { x: -40, y: 30, z: -900, rx: 8, ry: 18, rz: -3, o: 0 };
    const w = await shoot(on(door, 0.9, 0.12), { size: 1.7, thick: 1.5 }); w.reel(); w.pluck(9);
    const s = seat(); // three hauls, hand over hand
    door.k = 46; door.c = 8.5; door.to = { x: far.x * 0.62, y: far.y * 0.5, z: -1500, rx: -14, ry: 40, rz: 14, o: 1 }; await wait(210); w.pluck(7);
    door.to = { x: far.x * 0.25, y: far.y * 0.1, z: -560, rx: 12, ry: -24, rz: -9, o: 1 }; await wait(210); w.pluck(7);
    door.k = 74; door.c = 9; door.to = { ...s, z: 0, rx: 0, ry: 0, rz: 0, o: 1 }; await wait(260);
    ropes = [[0.06, -0.05], [0.94, 0.05]].map(([u, lean]) => { const to = on(door, u, 0.012), t = thread(() => ({ x: W / 2 + s.x + (u - 0.5) * card.offsetWidth * 1.25 + lean * W, y: -20 }), to, 1.1); t.landed.then(() => { t.knot = splat(to, 0.75); t.knot.hold = true; }); return t; });
    w.done(); door.sway = 1; (first().name === undefined ? field('email') : field(mode === 'register' ? 'name' : 'email')).focus({ preventScroll: true });
  }
  async function shut(keepTitle) {
    const w = await shoot(on(door, 0.5, 0.5), { size: 1.9, thick: 1.5 }); w.reel(); w.pluck(9); door.sway = 0;
    ropes.forEach(t => { if (t.knot) t.knot.hold = false; letFall(t); }); ropes = [];
    door.k = 30; door.c = 5; door.to = { x: W * 0.55, y: -H * 0.95, z: -900, rx: 50, ry: 70, rz: 38, o: 1 }; await wait(330); w.done(); door.to = { ...door.to, y: -H * 1.7, o: 0 }; await wait(260);
    door.on = false; card.hidden = true; page.inert = false; document.documentElement.style.overflow = ''; form.reset(); complain(''); if (history.state?.card) history.back();
    if (!keepTitle || veil !== title) { veil.k = 50; veil.c = 8; veil.to = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 1 }; }
  }
  async function turn(m) {
    if (still) { dress(m); field(m === 'register' ? 'name' : 'email').focus(); return; }
    const w = await shoot(on(door, 0.04, 0.4), { size: 1.5, thick: 1.4 }); w.reel(); w.pluck(9); door.k = 38; door.c = 7.4;
    await new Promise(r => { door.flip = () => { dress(m); r(); }; door.to = { ...door.to, ry: 180 }; door.v.ry = 260; door.v.rz = -40; }); w.done(); await wait(180); field(m === 'register' ? 'name' : 'email').focus({ preventScroll: true });
  }

  // ---------- headline ----------
  const views = { home: ['Pull on a thread', matchMedia('(hover: hover)').matches && !still ? 'Click anything and the spider webs it. Drag the web too hard and it tears.' : 'Click anything. The spider webs it and drags it to you.'], in: ['You are in', 'Log out and the spider drags the door back.'] };
  function write(v) { $('#head').textContent = v === 'in' ? `You are in, ${user}` : views[v][0]; $('#sub').textContent = views[v][1]; }
  async function show(v, silent) {
    if (!silent) { const w = await shoot(on(title, 0.72, 0.3), { size: 1.6, thick: 1.4 }); w.reel(); w.pluck(8); title.k = 34; title.c = 6; title.to = { x: W * 0.35, y: -H * 0.9, z: -700, rx: 40, ry: -50, rz: 30, o: 0 }; await wait(330); w.done(); }
    write(v); title.shown = true; set(title, { x: -W * 0.75, y: H * 0.25, z: -900, rx: -20, ry: 55, rz: -16, o: 0 }, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 0 }); title.to = { ...title.p, o: 1 }; title.k = 40; title.c = 8; move(title, 0);
    const w = await shoot(on(title, 0.85, 0.25), { size: 1.6, thick: 1.4 }); w.reel(); w.pluck(8); title.k = 52; title.c = 8.6; title.to = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, o: 1 }; await wait(420); w.done();
  }
  const session = name => { user = name; $$('.out').forEach(e => { e.hidden = !!name; }); $$('.in').forEach(e => { e.hidden = !name; }); };

  // the web grabs the page itself and pulls it along
  async function travel(id) {
    const top = id === 'top' ? 0 : $(`[data-name="${id}"]`).getBoundingClientRect().top + scrollY, from = scrollY, gap = top - from; if (Math.abs(gap) < 4) return;
    if (still) { scrollTo(0, top); return; }
    const w = await shoot(() => ({ x: W * 0.36, y: gap > 0 ? H - 26 : 90 }), { size: 1.5, thick: 1.4 }); w.reel(); w.pluck(9);
    const time = clamp(500 + Math.abs(gap) * 0.28, 700, 1700), t0 = performance.now(); let cut = false;
    await new Promise(done => { const step = t => { const f = clamp((t - t0) / time), e = f < 0.5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2; scrollTo(0, from + gap * e); if (f > 0.55 && !cut) { cut = true; w.done(); } f < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
  }

  // ---------- clicks ----------
  const middle = el => () => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  let intro = false, queued = null;
  const run = async job => { if (busy) { if (intro) queued = job; return; } busy = true; try { await job(); } finally { busy = false; } };
  const acts = {
    login: b => run(() => open('login', b)), register: b => run(() => open('register', b)),
    logout: b => run(async () => { await poke(middle(b)); session(null); write('home'); await travel('top'); await open('login', $('nav .out .btn')); }),
    close: () => run(async () => { await shut(); opener?.isConnected && opener.focus({ preventScroll: true }); }),
    home: () => run(async () => { await shut(); await travel('top'); $('.brand').focus({ preventScroll: true }); }),
    sound: b => { const yes = sound.toggle(); b.setAttribute('aria-pressed', yes); b.title = yes ? 'Turn sound off' : 'Turn sound on'; if (yes) setTimeout(() => sound.play('thwip'), 150); },
    hunt: () => run(async () => { await spider?.hunt(); }),
    go: (b, id) => run(() => travel(id)),
    swap: () => run(() => turn(mode === 'login' ? 'register' : 'login')),
    peek: b => run(async () => { const w = await shoot(middle(b), { size: 0.8, thick: 0.9 }); const show = form.password.type === 'password'; form.password.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', show); door.v.rz += 14; w.done(); }),
  };
  // the web itself: take hold of empty space, pull, and it stretches or tears (mouse and pen; a finger scrolls the page)
  let pulling = null, dragged = false; const bare = e => card.hidden && !e.target.closest('button, a, input, .stage, header, footer');
  addEventListener('pointerdown', e => { dragged = false; if (e.button || e.pointerType === 'touch' || still || !spider || !bare(e)) return; const p = { x: e.clientX, y: e.clientY }; if (spider.grab(p)) pulling = p; });
  addEventListener('mousedown', e => { if (pulling) e.preventDefault(); }); // no text selection while pulling
  addEventListener('pointermove', e => {
    if (!pulling) return; const p = { x: e.clientX, y: e.clientY }; if (Math.hypot(p.x - pulling.x, p.y - pulling.y) > 6) { dragged = true; document.documentElement.classList.add('pulling'); }
    if (spider.drag(p)) { sound.play('tear'); for (let i = 0; i < 5; i++) { const a = rand(0, 7), end = { x: pulling.x + Math.cos(a) * 60, y: pulling.y + Math.sin(a) * 60 }, t = thread(() => p, () => end, 0.4); t.pts = Array.from({ length: N + 1 }, (_, k) => ({ x: p.x + (end.x - p.x) * k / N + rand(-3, 3), y: p.y + (end.y - p.y) * k / N + rand(-3, 3) })); letFall(t); } drop(); }
  });
  const drop = () => { if (!pulling) return; pulling = null; document.documentElement.classList.remove('pulling'); if (spider.release() > 0.25) sound.play('twang', 2); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('blur', drop);
  document.addEventListener('click', e => {
    if (dragged) { dragged = false; return; } // that was a pull, not a click
    const b = e.target.closest('[data-act]'); if (b) { const [act, arg] = b.dataset.act.split(':'); acts[act](b, arg); return; }
    if (e.target.closest('button, input, label')) return;
    if (!card.hidden && !e.target.closest('.card')) { if (!busy) acts.close(); return; } // anywhere outside the card puts it away
    const p = { x: e.clientX, y: e.clientY }, s = e.target.closest('.card') ? door : slabs.find(q => q.el.contains(e.target)) ?? null; // empty space, or a tug on whatever is there
    if (!s) poke(() => p); else shoot(within(s, p.x, p.y), { thick: 0.95 }).then(async w => { w.pluck(6); const h = hand(), d = Math.hypot(h.x - p.x, h.y - p.y) || 1; s.v.x += (h.x - p.x) / d * 260; s.v.y += (h.y - p.y) / d * 260; s.v.rz += 34; s.v.ry += 50; await wait(160); w.done(); });
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    run(async () => {
      const email = field('email'), pw = field('password'), name = field('name'), reg = mode === 'register';
      const bad = reg && !name.value.trim() ? ['Enter your name', name] : !email.value.trim() || !email.checkValidity() ? ['Enter a valid email address', email] : pw.value.length < 8 ? ['Use at least 8 characters for the password', pw] : null;
      if (bad) { const w = await shoot(middle(bad[1]), { size: 1.1 }); w.pluck(8); door.v.x += 520; door.v.rz += 60; complain(...bad); await wait(160); w.done(); return; }
      // demo: there is no server, so nothing is checked, sent or stored
      session((reg ? name.value.trim() : email.value.split('@')[0]).slice(0, 24)); await shut(true); await travel('top'); await show('in', true); $('nav .in .btn').focus({ preventScroll: true });
    });
  });
  addEventListener('keydown', e => {
    if (card.hidden) return; if (e.key === 'Escape') acts.close();
    if (e.key === 'Tab') { const f = [...card.querySelectorAll('button, input')].filter(x => x.offsetParent), a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && (document.activeElement === z || !card.contains(document.activeElement))) { e.preventDefault(); a.focus(); } }
  });
  addEventListener('popstate', () => { if (!card.hidden && !history.state?.card) { if (busy) history.pushState({ card: true }, ''); else acts.close(); } }); // the browser's Back button closes the card too
  addEventListener('pointermove', e => { strumAt(pointer.px ?? e.clientX, pointer.py ?? e.clientY, e.clientX, e.clientY); pointer.px = e.clientX; pointer.py = e.clientY; pointer.tx = e.clientX / W - 0.5; pointer.ty = e.clientY / H - 0.5; spider?.look(e.clientX, e.clientY); }, { passive: true });

  // ---------- scrolling: where the spider stands in each section ----------
  const POSE = [{ x: 0.42, y: 0.02, k: 1, face: 2.0, calm: 0 }, { x: 0.5, y: -0.04, k: 0.95, face: 1.75, calm: 0.9 }, { x: 0.4, y: 0, k: 1.02, face: 2.0, calm: 0 }, { x: 0.42, y: 0.06, k: 1.42, face: 0.75, calm: 1 }, { x: 0.45, y: 0, k: 1.1, face: 1.7, calm: 0 }];
  const parts = $$('main > section'), steps = $$('#steps li'), smooth = t => t * t * (3 - 2 * t);
  function follow() {
    let p = { ...POSE[0] }; const tops = parts.map(s => s.getBoundingClientRect().top);
    for (let i = 1; i < parts.length; i++) { const f = smooth(clamp(1 - tops[i] / H)); for (const n in p) p[n] += (POSE[i][n] - p[n]) * f; }
    spider?.pose(p);
    const top = tops[2], run = parts[2].offsetHeight - H, f = clamp(-top / run / 0.88); spider?.build(still || top >= H ? 1 : top > 0 ? smooth(top / H) : Math.max(0.01, f));
    const now = f < 0.34 ? 0 : f < 0.985 ? 1 : 2; steps.forEach((li, i) => li.classList.toggle('now', i === now));
    slabs.forEach((s, i) => { const b = s.el.closest('.scene').getBoundingClientRect(); s.near = b.top < H * 1.2 && b.bottom > -H * 0.2; if (i && !s.shown && card.hidden && b.top < H * 0.45 && b.bottom > H * 0.4) haul(s); });
  }

  // ---------- loop ----------
  function size() { W = innerWidth; H = innerHeight; const d = Math.min(lite ? 1.5 : 2, devicePixelRatio || 1), w = Math.round(W * d), h = Math.round((silk.clientHeight || H) * d); if (silk.width !== w || silk.height !== h) { silk.width = w; silk.height = h; ink.setTransform(d, 0, 0, d, 0, 0); } if (door.on && ropes.length) Object.assign(door.to, seat()); }
  size(); addEventListener('resize', size);
  const fly = $('#fly'); let last = performance.now(), drawn = 0;
  slabs.slice(1).forEach(s => { if (!still) s.p.o = s.to.o = 0; });
  function frame(t) {
    const dt = clamp((t - last) / 1000, 0.001, 1 / 30); last = t; now += dt;
    pointer.x += ((pointer.tx ?? 0) - pointer.x) * Math.min(1, dt * 4); pointer.y += ((pointer.ty ?? 0) - pointer.y) * Math.min(1, dt * 4);
    const prey = spider?.fly(), hint = card.hidden && prey; spider?.hungry(card.hidden && !busy); fly.hidden = !hint; if (hint) fly.style.transform = `translate(${prey.x.toFixed(1)}px, ${prey.y.toFixed(1)}px)`; if (spider) sound.levels(spider.rain, spider.buzz);
    follow(); if (spider && (!still || t - drawn > 200)) { spider.frame(dt, now); drawn = t; }
    slabs.forEach(s => { if (s.near) move(s, dt); }); if (door.on) move(door, dt);
    ink.clearRect(0, 0, W, silk.height); strings.forEach(s => { s.fade = card.hidden ? s.show() : 0; if (s.fade <= 0.01) return; shape(s, dt); drawThread(s); if (s.knot) { s.knot.fade = s.fade; drawSplat(s.knot, dt); } if (s.end) { const e = s.pts[N]; ink.beginPath(); ink.arc(e.x, e.y, 4, 0, 7); ink.lineWidth = 1.5; ink.strokeStyle = 'rgba(240,242,250,.95)'; ink.stroke(); } }); threads.forEach(s => { shape(s, dt); drawThread(s); }); splats.forEach(s => drawSplat(s, dt)); ink.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (!still) title.p.o = title.to.o = 0;
  makeSpider($('#scene'), still, lite).then(s => { s.on = (name, x) => sound.play(name, x); s.frame(0.016, 0); spider = s; }, e => console.warn('Running without the 3D scene:', e.message)).then(async () => {
    write('home'); title.shown = true; if (still) return;
    intro = true; await run(async () => { await spider?.arrive(); await show('home', true); }); intro = false; if (queued) run(queued); // a click made during the entrance still counts
  });
})();
