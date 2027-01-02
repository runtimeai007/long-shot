// Most shots, hits, wind and robots are made by code. Reloads, the pistol (js/foley.js) and voices are sound files.
import { loadFoley } from './foley.js';

const SPEED_OF_SOUND = 343;

export class Sound {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.quiet = false;                            // true while a menu is open
    settings.onChange((key) => { if (key === 'volume') this.applyVolume(); });
  }

  // Browsers only allow sound after the player does something, so this runs at Start.
  start() {
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.ctx = new Context();
      this.master = this.ctx.createGain();
      const limiter = this.ctx.createDynamicsCompressor();
      this.out = limiter;                          // music and voices have their own volume
      this.master.connect(limiter).connect(this.ctx.destination);
      this.applyVolume();
      this.makeNoise();
      this.foley = loadFoley(this.ctx);
      this.startWind();
      this.startHum();
      this.startEngines();
    }
    this.ctx.resume().catch(() => { /* a click will try again */ });
  }
  // In menus the game goes quiet, but music and button sounds still play.
  hush(on) { this.quiet = on; this.applyVolume(); }
  sleep(on) { if (on) this.ctx?.suspend(); else this.ctx?.resume().catch(() => { /* a click will try again */ }); }
  get ready() { return this.ctx?.state === 'running'; }

  applyVolume() {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(this.settings.get('volume') ** 1.5, this.ctx.currentTime, 0.02);
    for (const gain of [this.windGain, this.humGain, ...(this.quiet ? Object.values(this.loops || {}).map((l) => l.gain) : [])]) if (this.quiet) gain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  makeNoise() {
    const length = this.ctx.sampleRate * 3;
    this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  // ---------- Building blocks ----------
  // A volume that jumps up, then fades out.
  fade(at, loud, seconds, pan = 0) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(loud, 0.0002), at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    gain.connect(panner).connect(this.master);
    return gain;
  }
  hiss(at, loud, seconds, filter, from, to = from, pan = 0) {
    const source = this.ctx.createBufferSource(), shape = this.ctx.createBiquadFilter();
    source.buffer = this.noise;
    shape.type = filter;
    shape.frequency.setValueAtTime(from, at);
    shape.frequency.exponentialRampToValueAtTime(to, at + seconds);
    source.connect(shape).connect(this.fade(at, loud, seconds, pan));
    source.start(at, Math.random());
    source.stop(at + seconds);
  }
  tone(at, loud, seconds, from, to = from, type = 'sine', pan = 0) {
    const source = this.ctx.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + Math.min(seconds, 0.25));
    source.connect(this.fade(at, loud, seconds, pan));
    source.start(at);
    source.stop(at + seconds);
  }

  // ---------- Game sounds ----------
  shot() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 1.0, 0.09, 'highpass', 1800, 900);          // sharp crack
    this.hiss(t, 0.9, 0.35, 'lowpass', 3200, 240);           // body
    this.tone(t, 1.0, 0.3, 150, 42);                         // thump in the chest
    this.hiss(t + 0.05, 0.22, 2.4, 'lowpass', 1100, 160);    // echo rolling away
    this.hiss(t + 0.55, 0.1, 1.9, 'lowpass', 700, 130);      // echo coming back from the hills
  }
  // The Spark: a recording of a real pistol, and never the same one twice
  pistol() {
    const versions = this.ready && this.foley['spark-fire'];
    if (!versions?.length) return;
    this.lastPistol = ((this.lastPistol ?? -1) + 1) % versions.length;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = versions[this.lastPistol];
    source.playbackRate.value = 0.98 + Math.random() * 0.04;
    gain.gain.value = 0.95;
    source.connect(gain).connect(this.master);
    source.start();
  }
  // The Pulse carbine: short and snappy, because it comes many times a second. It gets rougher when hot.
  pulse(heat = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, off = 0.96 + Math.random() * 0.08 + heat * 0.12;
    this.hiss(t, 0.5, 0.035, 'highpass', 2600, 1700);
    this.tone(t, 0.3, 0.075, 1250 * off, 190, 'sawtooth');
    this.tone(t, 0.8, 0.1, 210 * off, 62);
    this.hiss(t, 0.42 + heat * 0.2, 0.09, 'bandpass', 1300, 420);
    this.hiss(t + 0.02, 0.07, 0.5, 'lowpass', 1400, 220);
  }
  // The Scatter blaster: a very big door being kicked in
  boom() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 1, 0.06, 'highpass', 1200, 600);
    this.hiss(t, 1.2, 0.3, 'lowpass', 2300, 150);
    this.tone(t, 1.3, 0.38, 118, 33);
    this.tone(t, 0.4, 0.16, 300, 60, 'sawtooth');
    for (let i = 0; i < 5; i++) this.hiss(t + 0.03 + Math.random() * 0.22, 0.12, 0.05, 'bandpass', 2200 + Math.random() * 2600);   // crackle
    this.hiss(t + 0.06, 0.26, 1.7, 'lowpass', 800, 120);
    this.hiss(t + 0.5, 0.08, 1.4, 'lowpass', 520, 110);
  }
  // Steam from the hot carbine
  steam() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 0.4, 1.3, 'highpass', 5200, 1900);
    this.hiss(t, 0.16, 0.7, 'bandpass', 2400, 900);
  }
  // Too hot soon: a ticking that the player can hear without looking
  tick() { if (this.ready) { const t = this.ctx.currentTime; this.tone(t, 0.09, 0.05, 2400, 2300, 'square'); } }

  // One sound for each thing the hands do, named like the steps in data/weapons.js.
  handle(step, gun = 'surveyor') {
    // The Longbow is a bigger Surveyor: the same recordings, played slower and so deeper
    const heavy = gun === 'longbow', versions = this.ready && this.foley[`${heavy ? 'surveyor' : gun}-${step}`];
    if (!versions?.length) return;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = versions[Math.floor(Math.random() * versions.length)];
    source.playbackRate.value = (heavy ? 0.8 : 0.98) + Math.random() * 0.04;
    gain.gain.value = heavy ? 0.95 : 0.8;
    source.connect(gain).connect(this.master);
    source.start();
  }
  casing(round) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (round === 'scatter') {                       // a card shell only makes a hollow tap
      for (const [wait, loud] of [[0, 0.12], [0.12, 0.07], [0.2, 0.04]]) { this.tone(t + wait, loud, 0.05, 620, 380, 'triangle', 0.35); this.hiss(t + wait, loud * 0.6, 0.03, 'bandpass', 1500, 1500, 0.35); }
      return;
    }
    const low = round === 'lance' ? 0.6 : 1;
    for (const [wait, pitch, loud] of [[0, 4300 * low, 0.09], [0.11, 4900 * low, 0.05], [0.18, 4600 * low, 0.03]]) {
      this.tone(t + wait, loud, 0.16, pitch, pitch, 'sine', 0.35);
      this.tone(t + wait, loud * 0.5, 0.1, pitch * 1.62, pitch * 1.62, 'sine', 0.35);
    }
  }
  click(at, pitch, loud) {
    this.hiss(at, loud, 0.05, 'bandpass', pitch);
    this.tone(at, loud * 0.35, 0.06, pitch * 0.8, pitch * 0.5, 'triangle');
  }
  dial() { if (this.ready) this.click(this.ctx.currentTime, 3200, 0.12); }

  // Steel plate. Bigger plates ring lower. The sound takes time to travel back to Wren.
  ring(distance, radius, pan) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + distance / SPEED_OF_SOUND;
    const loud = 0.5 / (1 + distance / 260);
    const pitch = 620 / Math.sqrt(radius / 0.25);
    this.hiss(t, loud, 0.04, 'highpass', 2500, 2500, pan);
    // Metal plates do not ring in neat musical steps, which is what makes them sound like metal.
    for (const [ratio, share, seconds] of [[1, 1, 1.9], [1.73, 0.6, 1.5], [2.76, 0.5, 1.1], [4.07, 0.3, 0.7], [5.42, 0.2, 0.45]]) {
      this.tone(t, loud * share, seconds, pitch * ratio, pitch * ratio, 'sine', pan);
    }
  }
  dirt(distance, pan) {
    if (!this.ready) return;
    this.hiss(this.ctx.currentTime + distance / SPEED_OF_SOUND, 0.3 / (1 + distance / 120), 0.22, 'lowpass', 900, 200, pan);
  }
  // ---------- Robots, bolts and Wren's shield ----------
  // later() is the moment a far sound reaches Wren
  later(distance) { return this.ctx.currentTime + distance / SPEED_OF_SOUND; }
  chirp(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.12 / (1 + distance / 90);
    this.tone(t, loud, 0.07, 1500, 2100, 'triangle', pan);
    this.tone(t + 0.1, loud, 0.09, 1900, 1300, 'triangle', pan);
  }
  charge(distance, pan) {
    if (!this.ready) return;
    this.tone(this.later(distance), 0.16 / (1 + distance / 110), 1.0, 320, 1250, 'sawtooth', pan);
  }
  bolt(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.5 / (1 + distance / 80);
    this.tone(t, loud, 0.22, 1300, 170, 'sawtooth', pan);
    this.hiss(t, loud * 0.5, 0.12, 'bandpass', 2400, 700, pan);
  }
  splash(distance, pan) {
    if (!this.ready) return;
    const loud = 0.4 / (1 + distance / 25);
    this.hiss(this.later(distance), loud, 0.2, 'bandpass', 2600, 400, pan);
  }
  whoosh(pan) { if (this.ready) this.hiss(this.ctx.currentTime, 0.3, 0.3, 'bandpass', 1500, 380, pan); }
  clank(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.4 / (1 + distance / 200);
    this.hiss(t, loud, 0.06, 'highpass', 2200, 2200, pan);
    for (const [pitch, share] of [[410, 1], [667, 0.7], [1130, 0.4]]) this.tone(t, loud * share, 0.25, pitch, pitch * 0.96, 'triangle', pan);
  }
  burst(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 1 / (1 + distance / 220);
    this.hiss(t, loud, 0.7, 'lowpass', 2600, 120, pan);
    this.tone(t, loud * 0.8, 0.45, 120, 34, 'sine', pan);
    for (let i = 0; i < 4; i++) this.tone(t + 0.05 + i * 0.07, loud * 0.14, 0.12, 900 + Math.random() * 1800, 300, 'square', pan);
  }
  crash(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.6 / (1 + distance / 120);
    this.hiss(t, loud, 0.3, 'lowpass', 1300, 150, pan);
    this.tone(t, loud * 0.5, 0.3, 210, 90, 'triangle', pan);
  }
  shieldHit(shielded, pan) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (shielded) { this.tone(t, 0.4, 0.3, 880, 300, 'triangle', pan); this.hiss(t, 0.3, 0.18, 'bandpass', 3000, 900, pan); }
    else { this.tone(t, 0.7, 0.25, 130, 50, 'sine', pan); this.hiss(t, 0.45, 0.2, 'lowpass', 1500, 200, pan); }
  }
  shieldBroken() { if (this.ready) for (let i = 0; i < 3; i++) this.tone(this.ctx.currentTime + i * 0.13, 0.25, 0.12, 760 - i * 160, 500 - i * 120, 'square'); }
  shieldCharging() { if (this.ready) this.tone(this.ctx.currentTime, 0.14, 1.1, 260, 780, 'triangle'); }

  // ---------- Walkers ----------
  // muffled: the Surveyor with a sock on its nose
  muffled() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 0.5, 0.05, 'bandpass', 1700, 700);
    this.hiss(t, 0.7, 0.16, 'lowpass', 1100, 180);
    this.tone(t, 0.7, 0.16, 130, 48);
    this.hiss(t + 0.04, 0.05, 0.7, 'lowpass', 600, 160);
  }
  // The Longbow: thunder that comes back from every mountain
  thunder() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 1.2, 0.1, 'highpass', 1500, 700);
    this.hiss(t, 1.3, 0.5, 'lowpass', 2600, 130);
    this.tone(t, 1.4, 0.55, 110, 27);
    this.tone(t, 0.3, 0.12, 420, 80, 'sawtooth');
    this.hiss(t + 0.06, 0.34, 3.2, 'lowpass', 900, 110);
    for (const [wait, loud, pan] of [[0.6, 0.16, -0.6], [1.05, 0.12, 0.7], [1.7, 0.08, -0.2], [2.5, 0.05, 0.4]]) this.hiss(t + wait, loud, 1.8, 'lowpass', 620, 110, pan);
  }
  // A heavy foot, and the small motor that lifts it
  stomp(distance, pan) {
    if (!this.ready || distance > 60) return;
    const t = this.later(distance), loud = 0.34 / (1 + (distance / 14) ** 1.5);
    this.tone(t, loud, 0.13, 96, 44, 'sine', pan);
    this.hiss(t, loud * 0.6, 0.07, 'bandpass', 900, 500, pan);
    this.tone(t + 0.12, loud * 0.16, 0.22, 230, 330, 'sawtooth', pan);
  }
  // Huh? What was that?
  wonder(distance, pan) {
    if (!this.ready) return;
    const t = this.later(Math.min(distance, 60)), loud = 0.22 / (1 + distance / 120);
    this.tone(t, loud, 0.12, 420, 440, 'triangle', pan);
    this.tone(t + 0.16, loud, 0.3, 520, 830, 'triangle', pan);
  }
  // It has found her.
  found() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (const [pitch, share] of [[311, 1], [466, 0.8], [659, 0.6]]) this.tone(t, 0.2 * share, 0.9, pitch, pitch * 1.06, 'sawtooth');
    this.tone(t, 0.5, 0.35, 90, 50);
  }
  shrug(distance, pan) {
    if (!this.ready) return;
    const t = this.later(Math.min(distance, 60)), loud = 0.16 / (1 + distance / 120);
    this.tone(t, loud, 0.2, 620, 440, 'triangle', pan);
    this.tone(t + 0.22, loud, 0.3, 430, 290, 'triangle', pan);
  }
  // A small click for a mark
  marked() { if (this.ready) { const t = this.ctx.currentTime; this.tone(t, 0.16, 0.06, 1050, 1050, 'triangle'); this.tone(t + 0.07, 0.16, 0.1, 1570, 1570, 'triangle'); } }

  // ---------- Radio and mission ----------
  // Recorded lines. Each file is loaded once and kept.
  loadVoice(file) {
    this.voices ||= new Map();
    if (!this.voices.has(file)) {
      this.voices.set(file, fetch('assets/voices/' + file).then((r) => { if (!r.ok) throw new Error(file); return r.arrayBuffer(); })
        .then((data) => this.ctx.decodeAudioData(data)).catch(() => null));   // the subtitle still shows
    }
    return this.voices.get(file);
  }
  async voice(file, loud) {
    this.stopVoice();
    if (!this.ctx) return;
    const turn = this.turn, buffer = await this.loadVoice(file);
    if (!buffer || turn !== this.turn) return;       // another line took over while this one loaded
    const gain = this.ctx.createGain();
    gain.gain.value = loud * 1.1;
    this.talking = this.ctx.createBufferSource();
    this.talking.buffer = buffer;
    this.talking.connect(gain).connect(this.out);
    this.talking.start();
  }
  stopVoice() {
    this.turn = (this.turn || 0) + 1;
    try { this.talking?.stop(); } catch { /* already finished */ }
    this.talking = null;
  }
  radio(open) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, open ? 0.08 : 0.05, open ? 0.16 : 0.1, 'bandpass', 1800, 2400);
    this.tone(t, 0.05, 0.05, open ? 1250 : 900, open ? 1250 : 900, 'square');
  }
  // A roller or a bridge lock blowing up: deep, with rocks rolling off afterward
  blast(distance, pan, big) {
    if (!this.ready) return;
    const t = this.later(distance), loud = (big ? 1.5 : 1.15) / (1 + distance / 260), long = big ? 1.9 : 1;
    this.hiss(t, loud * 0.7, 0.05, 'highpass', 1500, 700, pan);
    this.hiss(t, loud * 1.2, 0.8 * long, 'lowpass', 1500, 70, pan);
    this.tone(t, loud * 1.1, 0.6 * long, 95, 26, 'sine', pan);
    this.hiss(t + 0.12, loud * 0.3, 2.2 * long, 'lowpass', 600, 90, pan);
    for (let i = 0; i < 6; i++) this.hiss(t + 0.25 + Math.random() * 0.8 * long, loud * 0.1, 0.06, 'bandpass', 700 + Math.random() * 900, 400, pan);
  }
  // The rollers' fuse. near: 0 far away, 1 almost there
  beep(distance, pan, near) {
    if (!this.ready) return;
    this.tone(this.later(distance), (0.1 + near * 0.12) / (1 + distance / 90), 0.07, 880 + near * 500, 860 + near * 500, 'square', pan);
  }
  // The haulers say hi: three friendly horns, one after another
  honk() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (const [wait, pitch, long] of [[0, 196, 0.35], [0.45, 247, 0.3], [0.85, 147, 0.75]]) {
      for (const [ratio, share] of [[1, 0.2], [1.5, 0.12], [2.01, 0.06]]) this.tone(t + wait, share, long, pitch * ratio, pitch * ratio * 0.985, 'sawtooth');
    }
  }
  // Heavy metal: a lock coming off, or the bridge landing
  clunk(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.9 / (1 + distance / 240);
    this.hiss(t, loud * 0.6, 0.05, 'bandpass', 1900, 900, pan);
    for (const [pitch, share, long] of [[118, 1, 0.5], [203, 0.6, 0.7], [331, 0.4, 0.5], [547, 0.2, 0.35]]) this.tone(t, loud * share, long, pitch, pitch * 0.97, 'triangle', pan);
  }
  // An antenna gives way: steel that bends and tears for a few seconds, and later the whole of it hits the snow
  topple(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance);
    this.hiss(t, 0.5, 0.3, 'bandpass', 2400, 700, pan);
    for (let i = 0; i < 7; i++) { const pitch = 62 + Math.random() * 60; this.tone(t + 0.2 + i * 0.6, 0.12 + i * 0.012, 0.9, pitch, pitch * 1.45, 'sawtooth', pan); this.hiss(t + 0.3 + i * 0.55, 0.14, 0.5, 'bandpass', 380 + i * 60, 900, pan); }
  }
  bigCrash(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance);
    this.tone(t, 1.1, 1.5, 62, 24, 'sine', pan); this.tone(t, 0.6, 0.6, 118, 42, 'triangle', pan);
    this.hiss(t, 1, 2.8, 'lowpass', 900, 90, pan); this.hiss(t + 0.05, 0.4, 0.5, 'bandpass', 1800, 500, pan);
    for (const [wait, pitch] of [[0.12, 210], [0.34, 164], [0.62, 247], [1.05, 131]]) this.tone(t + wait, 0.22, 0.6, pitch, pitch * 0.95, 'triangle', pan);
    this.hiss(t + 0.9, 0.3, 3.4, 'lowpass', 420, 80, -pan);      // it comes back from the mountains
  }
  // Steps in the snow: eight recordings, one foot after the other
  loadSteps() {
    if (this.steps || !this.ctx) return;
    this.steps = ['left', 'right'].map((side) => Array.from({ length: 4 }, (_, i) => {
      const step = { buffer: null };
      fetch(`assets/mission6/snow-step-${side}-${i + 1}.ogg`).then((r) => { if (!r.ok) throw new Error(side); return r.arrayBuffer(); }).then((data) => this.ctx.decodeAudioData(data)).then((buffer) => { step.buffer = buffer; }).catch(() => { /* one step less */ });
      return step;
    }));
  }
  snowStep(loud) {
    this.loadSteps();
    this.foot = 1 - (this.foot || 0);
    const buffer = this.steps?.[this.foot][Math.floor(Math.random() * 4)].buffer;
    if (!buffer || !this.ready) return;
    const from = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    from.buffer = buffer; from.playbackRate.value = 0.95 + Math.random() * 0.1; gain.gain.value = loud;
    from.connect(gain).connect(this.out); from.start();
  }
  // The old bridge groaning while it comes down
  creak() {
    if (!this.ready) return;
    const t = this.ctx.currentTime, pitch = 70 + Math.random() * 45;
    this.tone(t, 0.05, 0.6, pitch, pitch * 1.25, 'sawtooth', -0.3);
    this.hiss(t, 0.05, 0.5, 'bandpass', 420, 640, -0.3);
  }
  // ---------- The factory ----------
  // The Arc launcher: a crack, then the buzz of a very angry bee
  arc() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 0.9, 0.05, 'highpass', 2600, 1400);
    this.tone(t, 0.55, 0.3, 1700, 90, 'sawtooth');
    this.tone(t, 0.9, 0.28, 140, 40);
    for (let i = 0; i < 6; i++) this.tone(t + 0.04 + i * 0.045, 0.16, 0.04, 240 + Math.random() * 900, 120, 'square');
    this.hiss(t + 0.05, 0.12, 0.9, 'bandpass', 1500, 260);
  }
  crackle(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.8 / (1 + distance / 60);
    this.hiss(t, loud, 0.12, 'highpass', 3000, 900, pan);
    this.tone(t, loud * 0.8, 0.3, 190, 50, 'sawtooth', pan);
    for (let i = 0; i < 12; i++) this.hiss(t + Math.random() * 0.75, loud * 0.4, 0.025 + Math.random() * 0.03, 'bandpass', 1600 + Math.random() * 3800, 900, pan);
    this.tone(t + 0.05, loud * 0.14, 0.7, 100, 104, 'square', pan);
  }
  // The rail cannon: a hard crack, a deep punch, and steel that rings on. Then the valley answers.
  rail() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 1.1, 0.04, 'highpass', 3200, 1500);
    this.tone(t, 0.8, 0.22, 2600, 120, 'sawtooth');
    this.tone(t, 1.3, 0.45, 130, 30);
    this.hiss(t, 0.9, 0.3, 'lowpass', 2000, 130);
    this.tone(t + 0.02, 0.09, 1.1, 880, 860, 'sine'); this.tone(t + 0.02, 0.05, 0.8, 1330, 1300, 'sine');
    for (const [wait, loud] of [[0.42, 0.16], [0.9, 0.1], [1.5, 0.05]]) this.hiss(t + wait, loud, 1.3, 'lowpass', 620, 110);
  }
  // full: how far it is charged, 0 to 1
  railHum(full) { this.setLoop('rail', full ? 0.05 + full * 0.11 : 0, 70 + full * 210, 260 + full * 1500); }
  railFull() { if (this.ready) { const t = this.ctx.currentTime; this.tone(t, 0.16, 0.16, 1180, 1180, 'sine'); this.tone(t + 0.07, 0.16, 0.24, 1770, 1770, 'sine'); } }
  charged() { if (this.ready) this.tone(this.ctx.currentTime, 0.12, 0.22, 420, 1150, 'triangle'); }
  glass(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.6 / (1 + distance / 120);
    this.hiss(t, loud, 0.07, 'highpass', 4200, 3000, pan);
    for (let i = 0; i < 7; i++) this.tone(t + 0.02 + Math.random() * 0.3, loud * 0.12, 0.09, 2600 + Math.random() * 3400, 2400, 'triangle', pan);
  }
  // Everything that hums winds down
  powerDown() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.hiss(t, 0.7, 0.1, 'highpass', 1800, 900);
    for (const [pitch, loud] of [[196, 0.3], [131, 0.4], [98.5, 0.3]]) { this.tone(t, loud, 0.3, pitch, pitch * 0.8, 'sawtooth'); this.tone(t + 0.22, loud * 0.7, 1.5, pitch * 0.8, pitch * 0.18, 'sawtooth'); }
  }
  press(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.8 / (1 + (distance / 13) ** 1.4);
    this.tone(t, loud, 0.35, 78, 30, 'sine', pan);
    this.hiss(t, loud * 0.5, 0.09, 'bandpass', 800, 300, pan);
    for (const pitch of [173, 291, 467]) this.tone(t, loud * 0.16, 0.4, pitch, pitch * 0.97, 'triangle', pan);
    this.hiss(t + 0.25, loud * 0.16, 0.5, 'highpass', 4600, 2600, pan);
  }
  weld(distance, pan) { if (this.ready) for (let i = 0; i < 3; i++) this.hiss(this.later(distance) + i * 0.05, 0.07 / (1 + distance / 12), 0.04, 'bandpass', 3000 + Math.random() * 2500, 2200, pan); }
  slide(distance, pan) {
    if (!this.ready) return;
    const t = this.later(distance), loud = 0.5 / (1 + distance / 50);
    this.tone(t, loud * 0.5, 1, 62, 96, 'sawtooth', pan);
    this.hiss(t, loud * 0.5, 1.1, 'bandpass', 500, 900, pan);
    this.clunk(distance, pan);
  }
  goggles(on) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.click(t, on ? 2400 : 1700, 0.14);
    if (on) { this.tone(t + 0.03, 0.07, 0.6, 900, 5200, 'sine'); this.tone(t + 0.03, 0.04, 0.5, 455, 2600, 'triangle'); } else this.tone(t + 0.02, 0.06, 0.25, 3200, 500, 'sine');
  }

  chime() {
    if (!this.ready) return;
    [523, 659, 784].forEach((pitch, i) => this.tone(this.ctx.currentTime + 0.1 + i * 0.09, 0.14, 0.5, pitch, pitch, 'triangle'));
  }
  alarm() { if (this.ready) for (let i = 0; i < 5; i++) this.tone(this.ctx.currentTime + i * 0.55, 0.16, 0.5, i % 2 ? 480 : 640, i % 2 ? 480 : 640, 'sawtooth'); }
  beam() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.tone(t, 1, 3, 48, 30);
    this.hiss(t, 0.7, 3.4, 'lowpass', 3000, 160);
    [196, 294, 392, 587, 784].forEach((pitch, i) => this.tone(t + 0.15 + i * 0.12, 0.2, 4, pitch, pitch, 'triangle'));
  }
  // The buzz of the nearest drone, from 0 (none) to 1 (very close)
  setHum(level) { if (this.ready) this.humGain.gain.setTargetAtTime(level * 0.12, this.ctx.currentTime, 0.2); }
  startHum() {
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0;
    const soft = this.ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 700;
    for (const pitch of [92, 97.5, 185]) {
      const source = this.ctx.createOscillator();
      source.type = 'sawtooth';
      source.frequency.value = pitch;
      source.connect(soft);
      source.start();
    }
    soft.connect(this.humGain).connect(this.master);
  }

  // ---------- The buggy, the bikes and the storm ----------
  // Sounds that go on all the time. Each one is silent until it is needed.
  startEngines() {
    const loop = (pitches, kind, cut, pan = false) => {
      const gain = this.ctx.createGain(), soft = this.ctx.createBiquadFilter(), side = this.ctx.createStereoPanner();
      gain.gain.value = 0; soft.type = 'lowpass'; soft.frequency.value = cut; soft.Q.value = 1.2;
      const tones = pitches.map(([ratio, loud]) => { const source = this.ctx.createOscillator(), part = this.ctx.createGain(); source.type = kind; source.frequency.value = 50 * ratio; part.gain.value = loud; source.connect(part).connect(soft); source.start(); return { source, ratio }; });
      soft.connect(gain).connect(side).connect(this.master);
      return { gain, soft, side, tones };
    };
    const rush = (filter, pitch, q) => {
      const source = this.ctx.createBufferSource(), soft = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
      source.buffer = this.noise; source.loop = true; soft.type = filter; soft.frequency.value = pitch; soft.Q.value = q; gain.gain.value = 0;
      source.connect(soft).connect(gain).connect(this.master); source.start();
      return { gain, soft, tones: [] };
    };
    this.loops = { rail: loop([[1, 0.5], [1.5, 0.25], [2.02, 0.3]], 'sawtooth', 400), machines: rush('lowpass', 210, 1.4), deep: rush('lowpass', 150, 2.2), hum: loop([[1, 0.7], [1.5, 0.25], [2.01, 0.12]], 'sine', 400), platform: loop([[1, 0.6], [2.01, 0.4], [3.02, 0.25]], 'sawtooth', 300), engine: loop([[1, 0.6], [0.503, 0.7], [1.51, 0.25], [2.02, 0.16]], 'sawtooth', 500), bikes: loop([[1, 0.5], [2.01, 0.5], [3.03, 0.3]], 'sawtooth', 900), road: rush('lowpass', 420, 0.5), skid: rush('bandpass', 950, 2.2), jet: rush('bandpass', 1500, 0.7), roar: rush('lowpass', 190, 0.8), sand: rush('highpass', 3800, 0.4) };
  }
  // loud: 0 to 1, pitch: of the lowest tone, cut: how bright it is
  setLoop(name, loud, pitch, cut, pan = 0) {
    if (!this.ready || !this.loops) return;
    const { gain, soft, tones, side } = this.loops[name], t = this.ctx.currentTime;
    if (loud === 0 && gain.gain.value < 0.0005) { gain.gain.value = 0; return; }
    gain.gain.setTargetAtTime(loud, t, 0.06);
    if (pitch) for (const { source, ratio } of tones) source.frequency.setTargetAtTime(pitch * ratio, t, 0.05);
    if (cut) soft.frequency.setTargetAtTime(cut, t, 0.08);
    if (side) side.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, pan)), t, 0.08);
  }
  // car: the buggy, or nothing when nobody drives it
  setEngine(car) {
    if (!car) { for (const name of ['engine', 'road', 'skid', 'jet']) this.setLoop(name, 0); return; }
    // Four gears: the tone climbs, drops and climbs again
    const speed = car.speed, gear = Math.min(3, Math.floor(speed / 8.5)), rev = (speed - gear * 8.5) / 8.5, flying = car.air > 0.15, flare = car.flare || 0;
    this.setLoop('engine', 0.17 + flare * 0.05, 44 + rev * 26 + gear * 9 + (flying ? 22 : 0) + flare * 14, 420 + speed * 16 + flare * 500);
    this.setLoop('road', flying ? 0 : Math.min(0.22, speed * 0.008), 0, 260 + speed * 9);
    this.setLoop('skid', flying ? 0 : Math.min(0.3, Math.max(0, car.sliding - 2.2) * 0.07));
    this.setLoop('jet', flare * 0.3, 0, 1100 + flare * 900);
  }
  // near: 0 far away to 1 beside Wren. speed: meters per second
  setBikes(near, speed, pan) { this.setLoop('bikes', near * 0.15, 78 + speed * 3.1, 700 + near * 1300, pan); }
  setStorm(level) { this.setLoop('roar', level * 0.5, 0, 130 + level * 130); this.setLoop('sand', level ** 1.5 * 0.075); }
  // Metal against a rock or a robot. hard: 0 to 1
  crunch(hard, pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, loud = 0.35 + hard * 0.8;
    this.hiss(t, loud, 0.28, 'lowpass', 1900, 160, pan);
    this.tone(t, loud, 0.3, 105, 38, 'sine', pan);
    for (const [pitch, share] of [[233, 0.5], [377, 0.4], [612, 0.3], [981, 0.18]]) this.tone(t, loud * share * 0.6, 0.32, pitch, pitch * 0.9, 'triangle', pan);
    for (let i = 0; i < 4; i++) this.hiss(t + 0.05 + Math.random() * 0.25, loud * 0.16, 0.05, 'bandpass', 2400 + Math.random() * 2500, 1800, pan);
  }
  // The buggy lands on its wheels
  thud(hard) { if (this.ready) { const t = this.ctx.currentTime; this.tone(t, 0.3 + hard * 0.7, 0.26, 92, 36); this.hiss(t, 0.2 + hard * 0.4, 0.22, 'lowpass', 900, 160); this.tone(t + 0.05, 0.08, 0.2, 340, 210, 'triangle'); } }
  // A bike is about to charge
  rev(distance, pan) {
    if (!this.ready) return;
    const t = this.later(Math.min(distance, 60)), loud = 0.3 / (1 + distance / 45);
    for (const wait of [0, 0.3]) { this.tone(t + wait, loud, 0.27, 120, 290, 'sawtooth', pan); this.tone(t + wait, loud * 0.5, 0.27, 243, 590, 'square', pan); }
  }
  // Pip and the others: happy little beeps
  friendly() { if (this.ready) [[660, 0], [880, 0.1], [740, 0.2], [1175, 0.32]].forEach(([pitch, wait]) => this.tone(this.ctx.currentTime + wait, 0.13, 0.11, pitch, pitch * 1.06, 'triangle')); }
  dryClick() { if (this.ready) this.click(this.ctx.currentTime, 2100, 0.3); }
  ammoBox() { if (this.ready) { const t = this.ctx.currentTime; this.click(t, 700, 0.5); for (let i = 0; i < 5; i++) this.click(t + 0.12 + i * 0.07, 1900 + Math.random() * 900, 0.2); } }

  heartbeat() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.tone(t, 0.5, 0.16, 62, 40);
    this.tone(t + 0.17, 0.32, 0.16, 54, 36);
  }

  startWind() {
    const source = this.ctx.createBufferSource(), shape = this.ctx.createBiquadFilter();
    source.buffer = this.noise;
    source.loop = true;
    shape.type = 'bandpass';
    shape.frequency.value = 320;
    shape.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    this.windShape = shape;
    source.connect(shape).connect(this.windGain).connect(this.master);
    source.start();
  }
  // ---------- The Leap ----------
  footstep() { if (this.ready) { const t = this.ctx.currentTime; this.hiss(t, 0.16, 0.07, 'lowpass', 1500, 500); this.tone(t, 0.14, 0.08, 170, 110); } }
  skid() { if (this.ready) { const t = this.ctx.currentTime; this.hiss(t, 0.4, 0.5, 'bandpass', 1900, 700); this.hiss(t + 0.55, 0.12, 0.3, 'highpass', 3000, 2200); } }
  jump() { if (this.ready) { const t = this.ctx.currentTime; this.tone(t, 0.35, 0.18, 130, 60); this.hiss(t, 0.3, 0.12, 'lowpass', 1300, 300); this.hiss(t + 0.05, 0.22, 0.8, 'bandpass', 500, 1500); } }
  // Fire that shoots out of the roof
  jet(distance, pan) { if (this.ready) { const t = this.ctx.currentTime, loud = 0.5 / (1 + (distance / 9) ** 2); this.hiss(t, loud, 1.1, 'bandpass', 900, 420, pan); this.hiss(t, loud * 0.8, 0.9, 'lowpass', 260, 130, pan); } }
  // She goes into the sea: a hard slap, deep water, and then only bubbles
  plunge(soft = false) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, k = soft ? 0.4 : 1;
    this.windGain.gain.cancelScheduledValues(t); this.windGain.gain.setTargetAtTime(0, t, 0.04);
    this.hiss(t, 1.0 * k, 0.5, 'highpass', 900, 500); this.hiss(t, 1.2 * k, 1.5, 'lowpass', 1600, 130); this.tone(t, 1.0 * k, 1.1, 78, 30);
    this.hiss(t + 0.25, 0.6 * k, 2.6, 'lowpass', 300, 90);
    for (let i = 0; i < 14; i++) { const at = t + 0.5 + i * 0.13 + Math.random() * 0.1, pitch = 260 + Math.random() * 420; this.tone(at, 0.07 * k * (1 - i / 18), 0.09, pitch, pitch * 1.7); }
  }

  // Under water: only a deep rumble, far away
  under(on) { this.setLoop('deep', on ? 0.12 : 0); this.setLoop('hum', on ? 0.08 : 0, 46); }
  bubbles(count) { if (this.ready) { const t = this.ctx.currentTime; for (let i = 0; i < count; i++) { const pitch = 190 + Math.random() * 380; this.tone(t + i * 0.07 + Math.random() * 0.09, 0.05, 0.08, pitch, pitch * 1.8); } } }
  stroke() { if (this.ready) { const t = this.ctx.currentTime; this.hiss(t, 0.4, 0.6, 'lowpass', 190, 620); this.hiss(t + 0.3, 0.2, 0.5, 'lowpass', 600, 160); } }
  // Through the surface, and the first breath of air
  breach() { if (this.ready) { const t = this.ctx.currentTime; this.hiss(t, 0.9, 0.7, 'highpass', 1500, 700); this.hiss(t, 1.0, 0.9, 'lowpass', 1500, 260); this.hiss(t + 0.35, 0.16, 1.1, 'highpass', 2600, 3400); for (let i = 0; i < 9; i++) { const pitch = 900 + Math.random() * 1300; this.tone(t + 0.5 + i * 0.13 + Math.random() * 0.1, 0.035, 0.05, pitch, pitch * 1.4); } } }
  gasp(k = 1) { if (this.ready) { const t = this.ctx.currentTime; this.breathe(t, 1.1 * k, 0.55, 1100, 2100); this.breathe(t + 0.8, 0.6 * k, 0.8, 1500, 700); } }
  // Air through her mouth: it swells and ends, instead of starting hard
  breathe(at, loud, seconds, from, to) {
    const source = this.ctx.createBufferSource(), shape = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    source.buffer = this.noise; shape.type = 'bandpass'; shape.Q.value = 1.3; shape.frequency.setValueAtTime(from, at); shape.frequency.linearRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(loud, at + seconds * 0.6); gain.gain.linearRampToValueAtTime(0, at + seconds);
    source.connect(shape).connect(gain).connect(this.master); source.start(at, Math.random()); source.stop(at + seconds);
  }
  lap() { if (this.ready) { const t = this.ctx.currentTime; this.breathe(t, 0.55, 1.4, 420, 300); } }

  setWind(speed, slow = 0.5) {
    if (!this.ready) return;
    this.windGain.gain.setTargetAtTime(0.015 + speed * 0.014, this.ctx.currentTime, slow);
    this.windShape.frequency.setTargetAtTime(220 + speed * 55, this.ctx.currentTime, slow);
  }
}
