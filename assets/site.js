import { $, $$, clamp, range, smooth, live, ptr, drive, fit, letters } from './base.js';
fit($('.foot__name'));
if (live) {
  // ---- the tide: a line of water that behaves like water, filled with the photograph of the sea
  const tide = $('.tide'), stage = $('.tide__stage'), cv = $('canvas', tide), c = cv.getContext('2d'), photo = $('.tide__photo'), say = $('.tide__say'), end = $('.tide__end');
  const word = $('.buoys'), buoys = letters(word).map(el => ({ el, y: 0, v: 0, r: 0, x: 0, w: 0, h: 0 })), N = 96, h = new Float32Array(N), v = new Float32Array(N);
  let W = 0, H = 0, D = 1;
  const rest = () => H * (W < 760 ? .64 : .74);
  function size() {
    W = stage.clientWidth; H = stage.clientHeight; D = Math.min(devicePixelRatio || 1, 1.5); cv.width = W * D; cv.height = H * D;
    // the letters stretch: as tall as the free sky, as wide as the screen
    const free = rest() - say.offsetHeight - (W < 760 ? 14 : 30), pad = W * .03, FS = free * 1.42; word.style.fontSize = FS + 'px';
    const total = () => buoys.reduce((s, b) => s + (b.w = b.el.offsetWidth), 0), set = w => { word.style.setProperty('--w', w + '%'); word.style.fontStretch = w + '%'; };
    let lo = 50, hi = 150; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; set(m); total() > W - 2 * pad ? hi = m : lo = m; } set(lo);
    const gap = W < 760 ? 5 : 12, room = W - 2 * pad - gap * 6;
    if (room / total() < .74) word.style.fontSize = FS * (room / total()) / .74 + 'px';   // never squeeze a letter past reading
    const k = Math.min(1.25, room / total()); let x = pad + Math.max(0, room - total() * k) / 2;
    for (const b of buoys) { b.k = k; b.x = x + b.w * k / 2; x += b.w * k + gap; b.h = b.el.offsetHeight; b.y = rest(); }
  }
  size(); document.fonts.load('900 100px display').then(size); let w0 = innerWidth; addEventListener('resize', () => { if (innerWidth !== w0 || !('ontouchstart' in window)) { w0 = innerWidth; size(); } });
  const splash = (x, f) => { const i = Math.round(x / W * (N - 1)); for (let k = -4; k <= 4; k++) if (v[i + k] !== undefined) v[i + k] += f * Math.exp(-k * k / 7); };
  stage.addEventListener('pointerdown', e => { const r = stage.getBoundingClientRect(), x = e.clientX - r.left; splash(x, 620); for (const b of buoys) if (Math.abs(b.x - x) < b.w * b.k * .55) b.v += 620; });
  let ox = -1, oy = -1, op = 0;
  drive(tide, (p, dt, r, now) => {
    const rise = smooth(range(p, .12, .84)), level = rest() + (-.16 * H - rest()) * rise, swell = W < 760 ? 5 : 9;
    if (ptr.seen && ox >= 0) { const dx = ptr.px - ox, dy = ptr.py - oy, near = Math.exp(-(((ptr.py - r.top - level) / (H * .3)) ** 2)); splash(ptr.px - r.left, clamp(dy * 5 + Math.abs(dx) * 2.2, -170, 170) * near); }
    ox = ptr.px; oy = ptr.py;
    const push = clamp((p - op) * 5200, -45, 45); op = p; for (let i = 0; i < N; i++) v[i] += push * Math.sin(i * .45 + now * 2) * .5;
    for (let s = 0; s < 3; s++) { const q = dt / 3; for (let i = 0; i < N; i++) { const a = h[Math.max(0, i - 1)], b = h[Math.min(N - 1, i + 1)]; v[i] += ((a + b - 2 * h[i]) * 1500 - h[i] * 26 - v[i] * 1.7) * q; } for (let i = 0; i < N; i++) h[i] = clamp(h[i] + v[i] * q, -90, 90); }
    const surf = x => { const f = clamp(x / W) * (N - 1), i = Math.floor(f), j = Math.min(N - 1, i + 1); return level + h[i] + (h[j] - h[i]) * (f - i) + Math.sin(x / W * (W < 760 ? 4 : 7) + now * 1.3) * swell + Math.sin(x / W * 17 - now * 1.9) * swell * .4; };
    // buoys: each letter floats on the water under it and leans with the slope
    for (const b of buoys) { const goal = surf(b.x) + b.h * .13, half = b.w * b.k * .4, slope = Math.atan2(surf(b.x + half) - surf(b.x - half), half * 2); b.v += ((goal - b.y) * 60 - b.v * 7) * dt; b.y += b.v * dt; b.r += (slope * (W < 760 ? .4 : .55) - b.r) * Math.min(1, dt * 7); b.el.style.transform = `translate(${b.x - b.w / 2}px, ${b.y - b.h}px) rotate(${b.r}rad) scaleX(${b.k})`; }
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.beginPath(); c.moveTo(0, H + 9); for (let i = 0; i <= 60; i++) c.lineTo(W * i / 60, surf(W * i / 60)); c.lineTo(W, H + 9); c.closePath();
    if (photo.complete && photo.naturalWidth) {
      c.save(); c.globalAlpha = .9 + .1 * smooth(range(rise, 0, .3)); c.clip();
      // the photograph's own horizon (65% down) starts at the water line, then the frame settles to fill the screen
      const z = 1.06 + .22 * (1 - rise), k = Math.max(W / photo.naturalWidth, H / photo.naturalHeight) * z, iw = photo.naturalWidth * k, ih = photo.naturalHeight * k, y0 = Math.max(H - ih, Math.min(0, rest() - 10 - ih * .665)), y1 = (H - ih) * .7;
      c.drawImage(photo, (W - iw) * clamp(.5 + (ptr.x - .5) * .12), y0 + (y1 - y0) * rise, iw, ih); c.restore();
    } else { c.fillStyle = '#0B6B78'; c.fill(); }
    c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo(W * i / 60, surf(W * i / 60)); c.lineWidth = W < 760 ? 4 : 7; c.strokeStyle = '#EAF7F3'; c.stroke();
    say.style.opacity = 1 - range(rise, .02, .2); say.style.visibility = rise > .2 ? 'hidden' : ''; say.style.transform = `translateY(${-rise * H * .3}px)`;
    const e = smooth(range(p, .7, .9)); end.style.opacity = e; end.style.transform = `translateY(${(1 - e) * 60}px)`;
  });

  // ---- the names take the shape of what they name
  const wave = (el, f) => { const s = letters(el); return (...a) => s.forEach((x, i) => { x.style.transform = `scaleY(${f(i / (s.length - 1), ...a)})`; }); };
  const jum = $('.jum h3'), twin = $('.twin'), dune = $('.dune h3'), gren = $('.gren h3');
  const j1 = wave(jum, (x, t) => 1 + .1 * Math.sin(x * 6 + t)), j2 = wave(twin, (x, t) => 1 + .1 * Math.sin(x * 6 + t)), d = wave(dune, (x, at) => .62 + 1.25 * Math.exp(-(((x - at) / .33) ** 2))), g = wave(gren, (x, open) => 1 + open * (1 - Math.abs(x - .5) * 2));
  for (const x of [jum, twin, dune, gren]) fit(x);
  const inside = (el, fn) => { let at = .5, u = 0; drive(el, (p, dt, r, now) => { at += ((ptr.seen && ptr.py > r.top ? ptr.x : .5 + Math.sin(now * .5) * .42) - at) * .06; const near = smooth(range(1 - r.top / innerHeight, .2, .95)); u += (near - u) * .12; fn(at, now, u); $('.shot img', el).style.transform = `scale(1.1) translate(${(.5 - at) * 4}%, ${(1 - u) * 5}%)`; }); };
  inside($('.jum'), (at, now) => { j1(now); j2(now); }); inside($('.dune'), at => d(at)); inside($('.gren'), (at, now, u) => g(u * (innerWidth < 760 ? 1.15 : .95)));

  // ---- the coast path, walked sideways
  const walk = $('.walk'), reel = $('.walk__reel'), caps = $$('.leg figcaption'), legs = $$('.leg img');
  drive(walk, p => { const run = Math.max(0, reel.scrollWidth - innerWidth), x = p * run; reel.style.transform = `translateX(${-x}px)`; caps.forEach((k, i) => { k.style.transform = `translateX(${(range(p, i * .2 - .1, i * .2 + .55) - .5) * -26}%)`; }); });
}
