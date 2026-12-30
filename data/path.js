// The closest spot on a path of [x, z, height, how far Wren can walk to each side]:
// how far away it is (off), its height, how wide the path is there, and which piece it is on
export function nearestOn(path, x, z) {
  let best = null;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az, ay, ar] = path[i], [bx, bz, by, br] = path[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + dx * t, pz = az + dz * t, wide = ar + (br - ar) * t, off = Math.hypot(x - px, z - pz);
    if (!best || off - wide < best.off - best.wide) best = { x: px, z: pz, off, wide, y: ay + (by - ay) * t, piece: i + t };
  }
  return best;
}
// Keeps Wren on the path
export function keepOn(path, pos) {
  const n = nearestOn(path, pos.x, pos.z), most = n.wide - 0.3;
  if (n.off > most) { pos.x = n.x + ((pos.x - n.x) * most) / n.off; pos.z = n.z + ((pos.z - n.z) * most) / n.off; }
}
