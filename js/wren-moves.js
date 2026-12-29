// Plays Wren's moves from data/wren-moves.js. Everything is worked out from the time alone, so the same second always
// looks the same, and she can never get stuck.
import * as THREE from 'three';
import { MOVES, ROUTINE } from '../data/wren-moves.js';

const RAD = Math.PI / 180, HIPS = 0.95, UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1), DOWN = new THREE.Vector3(0, -1, 0);
// Hands and feet follow a little later than the body, in seconds
const LATE = { spine_01: 0.01, spine_02: 0.025, spine_03: 0.04, neck_01: 0.05, Head: 0.07, clavicle: 0.02, upperarm: 0.03, lowerarm: 0.065, hand: 0.1, thigh: 0.015, calf: 0.04, foot: 0.07 };
const base = (name) => name.replace(/_[lr]$/, '');

// A smooth line through numbers that never swings past them
export function through(times, values, t, loop) {
  const n = times.length;
  if (n === 1) return values[0];
  if (t <= times[0]) return values[0]; if (t >= times[n - 1]) return values[n - 1];
  let i = 0; while (t > times[i + 1]) i++;
  const step = (k) => (values[k + 1] - values[k]) / (times[k + 1] - times[k]);
  const lean = (k) => {
    let a, b;
    if (k > 0 && k < n - 1) { a = step(k - 1); b = step(k); } else if (loop) { a = step(n - 2); b = step(0); } else return 0;
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  };
  const long = times[i + 1] - times[i], u = (t - times[i]) / long, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * values[i] + (u3 - 2 * u2 + u) * long * lean(i) + (3 * u2 - 2 * u3) * values[i + 1] + (u3 - u2) * long * lean(i + 1);
}

// Turns a list of keys into one line of numbers for each bone
function unpack(move) {
  const times = move.keys.map((k) => k.t), lines = {};
  const put = (name, i, v) => { (lines[name] ||= times.map(() => [0, 0, 0]))[i] = [v[0] || 0, v[1] || 0, v[2] || 0]; };
  move.keys.forEach(({ pose }, i) => {
    const both = Object.entries(pose).filter(([name]) => !/_[lr]$/.test(name)), one = Object.entries(pose).filter(([name]) => /_[lr]$/.test(name));
    for (const [name, v] of both) {
      if (name === 'fingers') { for (const f of ['index', 'middle', 'ring', 'pinky']) for (const k of [1, 2, 3]) { put(`${f}_0${k}_l`, i, [0, 0, -v[0]]); put(`${f}_0${k}_r`, i, [0, 0, v[0]]); } } else if (/^(pelvis|spine|neck|Head)/.test(name)) put(name, i, v);
      else { put(name + '_l', i, v); put(name + '_r', i, [v[0], -(v[1] || 0), -(v[2] || 0)]); }
    }
    for (const [name, v] of one) put(name, i, v);
  });
  const row = (key, wide) => Array.from({ length: wide }, (_, k) => move.keys.map((key1) => key1[key]?.[k] || 0));
  // A foot that is in the air keeps the spot from the nearest key where it stood, so it lands without a jump
  const foot = (s) => {
    const has = move.keys.map((k) => !!k[s]); if (!has.some(Boolean)) return null;
    const near = move.keys.map((k, i) => { let best = -1; has.forEach((h, j) => { if (h && (best < 0 || Math.abs(j - i) < Math.abs(best - i))) best = j; }); return move.keys[best][s]; });
    return { on: has.map(Number), spot: Array.from({ length: 5 }, (_, k) => near.map((v) => v[k] || 0)) };
  };
  return { times, lines, turn: row('turn', 4), at: row('at', 3), l: foot('l'), r: foot('r') };
}

const newPose = (count) => ({ turns: Array.from({ length: count }, () => new THREE.Quaternion()), hips: new THREE.Vector3(), at: new THREE.Vector3(), whole: new THREE.Quaternion(), l: { on: 0, spot: [0, 0, 0, 0, 0] }, r: { on: 0, spot: [0, 0, 0, 0, 0] } });

