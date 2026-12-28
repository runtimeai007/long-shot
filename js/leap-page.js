// leap.html: looks at the test pictures of The Leap, live. Not part of the game itself.
// 1 to 4 or the d-pad changes the picture, G or Y changes the graphics.
import { Graphics } from './graphics.js';
import { makeLeap } from './leap.js';
import { SHOTS } from '../data/leap.js';

const names = Object.keys(SHOTS), note = document.getElementById('note'), asked = new URLSearchParams(location.search);
const stage = await makeLeap(), graphics = new Graphics(document.getElementById('view'), stage, stage.camera);
let at = Math.max(0, names.indexOf(asked.get('shot'))), level = asked.get('graphics') || 'medium', busy = false, start = 0;
graphics.apply(level);

async function show(to) {
  if (busy) return;
  busy = true; at = (to + names.length) % names.length;
  try { await stage.show(names[at], graphics.renderer); graphics.show(stage.view, stage.camera); start = performance.now(); } finally { busy = false; }
}
const setLevel = (to) => { level = to; graphics.apply(to); graphics.show(stage.view, stage.camera); };
const nextLevel = () => setLevel({ low: 'medium', medium: 'high', high: 'low' }[level]);
await show(at);

addEventListener('keydown', (e) => { if (e.key >= '1' && e.key <= String(names.length)) show(+e.key - 1); if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'g') nextLevel(); });
let held = '';
function pad() {
  const p = [...navigator.getGamepads()].find(Boolean), now = p ? [15, 5, 0].some((b) => p.buttons[b]?.pressed) ? 'next' : [14, 4].some((b) => p.buttons[b]?.pressed) ? 'back' : p.buttons[3]?.pressed ? 'level' : '' : '';
  if (now && now !== held) ({ next: () => show(at + 1), back: () => show(at - 1), level: nextLevel })[now]();
  held = now;
}

let last = performance.now(), count = 0, since = last, fps = 0;
function frame(now) {
  requestAnimationFrame(frame);
  pad();
  if (busy) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  draw(dt, (now - start) / 1000);
  if (++count && now - since > 500) { fps = Math.round(count * 1000 / (now - since)); count = 0; since = now; note.innerHTML = `${at + 1}. ${SHOTS[names[at]].title}<small>${fps} FPS · ${graphics.describe()} · 1 to ${names.length} or d-pad: next picture · G or Y: graphics</small>`; }
}
function draw(dt, t) { stage.update(dt); stage.place(t); stage.before(graphics.renderer); graphics.draw(); }
window.leap = { stage, graphics, show, setLevel, draw, names };
if (!asked.has('still')) requestAnimationFrame(frame);
window.leapReady = true;
