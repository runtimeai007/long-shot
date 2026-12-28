// The start of a mission: the camera flies over the place and shows its name, while Juno says where Wren is and why.
// The flights are in data/missions.js, under intro.
import { Vector3 } from 'three';
import { VOICES } from '../data/voices.js';

const $ = (id) => document.getElementById(id);
const GAP = 0.6;                                      // seconds between two lines, like in js/radio.js
const FOV = 52;
const ease = (t) => t * t * (3 - 2 * t);

export class Intro {
  constructor(camera, world, radio) { Object.assign(this, { camera, world, radio, data: null, time: 0, card: 0 }); this.onDone = () => {}; }
  get on() { return !!this.data; }

  start(data, onDone) {
    this.data = data;
    this.onDone = onDone;
    this.time = 0;
    this.total = Math.max(5, data.say.reduce((sum, [, text]) => sum + (VOICES[text]?.seconds || 3.5) + GAP, 0.3));
    this.radio.queue.unshift(...data.say.map(([who, text]) => ({ who, text, intro: true })));
    this.showCard(data.place, data.note, this.total - 0.6);
    document.body.classList.add('flying');
  }
  // The name of a place in big letters, and what to do there
  showCard(place, note, seconds) {
    $('card-place').textContent = place;
    $('card-note').textContent = note;
    const box = $('place-card');
    box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    this.card = seconds;
  }
  hideCard() { this.card = 0; $('place-card').classList.remove('on'); }

  update(dt) {
    if (this.card > 0 && (this.card -= dt) <= 0) this.hideCard();
    if (this.on && (this.time += dt) >= this.total) this.end();
  }
  skip() {
    const { radio } = this;
    radio.queue = radio.queue.filter((line) => !line.intro);
    if (radio.now?.intro) { radio.now = null; radio.wait = 0.2; radio.sound.stopVoice(); }
    this.end();
  }
  end() {
    const { onDone } = this;
    this.stop();
    onDone();
  }
  stop() { this.data = null; this.hideCard(); document.body.classList.remove('flying'); }

  // Where the camera is now. Heights in the data are above the ground.
  place() {
    const { camera, world, data: { shots } } = this, all = shots.reduce((sum, s) => sum + (s.share || 1), 0);
    let left = Math.min(0.9999, this.time / this.total) * all, i = 0;
    while (left > (shots[i].share || 1)) left -= shots[i++].share || 1;
    const { from, to, at, then = at, share = 1 } = shots[i], raw = left / share, t = shots.length > 1 ? raw : ease(raw);
    const spot = ([x, y, z]) => new Vector3(x, world.groundAt(x, z) + y, z);
    camera.position.lerpVectors(spot(from), spot(to), t);
    camera.position.y = Math.max(camera.position.y, world.groundAt(camera.position.x, camera.position.z) + 1);
    camera.lookAt(spot(at).lerp(spot(then), ease(raw)));
    camera.updateMatrixWorld();
    return FOV;
  }
}