export function makeActing(wren) {
  const { bones, whole } = wren, names = Object.keys(bones), lines = {};
  for (const [name, move] of Object.entries(MOVES)) if (move.keys) lines[name] = unpack(move);
  wren.pose({}); whole.position.set(0, HIPS, 0); whole.quaternion.identity(); whole.updateMatrixWorld(true);
  // How she stands with her arms out: where every bone is, and how it is turned
  const rest = Object.fromEntries(names.map((n) => [n, { at: bones[n].getWorldPosition(new THREE.Vector3()), turn: bones[n].getWorldQuaternion(new THREE.Quaternion()), local: bones[n].quaternion.clone(), up: bones[n].parent.getWorldQuaternion(new THREE.Quaternion()) }]));
  for (const r of Object.values(rest)) r.back = r.up.clone().invert();
  const hipsHome = bones.pelvis.position.clone(), one = newPose(names.length), two = newPose(names.length), done = newPose(names.length);
  const e = new THREE.Euler(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3();

  // Small movements on top: breathing, trembling in the wind, drifting under water
  const life = (name, move, t) => {
    const { breath = 0, shake = 0, float = 0 } = move.life || {}, b = base(name), s = name.endsWith('_r') ? 1.7 : 0, out = [0, 0, 0];
    if (breath) { const lung = Math.sin(t * 2.6); if (b === 'spine_02') out[0] -= lung * 1.1 * breath; if (b === 'clavicle') out[2] += (s ? -1 : 1) * lung * 1.3 * breath; if (b === 'Head') out[0] += lung * 0.7 * breath; if (b === 'upperarm') out[2] += (s ? -1 : 1) * lung * 0.8 * breath; }
    const w = { upperarm: 2.2, lowerarm: 3.4, hand: 6, thigh: 1.6, calf: 4, foot: 5, Head: 1, spine_02: 0.8 }[b];
    if (w && shake) for (const k of [0, 1, 2]) out[k] += shake * w * (0.62 * Math.sin(t * (8.3 + k * 1.9) + s * 3 + k * 2.1 + b.length) + 0.38 * Math.sin(t * (17.1 - k * 2.3) + s * 5 + b.length * 1.3)) * (b === 'calf' && k ? 0 : 1);
    if (w && float) for (const k of [0, 2]) out[k] += float * w * 0.9 * Math.sin(t * (0.9 + k * 0.17) + s * 2 + b.length);
    return out;
  };

  function sample(name, t, out) {
    const move = MOVES[name], late = move.late ?? 1;
    const at = (t) => move.loop ? ((t % move.time) + move.time) % move.time : Math.min(move.time, Math.max(0, t));
    out.hips.copy(hipsHome); out.at.set(0, 0, 0); out.l.on = out.r.on = 0;
    if (move.clip) {
      wren.pose({}); wren.clip(move.clip, at(t));
      const more = { ...move.add }; for (const n of names) { const l = life(n, move, t); if (l.some(Boolean)) { const a = more[n] || [0, 0, 0]; more[n] = l.map((x, k) => x + (a[k] || 0)); } }
      wren.add(more);
      names.forEach((n, i) => out.turns[i].copy(bones[n].quaternion)); out.hips.copy(bones.pelvis.position);
      const [x = 0, y = 0, z = 0] = move.turn || []; out.whole.setFromEuler(e.set(x * RAD, y * RAD, z * RAD, 'YXZ'));
      return out;
    }
    const { times, lines: list, turn, at: spots, l, r } = lines[name];
    names.forEach((n, i) => {
      const line = list[n], r = rest[n], small = life(n, move, t), when = at(t - (LATE[base(n)] ?? 0.1) * late * (move.loop || t < move.time ? 1 : 0));
      const [x, y, z] = [0, 1, 2].map((k) => (line ? through(times, line.map((p) => p[k]), when, move.loop) : 0) + small[k]);
      q.setFromEuler(e.set(x * RAD, y * RAD, z * RAD, 'YXZ'));
      out.turns[i].copy(r.back).multiply(q).multiply(r.up).multiply(r.local);
    });
    const now = at(t), [x, y, z, spin] = turn.map((c) => through(times, c, now, move.loop));
    out.whole.setFromEuler(e.set(x * RAD, y * RAD, z * RAD, 'YXZ')).multiply(q.setFromAxisAngle(UP, spin * RAD));
    out.at.set(...spots.map((c) => through(times, c, now, move.loop)));
    for (const [foot, to] of [[l, out.l], [r, out.r]]) if (foot) { to.on = through(times, foot.on, now, move.loop); to.spot = foot.spot.map((c) => through(times, c, now, move.loop)); }
    return out;
  }

  function mix(a, b, k, out) {
    names.forEach((_, i) => out.turns[i].slerpQuaternions(a.turns[i], b.turns[i], k));
    out.hips.lerpVectors(a.hips, b.hips, k); out.at.lerpVectors(a.at, b.at, k); out.whole.slerpQuaternions(a.whole, b.whole, k);
    for (const s of ['l', 'r']) { const p = a[s], n = b[s]; out[s].on = p.on + (n.on - p.on) * k; out[s].spot = !p.on ? n.spot : !n.on ? p.spot : p.spot.map((x, i) => x + (n.spot[i] - x) * k); }
    return out;
  }

  // Bends a leg so that the foot stands on its spot. A foot in the air follows the pose, but never goes into the ground.
  const worldTurn = (bone, turn) => { bone.quaternion.copy(bone.parent.getWorldQuaternion(q2).invert().multiply(turn)); bone.updateMatrixWorld(true); };
  const facing = (x, down, out) => { const back = down.clone().negate(), z = new THREE.Vector3().crossVectors(x, back).normalize(); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(back, z), back, z)); };
  const restLeg = {};
  for (const s of ['l', 'r']) {
    const hip = rest['thigh_' + s].at, knee = rest['calf_' + s].at, ankle = rest['foot_' + s].at, side = (d) => new THREE.Vector3().crossVectors(AHEAD, d).normalize();
    const upper = knee.clone().sub(hip), lower = ankle.clone().sub(knee), a = upper.clone().normalize(), b = lower.clone().normalize();
    restLeg[s] = { long: [upper.length(), lower.length()], upper: facing(side(a), a, new THREE.Quaternion()).invert(), lower: facing(side(b), b, new THREE.Quaternion()).invert() };
  }
  function stand(s, { on, spot: [x, y, z, heel, out] }) {
    const thigh = bones['thigh_' + s], calf = bones['calf_' + s], foot = bones['foot_' + s], toes = bones['ball_' + s], leg = restLeg[s], [a, b] = leg.long;
    const ankle = rest['foot_' + s].at, ball = rest['ball_' + s].at, floor = acting.place.y;
    const now = foot.getWorldPosition(new THREE.Vector3()), low = Math.min(now.y - ankle.y, toes.getWorldPosition(v).y - ball.y) - floor;
    if (on < 0.001 && low >= 0) return;
    const around = heel > 0 ? ball.clone().setY(0.02) : new THREE.Vector3(ankle.x, 0, ankle.z - 0.05);
    const yaw = new THREE.Quaternion().setFromAxisAngle(UP, out * RAD), tilt = yaw.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(heel * RAD, 0, 0)));
    const spot = ankle.clone().sub(around).applyQuaternion(tilt).add(around).add(v.set(x, y, z)).applyQuaternion(acting.heading).add(acting.place);
    const footTurn = foot.getWorldQuaternion(new THREE.Quaternion()).slerp(acting.heading.clone().multiply(tilt).multiply(rest['foot_' + s].turn), on);
    const goal = now.clone().setY(now.y - Math.min(0, low)).lerp(spot, on), hip = thigh.getWorldPosition(new THREE.Vector3());
    // The toes hang below the ankle: lift the foot until they are above the ground too
    const toe = ball.clone().sub(ankle).applyQuaternion(rest['foot_' + s].turn.clone().invert()).applyQuaternion(footTurn).add(goal);
    goal.y += Math.max(0, floor + ball.y - toe.y, floor + ankle.y - 0.02 - goal.y);
    const to = goal.sub(hip), far = Math.min(to.length(), (a + b) * 0.998); to.normalize();
    // The knee points where the pose turns the thigh, or ahead when the foot stands
    const front = AHEAD.clone().applyQuaternion(rest['thigh_' + s].turn.clone().invert()).applyQuaternion(thigh.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(1 - on);
    front.addScaledVector(AHEAD.clone().applyQuaternion(yaw).applyQuaternion(acting.heading), on);
    const bend = front.addScaledVector(to, -front.dot(to)).normalize(), side = new THREE.Vector3().crossVectors(bend, to).normalize();
    const c = Math.min(1, (a * a + far * far - b * b) / (2 * a * far)), knee = to.clone().multiplyScalar(a * c).addScaledVector(bend, a * Math.sqrt(1 - c * c)), shin = to.clone().multiplyScalar(far).sub(knee);
    worldTurn(thigh, facing(side, knee.normalize(), new THREE.Quaternion()).multiply(leg.upper).multiply(rest['thigh_' + s].turn));
    worldTurn(calf, facing(side, shin.normalize(), new THREE.Quaternion()).multiply(leg.lower).multiply(rest['calf_' + s].turn));
    worldTurn(foot, footTurn);
    if (heel > 0) worldTurn(toes, toes.getWorldQuaternion(new THREE.Quaternion()).slerp(acting.heading.clone().multiply(yaw).multiply(rest['ball_' + s].turn), on));
  }

  const acting = {
    place: new THREE.Vector3(), heading: new THREE.Quaternion(),          // the spot she stands on, and where she faces
    wind: new THREE.Vector3(), pull: 9.8, drag: 5.5, wet: 0, move: null, time: 0,
    // Puts her into a move at second t. from: the move before, at its own second, with k going from 0 to 1
    show(name, t, from = null, k = 1) {
      let pose = sample(name, t, one);
      const now = MOVES[name], was = from && MOVES[from.name];
      if (from && k < 1) { k = k * k * (3 - 2 * k); pose = mix(sample(from.name, from.t, two), pose, k, done); } else k = 1;
      const part = (key, plain) => (was ? (was[key] ?? plain) * (1 - k) : 0) + (now[key] ?? plain) * k;
      wren.mixer.stopAllAction();
      names.forEach((n, i) => { bones[n].quaternion.copy(pose.turns[i]); });
      bones.pelvis.position.copy(pose.hips);
      whole.quaternion.copy(this.heading).multiply(pose.whole);
      whole.position.copy(pose.at).applyQuaternion(this.heading).add(this.place); whole.position.y += HIPS;
      whole.updateMatrixWorld(true);
      if (now.ground) { stand('l', pose.l); stand('r', pose.r); }
      this.wind.set(...now.wind || [0, 0, 0]).multiplyScalar(k); if (was) this.wind.addScaledVector(v.set(...was.wind || [0, 0, 0]), 1 - k);
      this.wind.applyQuaternion(this.heading);
      this.pull = part('pull', 9.8); this.drag = part('drag', 5.5); this.wet = part('wet', 0); this.move = name; this.time = t;
      wren.wet.value = this.wet;
      return this;
    },
    // Second t of everything in a row
    routine(t) {
      let start = 0;
      t = ((t % this.long) + this.long) % this.long;
      for (let i = 0; i < ROUTINE.length; i++) {
        const [name, long, melt] = ROUTINE[i];
        if (t < start + long || i === ROUTINE.length - 1) { const own = t - start, before = ROUTINE[i - 1]; return this.show(name, own, before && own < melt ? { name: before[0], t: before[1] + own } : null, melt ? own / melt : 1); }
        start += long;
      }
    },
    long: ROUTINE.reduce((sum, [, long]) => sum + long, 0),
  };
  return acting;
}
