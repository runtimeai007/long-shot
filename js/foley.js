// The sounds of handling a gun, worked out once when the game starts: metal knocking on metal,
// parts sliding, cloth rubbing. Each has three versions, so no two sound exactly the same.
const VERSIONS = 3;

// Adds to a list of samples. All times are in seconds.
class Tape {
  constructor(rate, seconds) { this.rate = rate; this.data = new Float32Array(Math.ceil(rate * seconds)); }

  // Metal struck by metal: many tones that do not fit together, and all stop quickly.
  // weight: 0 is a tiny latch, 1 is a heavy bolt
  knock(at, pitch, loud, weight = 0.5, ring = 1) {
    const { rate, data } = this, start = Math.floor(at * rate);
    for (const [ratio, share] of [[1, 1], [1.52, 0.8], [2.14, 0.65], [2.83, 0.5], [3.9, 0.4], [5.35, 0.25]]) {
      const f = pitch * ratio * (0.97 + Math.random() * 0.06), fade = (0.007 + 0.02 * weight) * ring * (0.7 + Math.random() * 0.6) / Math.sqrt(ratio), size = loud * share * (0.5 + Math.random() * 0.5) * 0.4, turn = Math.random() * 6;
      if (f > rate * 0.45) continue;
      for (let i = 0, end = Math.min(data.length - start, fade * 7 * rate); i < end; i++) data[start + i] += Math.sin(turn + (i / rate) * f * Math.PI * 2) * Math.exp(-i / rate / fade) * size * Math.min(1, i / 12);
    }
    this.rub(at, 0.004 + weight * 0.007, 2600 + pitch, loud * 0.9, 0.7, 0);
    if (weight > 0.3) this.thud(at, 210 - weight * 90, loud * weight * 0.9, 0.028 + weight * 0.02);
  }
  thud(at, pitch, loud, fade) {
    const { rate, data } = this, start = Math.floor(at * rate);
    let angle = 0;
    for (let i = 0; i < Math.min(data.length - start, fade * 6 * rate); i++) {
      const t = i / rate;
      angle += (pitch * (1 + Math.exp(-t / 0.012)) * Math.PI * 2) / rate;
      data[start + i] += Math.sin(angle) * Math.exp(-t / fade) * loud * Math.min(1, i / 25);
    }
  }
  // Something sliding: noise in one band, made uneven by grit
  rub(at, seconds, pitch, loud, narrow = 1.2, grit = 0.6, to = pitch) {
    const { rate, data } = this, start = Math.floor(at * rate), count = Math.min(data.length - start, Math.floor(seconds * rate * 1.25));
    let low = 0, band = 0, bump = 1;
    for (let i = 0; i < count; i++) {
      const part = i / (seconds * rate), f = 2 * Math.sin((Math.PI * Math.min(pitch + (to - pitch) * Math.min(1, part), rate / 7)) / rate);
      if (Math.random() < 0.012) bump = 1 - grit + Math.random() * grit * 2;
      const high = Math.random() * 2 - 1 - low - band / narrow;
      band += f * high;
      low += f * band;
      data[start + i] += band * loud * bump * Math.min(1, part * 12) * (part < 1 ? 1 - part * 0.55 : Math.max(0, 0.45 * (1 - (part - 1) * 4)));
    }
  }
}

