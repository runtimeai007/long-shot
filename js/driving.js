// Wren at the wheel: turns the player's buttons into driving, aims the gun on the roof and moves the camera along.
import { MathUtils, Vector3 } from 'three';
import { Weapon } from './weapon.js';
import { ROOF_GUN } from '../data/weapons.js';

const LOOK = -0.07;                                   // the view tilts down a little by itself
const REST = 1.4;                                     // seconds without aiming until the view turns forward again
const turnTo = (from, to) => MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

export class Driving {
  constructor(camera, player, world, bullets) {
    Object.assign(this, { camera, player, world, bullets });
    this.gun = new Weapon(ROOF_GUN, camera);
    this.on = { shot() {} };
    this.gun.on.fire = (from, dir) => this.shoot(from, dir);
    this.rest = 0;
    this.lastTurn = 0;
    this.behind = false;                             // looking back while the button is held
    this.point = new Vector3();
    this.muzzle = new Vector3();
  }
  get car() { return this.world.buggy; }
  get active() { return !!this.car?.driving; }

  // Getting in, or going back to a checkpoint on the road
  align() {
    const { car, player, gun } = this;
    gun.reset();
    this.rest = REST;
    this.behind = false;
    this.lastTurn = player.turn = car.turn;
    player.tilt = LOOK;
    this.follow();
  }

  update(dt, actions) {
    const { car, player, gun } = this;
    car.control(actions);
    // The view turns along with the buggy, and forward again when the player does nothing with it
    player.look({ ...actions, jump: false, crouch: false }, dt);
    player.turn += turnTo(this.lastTurn, car.turn);
    this.lastTurn = car.turn;
    const busy = Math.abs(actions.turnRate) > 0.02 || Math.abs(actions.tiltRate) > 0.02 || actions.turnBy || actions.tiltBy || actions.trigger || actions.scope;
    this.rest = busy ? 0 : this.rest + dt;
    if (this.rest > REST) {
      const quick = 1 - Math.exp(-dt * 2.6);
      player.turn += turnTo(player.turn, car.turn) * quick;
      player.tilt += (LOOK - player.tilt) * quick;
    }
    player.tilt = MathUtils.clamp(player.tilt, -0.7, 0.6);
    if (!!actions.behind !== this.behind) { this.behind = !!actions.behind; player.turn += Math.PI; }
    gun.update(dt, { ...actions, reload: false, holdBreath: false, zoomBy: 0, dialBy: 0 }, STILL);
    this.aim();
  }

  // The point in the world under the middle of the screen
  aim() {
    const { camera, car, point } = this, dir = camera.getWorldDirection(new Vector3()), from = camera.position.clone().addScaledVector(dir, car.inside ? 2.5 : 8.5);
    point.copy(from).addScaledVector(dir, 220);
    const hit = this.bullets.firstHit(from, point);
    if (hit) point.copy(hit.point);
    car.aim(point);
  }
  shoot(eye, dir) {
    const { car, muzzle, gun } = this;
    // Its own small spread, but from the gun to where the player points
    const wide = dir.angleTo(this.camera.getWorldDirection(new Vector3()));
    car.muzzle(muzzle);
    const way = this.point.clone().sub(muzzle).normalize();
    way.x += (Math.random() - 0.5) * wide; way.y += (Math.random() - 0.5) * wide; way.z += (Math.random() - 0.5) * wide;
    // The bullet keeps the speed of the buggy, so everything that drives along can be aimed at directly
    way.normalize().multiplyScalar(gun.data.muzzleSpeed).add(car.vel);
    const muzzleSpeed = way.length();
    this.on.shot(muzzle.clone(), way.divideScalar(muzzleSpeed), { ...gun.data, muzzleSpeed });
  }

  step(dt) { this.car.step(dt); this.follow(); }
  // For bolts and robots, Wren is where the buggy is, and as big
  follow() {
    const { car, player } = this;
    Object.assign(player.pos, car.pos);
    player.old = { ...car.pos };
    Object.assign(player.speed, { x: car.vel.x, y: 0, z: car.vel.z });
    player.crouching = false;
  }

  place(mix, shake) {
    const { car, camera, player } = this;
    car.settle(mix);
    car.placeCamera(camera, player.turn, player.tilt, shake);
  }
  get fov() { return this.gun.fov + (this.car.flare || 0) * 9 + Math.min(1, this.car.speed / 30) * 4; }
}
const STILL = { speed: { x: 0, z: 0 }, crouching: false };
