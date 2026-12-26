// Bullet physics: gravity, air drag and wind. No drawing happens here.

const GRAVITY = 9.81;

// Moves a bullet forward by one small step.
// Wind works through drag: the air pushes on the bullet according to how it moves past it.
export function stepBullet(bullet, wind, drag, dt) {
  const { pos, vel } = bullet;
  const rx = vel.x - wind.x, ry = vel.y, rz = vel.z - wind.z;
  const pull = drag * Math.hypot(rx, ry, rz);
  const ax = -pull * rx, ay = -pull * ry - GRAVITY, az = -pull * rz;
  pos.x += vel.x * dt + 0.5 * ax * dt * dt;
  pos.y += vel.y * dt + 0.5 * ay * dt * dt;
  pos.z += vel.z * dt + 0.5 * az * dt * dt;
  vel.x += ax * dt; vel.y += ay * dt; vel.z += az * dt;
}

// Flies an imaginary bullet and reports where it is when it has gone this far.
export function fly(weapon, distance, angle, wind = { x: 0, z: 0 }, dt = 1 / 120) {
  const bullet = {
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: Math.cos(angle) * weapon.muzzleSpeed, y: Math.sin(angle) * weapon.muzzleSpeed, z: 0 },
  };
  let time = 0, before = { ...bullet.pos };
  while (bullet.pos.x < distance && time < 10) {
    before = { ...bullet.pos };
    stepBullet(bullet, wind, weapon.drag, dt);
    time += dt;
  }
  const part = (distance - before.x) / (bullet.pos.x - before.x);
  return {
    height: before.y + (bullet.pos.y - before.y) * part,
    side: before.z + (bullet.pos.z - before.z) * part,
    time: time - dt * (1 - part),
  };
}

// How far up the barrel must point for the bullet to meet the crosshair at this distance.
const known = new Map();
export function zeroAngle(weapon, distance) {
  const key = weapon.name + distance;
  if (!known.has(key)) {
    let angle = 0;
    for (let i = 0; i < 6; i++) angle -= fly(weapon, distance, angle).height / distance;
    known.set(key, angle);
  }
  return known.get(key);
}
