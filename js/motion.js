// Smooth movement for hands and guns: a list of poses with times, and a spring that gives weight.
import { MathUtils, Quaternion, Vector3 } from 'three';

export const ease = (t, from, to) => MathUtils.smoothstep(t, from, to);

// One pose. at: where, in meters. turn: a quaternion, or three angles. grip: 0 is an open hand, 1 is closed.
// hold: how the fingers close, from data/grips.js
export function pose(at, turn = [0, 0, 0], grip = 1, hold = 'hold') {
  const q = turn.isQuaternion ? turn : new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turn[2])
    .premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn[1])).premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), turn[0]));
  return { at: at.toArray ? at.toArray() : at, turn: q, grip, hold };
}
// The same pose, moved and turned a little
export function shift(from, [x, y, z], turn = [0, 0, 0], grip = from.grip) {
  return { at: [from.at[0] + x, from.at[1] + y, from.at[2] + z], turn: pose([0, 0, 0], turn).turn.multiply(from.turn), grip, hold: from.hold };
}

// A path through poses: [[time, pose], ...]. It goes through each pose without stopping, and
// rests only where two poses in a row are the same. It never swings past a pose.
export class Path {
  constructor(keys) {
    this.keys = keys;
    const count = keys.length, slope = keys.map(() => [0, 0, 0]);
    for (let i = 1; i < count - 1; i++) {
      const before = keys[i][0] - keys[i - 1][0], after = keys[i + 1][0] - keys[i][0];
      for (let axis = 0; axis < 3; axis++) {
        const a = (keys[i][1].at[axis] - keys[i - 1][1].at[axis]) / before, b = (keys[i + 1][1].at[axis] - keys[i][1].at[axis]) / after;
        if (a * b > 0) slope[i][axis] = (3 * (before + after)) / ((2 * after + before) / a + (after + 2 * before) / b);
      }
    }
    this.slope = slope;
  }

  // Puts an object at the right place for this time. Returns how closed the hand is.
  place(t, thing) {
    const { keys, slope } = this;
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [from, a] = keys[i], [to, b] = keys[i + 1], long = to - from, u = MathUtils.clamp((t - from) / long, 0, 1), v = 1 - u;
    const spot = [0, 1, 2].map((axis) => (1 + 2 * u) * v * v * a.at[axis] + u * v * v * long * slope[i][axis] + u * u * (3 - 2 * u) * b.at[axis] - u * u * v * long * slope[i + 1][axis]);
    thing.position.fromArray(spot);
    const smooth = u * u * (3 - 2 * u);
    thing.quaternion.slerpQuaternions(a.turn, b.turn, smooth);
    thing.hold?.(a.hold, b.hold, smooth);
    return a.grip + (b.grip - a.grip) * smooth;
  }
}

// Pushes add up, and the spring brings everything back to rest. This is what makes a gun feel heavy.
export class Spring {
  constructor(stiff = 260, damp = 21) {
    Object.assign(this, { stiff, damp, at: [0, 0, 0, 0, 0, 0], speed: [0, 0, 0, 0, 0, 0] });
  }
  // Three pushes in meters per second, then three turns in radians per second
  push(kick) { kick.forEach((n, i) => { this.speed[i] += n; }); }
  still() { this.at.fill(0); this.speed.fill(0); }
  update(dt) {
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      for (let i = 0; i < 6; i++) {
        this.speed[i] += (-this.stiff * this.at[i] - this.damp * this.speed[i]) * h;
        this.at[i] += this.speed[i] * h;
      }
    }
  }
}
