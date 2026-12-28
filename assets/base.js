// shared by every site: one frame loop, pinned-scene progress, type fitting, the form.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const smooth = t => t * t * (3 - 2 * t);
export const live = document.documentElement.classList.contains('js');
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

// pointer, eased toward the target so a mouse and a finger feel the same. x, y run 0..1 over the window.
export const ptr = { x: .5, y: .5, tx: .5, ty: .5, px: -1, py: -1, seen: false };
const move = e => { const t = e.touches ? e.touches[0] : e; ptr.px = t.clientX; ptr.py = t.clientY; ptr.tx = t.clientX / innerWidth; ptr.ty = t.clientY / innerHeight; ptr.seen = true; };
addEventListener('pointermove', move, { passive: true }); addEventListener('touchmove', move, { passive: true });

// drive(section, render): render(progress, seconds, rect) runs only while the section is on screen.
const on = new Set(); let raf = 0, last = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  ptr.x += (ptr.tx - ptr.x) * .12; ptr.y += (ptr.ty - ptr.y) * .12;
  for (const s of on) {
    const r = s.el.getBoundingClientRect(), goal = clamp(-r.top / Math.max(1, r.height - innerHeight));
    s.p = s.p === undefined || Math.abs(goal - s.p) < .0004 ? goal : s.p + (goal - s.p) * Math.min(1, dt * 11);
    s.fn(s.p, dt, r, now / 1000);
  }
  raf = on.size && !document.hidden ? requestAnimationFrame(loop) : 0;
}
const wake = () => { if (!raf && on.size) { last = performance.now(); raf = requestAnimationFrame(loop); } };
document.addEventListener('visibilitychange', wake);
const seen = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? on.add(e.target._s) : on.delete(e.target._s); wake(); }, { rootMargin: '10% 0px' });
export function drive(el, fn) { if (!el || !live) return; el._s = { el, fn }; seen.observe(el); }

// one <span> a letter; the word stays readable as the parent's aria-label
export function letters(el) {
  const word = el.textContent; if (!el.closest('[aria-hidden=true]')) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', word); }
  el.replaceChildren(...[...word].map(c => { const s = document.createElement('span'); s.textContent = c === ' ' ? '\u00a0' : c; s.style.display = 'inline-block'; s.ariaHidden = 'true'; return s; }));
  return [...el.children];
}
// fit(el): the word runs edge to edge in its parent. Runs again when the font lands and on resize.
export function fit(el, max = 1e4) {
  const go = () => { el.style.fontSize = '100px'; const c = getComputedStyle(el.parentElement), w = el.parentElement.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); el.style.fontSize = Math.min(max, 100 * w / el.offsetWidth) + 'px'; };
  el.style.display = 'inline-block'; go(); document.fonts.ready.then(go);
  let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; go(); } });
}

for (const a of $$('[data-room]')) a.addEventListener('click', () => { $('#f-room').value = a.dataset.room; });
// the phone's bottom button shows only where no other button does
const dock = $('.dock'), own = new Set(), watch = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? own.add(e.target) : own.delete(e.target); dock.classList.toggle('on', !own.size); });
for (const s of $$('main > section:first-child, #chambres, #reserver, footer')) watch.observe(s);

const form = $('form');
form?.addEventListener('submit', e => {
  let first;
  for (const i of $$('input', form)) { const bad = !i.checkValidity(), m = $('#' + i.id + '-err'); i.setAttribute('aria-invalid', bad); m.hidden = !bad; if (bad) first ??= i; }
  if (first) { e.preventDefault(); first.focus(); return; }
  // demonstration only: remove this block on a client's site, and give the form its real action
  if (form.dataset.demo) { e.preventDefault(); $('[role=status]', form).textContent = form.dataset.demo; }
});