// How each step sounds. weight, pitch and loudness are made up by ear and by the size of the part.
const STEPS = {
  boltUp: [0.16, (t) => { t.rub(0, 0.035, 1900, 0.25); t.knock(0.03, 1750, 0.5, 0.25); t.knock(0.046, 2500, 0.2, 0.1); }],
  boltBack: [0.32, (t) => { t.rub(0, 0.11, 1300, 0.5, 1.6, 0.8, 2300); t.knock(0.108, 980, 0.95, 0.7); t.knock(0.128, 1650, 0.32, 0.2); t.knock(0.17, 2700, 0.12, 0.1, 1.6); }],
  boltForward: [0.3, (t) => { t.rub(0, 0.1, 2300, 0.5, 1.6, 0.8, 1300); t.knock(0.035, 2300, 0.16, 0.1); t.knock(0.1, 1150, 0.85, 0.6); t.knock(0.115, 2050, 0.25, 0.15); }],
  boltDown: [0.22, (t) => { t.rub(0, 0.03, 1500, 0.2); t.knock(0.026, 1250, 0.85, 0.55); t.knock(0.043, 2300, 0.3, 0.12); t.thud(0.026, 125, 0.4, 0.035); }],
  magOut: [0.36, (t) => { t.knock(0, 2150, 0.5, 0.15); t.rub(0.018, 0.14, 850, 0.55, 1.1, 0.9, 1500); t.knock(0.05, 1300, 0.3, 0.3); t.knock(0.15, 720, 0.34, 0.45); }],
  pouch: [0.62, (t) => { t.rub(0, 0.24, 520, 0.42, 0.7, 1.2, 900); t.rub(0.26, 0.26, 850, 0.36, 0.7, 1.2, 420); t.knock(0.2, 900, 0.17, 0.35); t.knock(0.29, 1500, 0.1, 0.1); }],
  magIn: [0.42, (t) => { t.knock(0, 1500, 0.16, 0.15); t.rub(0.004, 0.075, 950, 0.5, 1.2, 0.7, 1700); t.knock(0.08, 760, 1.05, 0.95); t.thud(0.08, 105, 0.75, 0.045); t.knock(0.108, 2250, 0.42, 0.12); }],
  magTap: [0.26, (t) => { t.rub(0, 0.03, 700, 0.8, 0.8, 0.2, 300); t.thud(0.002, 135, 0.8, 0.034); t.knock(0.006, 1150, 0.32, 0.4); t.knock(0.03, 2500, 0.11, 0.1); }],
  chargeBack: [0.3, (t) => { t.rub(0, 0.09, 1700, 0.45, 1.8, 0.8, 2700); t.knock(0.09, 1350, 0.75, 0.45); t.knock(0.105, 2600, 0.2, 0.1); }],
  chargeFront: [0.28, (t) => { t.rub(0, 0.045, 2600, 0.35, 1.8, 0.5, 1700); t.knock(0.045, 1050, 1, 0.7); t.knock(0.06, 1900, 0.35, 0.15); t.thud(0.045, 140, 0.4, 0.03); }],
  pumpBack: [0.34, (t) => { t.rub(0, 0.115, 820, 0.75, 1.3, 0.9, 1300); t.knock(0.018, 1500, 0.3, 0.2); t.knock(0.112, 700, 1.1, 0.95); t.thud(0.112, 110, 0.6, 0.04); t.knock(0.135, 1450, 0.35, 0.2); }],
  pumpFront: [0.34, (t) => { t.rub(0, 0.1, 1250, 0.7, 1.3, 0.9, 780); t.knock(0.1, 840, 1.15, 0.9); t.thud(0.1, 125, 0.6, 0.04); t.knock(0.118, 1750, 0.45, 0.18); }],
  shellIn: [0.3, (t) => { t.rub(0, 0.085, 640, 0.5, 1, 0.8, 1150); t.knock(0.012, 480, 0.24, 0.3, 0.6); t.knock(0.088, 1550, 0.65, 0.3); t.knock(0.104, 2700, 0.25, 0.08); }],
  ventOpen: [0.22, (t) => { t.knock(0, 1250, 0.7, 0.35); t.knock(0.022, 1900, 0.35, 0.15, 1.6); }],
  ventShut: [0.24, (t) => { t.knock(0, 1500, 0.35, 0.2); t.knock(0.03, 1000, 0.85, 0.5); }],
  swap: [0.42, (t) => { t.rub(0, 0.2, 620, 0.4, 0.7, 1.2, 1000); t.knock(0.12, 1250, 0.16, 0.25); t.rub(0.18, 0.12, 900, 0.3, 0.8, 1, 500); t.knock(0.27, 860, 0.26, 0.4); }],
};

export function makeFoley(ctx) {
  const made = {};
  for (const [step, [seconds, play]] of Object.entries(STEPS)) {
    made[step] = Array.from({ length: VERSIONS }, () => {
      const tape = new Tape(ctx.sampleRate, seconds), { data } = tape;
      play(tape);
      const end = Math.floor(ctx.sampleRate * 0.02);
      for (let i = 0; i < end; i++) data[data.length - 1 - i] *= i / end;
      const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.copyToChannel(data, 0);
      return buffer;
    });
  }
  return made;
}
