// Smooth random hills and valleys. The same place always gives the same number.

export function makeRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const table = new Uint8Array(512);
const random = makeRandom(1234);
const order = Array.from({ length: 256 }, (_, i) => i);
for (let i = 255; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
for (let i = 0; i < 512; i++) table[i] = order[i & 255];

const slope = (hash, x, y) => {
  switch (hash & 7) {
    case 0: return x + y; case 1: return x - y; case 2: return -x + y; case 3: return -x - y;
    case 4: return 1.41 * x; case 5: return -1.41 * x; case 6: return 1.41 * y; default: return -1.41 * y;
  }
};

// About -1 to 1. wrap makes it repeat, for textures.
export function noise(x, y, wrap = 256) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const m = (n) => ((n % wrap) + wrap) % wrap & 255;
  const xa = m(x0), xb = m(x0 + 1), ya = m(y0), yb = m(y0 + 1);
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = slope(table[table[xa] + ya], fx, fy), b = slope(table[table[xb] + ya], fx - 1, fy);
  const c = slope(table[table[xa] + yb], fx, fy - 1), d = slope(table[table[xb] + yb], fx - 1, fy - 1);
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
}

// Several layers of noise: big shapes plus smaller and smaller detail.
export function layers(x, y, count, wrap = 0) {
  let sum = 0, size = 0.5, scale = 1;
  for (let i = 0; i < count; i++) {
    sum += noise(x * scale + i * 17.3 * (wrap ? 0 : 1), y * scale, wrap ? wrap * scale : 256) * size;
    size *= 0.5; scale *= 2;
  }
  return sum;
}

export const smooth = (from, to, n) => {
  const t = Math.min(1, Math.max(0, (n - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
