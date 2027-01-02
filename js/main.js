// Starts the game and runs it: read input, move Wren, draw the picture, repeat.
import { DefaultLoadingManager, PerspectiveCamera, Vector3 } from 'three';
import { Settings } from './settings.js';
import { Input, BTN } from './input.js';
import { Graphics } from './graphics.js';
import { World } from './world.js';
import { Player } from './player.js';
import { FpsCounter } from './fps.js';
import { ControllerTest } from './controller-test.js';
import { Ui } from './ui.js';
import { Buttons } from './buttons.js';
import { ControlsPage } from './controls-page.js';
import { Progress } from './progress.js';
import { AimHelp } from './aim-help.js';
import { Arms } from './arms.js';
import { Bench } from './bench.js';
import { BenchPage } from './bench-page.js';
import { Music } from './music.js';
import { Score } from './score.js';
import { ScopeView } from './scope-view.js';
import { Bullets } from './bullets.js';
import { Casings } from './casings.js';
import { Targets } from './targets.js';
import { Effects } from './effects.js';
import { Wind } from './wind.js';
import { Sound } from './sound.js';
import { Rumble } from './rumble.js';
import { Hud } from './hud.js';
import { Hints, writeHint } from './hints.js';
import { Drones } from './drones.js';
import { Rollers } from './rollers.js';
import { Walkers } from './walkers.js';
import { Stealth } from './stealth.js';
import { Robots } from './robots.js';
import { Bolts } from './bolts.js';
import { Vitals } from './vitals.js';
import { Radio } from './radio.js';
import { Markers } from './markers.js';
import { Chasers } from './chasers.js';
import { Driving } from './driving.js';
import { Glide } from './glide.js';
import { Intro } from './intro.js';
import { Jump } from './jump.js';
import { JET, ROOF_ROBOTS } from '../data/roof.js';
import { Mission } from './mission.js';
import { Night } from './night.js';
import { MISSIONS, COMING } from '../data/missions.js';
import { TOWER_SIZE } from '../data/valley.js';
import { ENEMIES, LEVELS, WREN } from '../data/enemies.js';
import { BOTTOM } from '../data/plant.js';
import { VOICES } from '../data/voices.js';
import { RANKS } from '../data/ranks.js';
import { WEAPONS } from '../data/weapons.js';
import { BUGGY } from '../data/mine.js';

const STEP = 1 / 120;             // physics runs 120 small steps per second
const LONGEST_FRAME = 0.1;        // after a freeze, do not try to catch up all at once

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const settings = new Settings();
const progress = new Progress();
const buttons = new Buttons();
const input = new Input(canvas, settings, buttons);
const ui = new Ui(settings);
const world = new World();
const camera = new PerspectiveCamera(70, 1, 0.05, 6000);
const player = new Player(camera, world);
world.stage.add(camera);          // so the rifle, which is attached to the camera, gets drawn

const wind = new Wind();
const targets = new Targets(world.scene);         // these stay at the outpost
const drones = new Drones(world.stage, world);
const rollers = new Rollers(world.stage, world);
const walkers = new Walkers(world.stage, world);
const chasers = new Chasers(world.stage, world);
const robots = new Robots(drones, rollers, walkers, chasers, world);
const stealth = new Stealth(walkers, world);
const aimHelp = new AimHelp(robots, world);
const bolts = new Bolts(world.stage, world);
const bullets = new Bullets(world.stage, world, targets, robots);
const drive = new Driving(camera, player, world, bullets);
const glide = new Glide(camera);
const effects = new Effects(world.stage);
const casings = new Casings(world.stage);
const arms = new Arms(camera, progress);
const scopeView = new ScopeView();
const sound = new Sound(settings);
const music = new Music(sound, settings);
const score = new Score(sound, settings);                // the music of The Leap
settings.onChange((key) => { if (key === 'menuTune' && ui.screen === 'settings') music.play(true); });   // so a new tune can be heard at once
const rumble = new Rumble(input, settings);
const hud = new Hud();
const hints = new Hints(buttons);
const vitals = new Vitals();
const radio = new Radio(settings, sound);
const markers = new Markers(camera);
const intro = new Intro(camera, world, radio);
// Makes the picture dark (1), or shows it again (0)
function curtain(on, seconds = on ? 0.7 : 1.2, color = '#000') { Object.assign($('curtain').style, { transition: `opacity ${seconds}s`, background: on ? color : $('curtain').style.background, opacity: on }); }
let mission = null;               // null on the practice range
let shaking = 0;                  // seconds of camera shake left
// The factory of Mission 5: night vision, lamps, cameras and lightning. The Arc launcher also needs it on the practice range.
const night = new Night(world.stage, { world, player, walkers, drones, stealth, sound, effects, vitals, hud, rumble, farFrom: (point) => farFrom(point), panOf: (point) => panOf(point), shake(size) { shaking = Math.max(shaking, size); }, missionNow: () => mission });
const jump = new Jump({ world, camera, player, walkers, robots, bolts, radio, sound, effects, rumble, curtain });
const learned = { scoped: false, shots: 0, zoomed: false, dialed: false, swapped: false };

function makeGraphics() {
  try {
    return new Graphics(canvas, world, camera);
  } catch (error) {
    window.showLoadError('This browser could not start 3D graphics. Use an up-to-date Chrome or Edge and turn on hardware acceleration in its settings.');
    throw error;
  }
}
const graphics = makeGraphics();
graphics.apply(settings.get('graphics'));
settings.onChange((key, value) => { if (key === 'graphics') graphics.apply(value); });

const fps = new FpsCounter(settings, () => graphics.describe());
const test = new ControllerTest(input, settings, () => ui.show('controls'));
const controls = new ControlsPage(buttons, input);
const bench = new Bench(world.scene.environment);
const benchPage = new BenchPage({ progress, arms, bench, sound });
benchPage.onChange = () => ui.showRank(progress);

// ---------- What happens when things happen ----------
// How far left (-1) or right (1) of Wren something is, for stereo sound.
function panOf(point) {
  const x = point.x - camera.position.x, z = point.z - camera.position.z;
  return (x * Math.cos(player.turn) - z * Math.sin(player.turn)) / (Math.hypot(x, z) || 1);
}

// The target or robot closest to where Wren points
function aimedAt(from, dir) {
  let best = onOutpost() ? targets.aimedAt(from, dir) : null, bestAngle = best ? look.copy(best.center).sub(from).angleTo(dir) : 0.06;
  for (const robot of robots.list) {
    const angle = look.copy(robot.center).sub(from).angleTo(dir);
    if (angle < bestAngle) { best = robot; bestAngle = angle; }
  }
  return best;
}
const farFrom = (point) => point.distanceTo(camera.position);
const onOutpost = () => world.name === 'outpost';

// How each gun sounds when it fires
const GUN_SOUNDS = {
  surveyor: () => (quiet() ? sound.muffled() : sound.shot()), longbow: () => sound.thunder(), spark: () => sound.pistol(), carbine: (weapon) => sound.pulse(weapon.heat), scatter: () => sound.boom(), arc: () => sound.arc(),
  rail: () => sound.rail(),
};
const quiet = () => !!mission?.data.quiet;              // Juno muffled the Surveyor
const puff = new Vector3();
for (const [id, { weapon, model }] of Object.entries(arms.list)) {
  const fire = GUN_SOUNDS[id];
  weapon.on.fire = (from, dir) => {
    bullets.fire(from, dir, weapon.data, aimedAt(from, dir));
    mission?.shotFired();
    model.fire();
    fire(weapon);
    stealth.noise(from, id === 'surveyor' && quiet() ? 'quiet' : id, 0.9);
    if (weapon.heat > 0.7) sound.tick();             // slow down, or it has to cool
    const { strong, weak, ms } = weapon.data.rumble;
    rumble.play(strong, weak, ms);
    learned.shots++;
  };
  weapon.on.step = (step, job) => {
    sound.handle(step, id);
    model.step(step);
    if (step === 'charged') sound.charged();
    if (step === 'full') { sound.railFull(); rumble.play(0.25, 0.6, 90); }
    if (['magIn', 'boltDown', 'shellIn', 'chargeFront', 'pumpFront'].includes(step)) rumble.play(0.12, 0.3, 45);
    if (step === 'pumpBack') rumble.play(0.25, 0.2, 60);
    if (step === 'ventOpen') sound.steam();
    if (step === 'boltBack' || step === 'pumpBack') {
      const { from, vel } = model.casingPath();
      casings.throw(from, vel, player.pos.y, weapon.data.round);
    }
  };
  weapon.on.dry = () => { sound.dryClick(); hud.toast(weapon.data.charge ? 'Wait, it is charging' : 'Out of ammo!', false); };
  weapon.on.dial = () => sound.dial();
  weapon.on.heartbeat = () => { sound.heartbeat(); rumble.play(0.28, 0.05, 90); };
}
// Steam keeps coming while the vents are open.
function steam(dt) {
  const { weapon, model } = arms, t = weapon.job?.kind === 'vent' ? weapon.job.time : 0;
  if (t < 0.24 || t > 1 || Math.random() > dt * 45) return;
  const { from, vel } = model.casingPath(), side = Math.random() < 0.5 ? -0.55 : 0.55;
  effects.steam(from, vel.set(side + Math.random() * 0.2 - 0.1, 0.7 + Math.random() * 0.4, 0).applyQuaternion(camera.quaternion).add(puff.set(player.speed.x, 0, player.speed.z)));
}
arms.onSwap = (to) => { sound.handle('swap', 'any'); hud.toast(WEAPONS[to].name, false); learned.swapped = true; };
casings.onLand = (round) => sound.casing(round);

bullets.onHit = ({ target, point, distance, first }) => {
  effects.sparks(point, distance);
  if (!first) return;
  sound.ring(distance, target.radius, panOf(point));
  rumble.play(0.1, 0.45, 70);
  mission?.plateHit(target, distance);
  const before = progress.rank, points = mission ? 0 : progress.hitPlate(target.distance);
  hud.hit(target, points);
  if (points && progress.data.plates.length === 1) hints.tell('New plates give points. Points raise your rank.', 7);
  if (progress.rank > before) hud.toast(`New rank: ${RANKS[progress.rank].name}`, true);
};
bullets.onRobotHit = (report) => {
  const { target, point, distance, broke, first } = report, pan = panOf(point);
  effects.sparks(point, distance);
  if (report.arc) night.zap(report, report.arc);
  if (target.done) {                                 // a lamp, a camera, a power box or a switch
    effects.sparks(target.center, distance); rumble.play(0.2, 0.4, 90);
    if (target.kind === 'lock' && target.radius < 0.6) sound.glass(distance, pan); else sound.clunk(distance, pan);
    stealth.noise(target.center, 'lamp', 0.5);
  } else if (report.area === 'steel') { sound.clank(distance, pan); sound.clunk(distance, pan); rumble.play(0.2, 0.4, 90); }
  else if (target.kind === 'lock') { effects.burst(target.center, distance); sound.clunk(distance, pan); sound.clank(distance, pan); rumble.play(0.5, 0.5, 180); }
  else if (broke && (target.isRoller || target.isMine)) { /* the blast below takes care of it */ }
  else if (broke) { effects.burst(target.center, distance); sound.burst(distance, pan); rumble.play(0.45, 0.6, 160); }
  else if (first) { sound.clank(distance, pan); rumble.play(0.1, 0.4, 70); }
  mission?.robotHit(distance, broke, report.area, target);
  if (first || broke) hud.robotHit(report);
};
bullets.onDust = ({ point, distance, arc, from }) => { if (arc) night.zap({ point, from }, arc); effects.dust(point, distance * 0.4); stealth.impact(point); };
bullets.onMiss = (report) => {
  if (report.arc && report.point && night.zap(report, report.arc)) return;   // it did not hit anything, but it caught something
  mission?.shotMissed(report.aimedAt);
  const { aimedAt: near, passed } = report;
  // A stream of misses would keep a scout dodging forever, so it only does that for single shots.
  if (near?.isDrone && passed && !held().data.steadyHits && Math.hypot(passed.up, passed.right) < 3) near.dodge();
  if (report.point) {
    effects.dust(report.point, report.distance);
    sound.dirt(report.distance, panOf(report.point));
    stealth.impact(report.point);
  }
  if (report.faded) hud.toast('Too far. The cannon reaches 900 m', false);
  else if (!drive.active && !arms.weapon.data.scouts) hud.miss(report);   // the fast guns miss too often to explain each one
};

drones.on.chirp = (drone) => sound.chirp(farFrom(drone.center), panOf(drone.center));
drones.on.charge = (drone) => sound.charge(farFrom(drone.center), panOf(drone.center));
drones.on.fire = (drone, from, dir) => { bolts.fire(from, dir, drone.data); sound.bolt(farFrom(from), panOf(from)); };
drones.on.smoke = (point) => effects.smoke(point);
drones.on.crash = (point) => { effects.dust(point, farFrom(point) * 0.5); sound.crash(farFrom(point), panOf(point)); };

walkers.on.step = (w) => sound.stomp(farFrom(w.center), panOf(w.center));
walkers.on.notice = (w) => sound.wonder(farFrom(w.center), panOf(w.center));
walkers.on.lost = (w) => sound.shrug(farFrom(w.center), panOf(w.center));
walkers.on.spotted = (w) => {
  if (w.climbs) return;
  if (!mission?.loud) hud.toast('Spotted!', false);
  sound.found();
  rumble.play(0.6, 0.4, 220);
  mission?.spotted();
};
walkers.on.charge = drones.on.charge;
walkers.on.fire = drones.on.fire;
walkers.on.zapped = (w) => effects.sparks(w.center, farFrom(w.center));
walkers.on.smoke = drones.on.smoke;
walkers.on.crash = drones.on.crash;
walkers.on.drained = (w) => { effects.burst(w.sensor, farFrom(w.sensor)); effects.smoke(w.sensor); sound.clunk(farFrom(w.center), panOf(w.center)); };
walkers.on.broken = (w) => stealth.noise(w.center, 'crash', 0.6);
stealth.on.alarm = () => { sound.alarm(); mission?.alarm(); };

// A roller explodes. Scouts and Wren feel it when they are close.
function explode({ center, data, big }) {
  const distance = farFrom(center);
  effects.blast(center, distance, big);
  sound.blast(distance, panOf(center), big);
  const force = Math.max(0, 1 - distance / (big ? 400 : 130));
  if (force > 0) rumble.play(force, force * 0.7, big ? 1400 : 320);
  shaking = Math.max(shaking, big ? 2.2 : force * 0.5);
  if (big) for (const s of [-6, 6]) effects.blast(puff.copy(center).setX(center.x + s), distance, false);
}
rollers.on.blast = (roller) => {
  explode(roller);
  for (const drone of drones.list) if (!drone.dead && drone.center.distanceTo(roller.center) < roller.data.blast) { drone.break(); effects.burst(drone.center, farFrom(drone.center)); mission?.robotHit(0, true, 'body', drone); }
  if (farFrom(roller.center) < roller.data.blast * 0.45) vitals.hit(roller.data.wrenDamage * 0.4, roller.center);
};
rollers.on.reached = (roller) => {
  explode(roller);
  if (roller.prey === 'wren') vitals.hit(roller.data.wrenDamage, roller.center); else mission?.friendHit(roller.data.objectDamage);
};
rollers.on.beep = (roller, near) => sound.beep(farFrom(roller.center), panOf(roller.center), near);
rollers.on.bump = (roller) => { effects.dust(roller.center, 60); sound.crash(farFrom(roller.center), panOf(roller.center)); };

// ---------- The buggy and the bikes ----------
const held = () => (drive.active ? drive.gun : arms.weapon);
drive.on.shot = (from, dir, data) => {
  bullets.fire(from, dir, data, aimedAt(from, dir));
  mission?.shotFired();
  sound.pulse(drive.gun.heat);
  if (drive.gun.heat > 0.7) sound.tick();
  const { strong, weak, ms } = data.rumble;
  rumble.play(strong, weak, ms);
};
drive.gun.on.step = () => {};
drive.getIn = () => { glide.start(1.1); arms.hide(); drive.align(); };
function wireBuggy(buggy) {
  Object.assign(buggy.on, {
    crash(into, kind, point) {
      const hard = Math.min(1, into / 24);
      sound.crunch(hard); rumble.play(0.4 + hard * 0.6, 0.6, 200 + hard * 250);
      shaking = Math.max(shaking, 0.2 + hard * 0.6);
      effects.sparks(puff.copy(point), 5); effects.dust(puff.copy(point), 6);
      if (kind !== 'side' || into > 9) vitals.hit(Math.min(BUGGY.worst, Math.max(0, into - 3) * BUGGY.crash * (kind === 'side' ? 0.5 : 1)), point);
    },
    land(hard) { sound.thud(hard); rumble.play(0.3 + hard * 0.6, 0.3, 180); effects.dust(buggy.center, 8); },
    fell() { sound.crunch(1); mission?.fail('Too slow for the jump. Boost all the way up the ramp.'); },
    smash(barrel, push) { world.smash(barrel, push); sound.crunch(0.25); rumble.play(0.3, 0.4, 120); },
    slide() { sound.setLoop('skid', 0.3); },
    stopped(at) {
      glide.start(1.5);
      player.wide = 0;
      player.place(at.x, world.groundAt(at.x, at.z), at.z, at.turn);
      arms.reset(); arms.carry(mission?.data.spare);
    },
  });
  world.on.barrel = (point) => { sound.crash(farFrom(point), panOf(point)); effects.dust(point, 10); };
  world.on.steam = (point) => { if (farFrom(point) < 60) effects.steam(puff.copy(point).add({ x: 0.6, y: 1.2, z: 0 }), { x: 0.2, y: 1.6, z: 0 }); };
}
const bikeHurts = (damage, from, hard) => { vitals.hit(damage, from); sound.crunch(hard, panOf(from)); rumble.play(0.8, 0.7, 260); shaking = Math.max(shaking, 0.5); };
Object.assign(chasers.on, {
  rev: (bike) => sound.rev(farFrom(bike.center), panOf(bike.center)),
  charge: (bike) => sound.charge(farFrom(bike.center), panOf(bike.center)),
  fire: (bike, from, dir) => { bolts.fire(from, dir, bike.data); sound.bolt(farFrom(from), panOf(from)); },
  rammed: (bike, damage) => { bikeHurts(damage, bike.center, 0.5); effects.sparks(bike.center, 6); },
  gored: (bike, damage) => bikeHurts(damage, bike.center, 0.7),
  bumped: (bike) => { sound.crunch(0.35, panOf(bike.center)); effects.sparks(bike.center, 6); rumble.play(0.35, 0.4, 120); },
  broken(bike, bumped) {
    const far = farFrom(bike.center);
    effects.burst(bike.center, far);
    if (world.buggy.driving) world.buggy.boost = Math.min(1, world.buggy.boost + BUGGY.boostGift);
    if (!bumped) return;                             // a bullet makes its own noise
    sound.burst(far, panOf(bike.center)); rumble.play(0.5, 0.6, 180);
    mission?.robotHit(0, true, 'body', bike);
    hud.robotHit({ target: bike, broke: true, area: 'body', distance: far });
  },
  blast: (mine) => explode({ center: mine.center, data: {}, big: false }),
  mined: (mine, damage) => vitals.hit(damage, mine.center),
  beep: (mine, near) => sound.beep(farFrom(mine.center), panOf(mine.center), near),
  smoke: (point) => effects.smoke(point),
  crash: (point) => { effects.dust(point, farFrom(point) * 0.5); sound.crash(farFrom(point), panOf(point)); },
});
// The roof: jets of fire, and the explosions behind Wren
function wireRoof() {
  Object.assign(world.on, {
    door: () => sound.slide(4, 0),
    roar: (at) => { const far = farFrom(at); if (far < 45) sound.jet(far, panOf(at)); },
    burn: (at) => { vitals.hit(world.jetHurts, at); effects.sparks(at, 4); },
    blast(at) {
      const far = farFrom(at), force = Math.max(0, 1 - far / 60);
      effects.blast(at, far, false); sound.blast(far, panOf(at), false);
      if (force > 0) rumble.play(force * 0.5, force * 0.4, 200);
      shaking = Math.max(shaking, force * 0.4);
      for (const w of walkers.list) if (!w.dead && w.center.distanceTo(at) < 5) { w.break(); effects.burst(w.center, farFrom(w.center)); }
    },
  });
  jump.prepare(world.places.leap);
}
// The valley: antennas that fall over, and steps in the snow
function wireValley() {
  sound.loadSteps();
  Object.assign(world.on, {
    camp: () => { world.sun.shadow.needsUpdate = true; },
    thud: (at) => { effects.avalanche(at, 1.6); sound.clunk(farFrom(at), panOf(at)); sound.dirt(farFrom(at), panOf(at)); shaking = Math.max(shaking, 0.25); rumble.play(0.5, 0.3, 200); },
    hurt: (at) => { const far = farFrom(at); effects.blast(at, far, false); sound.blast(far, panOf(at), false); },
    topples: (at) => sound.topple(farFrom(at), panOf(at)),
    lands(points) {
      const far = farFrom(points[2]);
      points.forEach((at) => effects.avalanche(at, 4 * TOWER_SIZE));
      sound.bigCrash(far, panOf(points[2]));
      shaking = Math.max(shaking, 0.9); rumble.play(0.7, 0.4, 700);
    },
  });
}
// The rail cannon hums and shakes more and more while it fills
let buzzed = 0;
function humming(dt, { charge = 0 }) {
  sound.railHum(charge);
  if (!charge || (buzzed -= dt) > 0) return;
  buzzed = 0.09;
  rumble.play(0.05 + charge * 0.15, 0.08 + charge * 0.3, 100);
}
let walked = 0, restTold = 0;
function onSnow(dt) {
  const speed = Math.hypot(player.speed.x, player.speed.z), rested = !!world.rests?.(player.pos) && speed < 1.2 && player.onGround;
  if (rested && !player.rested && restTold < 3) { restTold++; hud.toast('Rifle on the crates: steady aim', true); }
  player.rested = rested;
  if (!world.look.snow || !player.onGround || (walked += speed * dt) < (speed > 5 ? 1.75 : speed > 3 ? 1.3 : 0.95)) return;
  walked = 0;
  sound.snowStep(player.crouching ? 0.05 : speed > 5 ? 0.16 : 0.11);
}
// Dust behind the wheels, and the sounds that follow the buggy, the bikes and the storm
let puffWait = 0;
function rideAlong(dt) {
  const { buggy, storm } = world;
  if (!buggy) return;
  const target = drive.active ? buggy.center : chest.set(player.pos.x, player.pos.y + 1, player.pos.z);
  chasers.update(dt, target, puff.set(player.speed.x, 0, player.speed.z));
  sound.setEngine(buggy.driving ? buggy : null);
  let near = null, gap = 90;
  for (const bike of chasers.list) { const far = farFrom(bike.center); if (far < gap) { gap = far; near = bike; } }
  sound.setBikes(near ? 1 / (1 + (gap / 16) ** 2) : 0, near ? near.pace : 0, near ? panOf(near.center) : 0);
  sound.setStorm(Math.min(1, storm.thick / 0.03));
  if ((puffWait -= dt) > 0) return;
  puffWait = 0.05;
  const kick = (x, z, y, amount) => { if (Math.random() < amount) effects.dust(new Vector3(x, y + 0.2, z), 7); };
  if (buggy.driving && buggy.air < 0.05) for (const s of [-0.8, 0.8]) kick(buggy.pos.x + Math.sin(buggy.turn) * 1.5 + Math.cos(buggy.turn) * s, buggy.pos.z + Math.cos(buggy.turn) * 1.5 - Math.sin(buggy.turn) * s, buggy.pos.y, 0.25 + buggy.sliding * 0.15);
  for (const bike of chasers.list) if (bike.pace > 9 && farFrom(bike.center) < 60) kick(bike.center.x - Math.sin(bike.turn), bike.center.z - Math.cos(bike.turn), bike.center.y - 0.7, 0.3);
}

bolts.on.wren = (damage, from) => vitals.hit(damage, from);
bolts.on.friend = (damage, point) => { effects.splash(point); sound.splash(farFrom(point), panOf(point)); mission?.friendHit(damage, true); };
bolts.on.wall = (point) => { effects.splash(point); sound.splash(farFrom(point), panOf(point)); };
bolts.on.near = (point) => sound.whoosh(panOf(point));

vitals.on.hit = (from, shielded) => {
  const x = from.x - player.pos.x, z = from.z - player.pos.z, sin = Math.sin(player.turn), cos = Math.cos(player.turn);
  hud.hurt(Math.atan2(x * cos - z * sin, -x * sin - z * cos), shielded);
  sound.shieldHit(shielded, panOf(from));
  rumble.play(shielded ? 0.4 : 0.9, 0.5, 180);
  shaking = Math.max(shaking, 0.25);
};
vitals.on.broken = () => sound.shieldBroken();
vitals.on.charging = () => sound.shieldCharging();
vitals.on.down = () => mission?.fail(drive.active ? 'The buggy fell apart. Shoot the bikes that flash, or bump them off the road.' : world.leap ? 'Keep running! Stay ahead of the fire and follow the blue lights.' : 'Shot down. Duck behind a wall and let your shield fill up.');

// Where a robot goes or shoots: Wren's chest, or the thing she protects
const chest = new Vector3();
function preyOf(robot) {
  if (robot.prey === 'beacon') return world.beaconAt;
  if (robot.prey === 'convoy') {                     // the hauler closest to it
    let best = null, gap = Infinity;
    for (const { center } of world.convoy.list) { const far = center.distanceToSquared(robot.center); if (far < gap) { gap = far; best = center; } }
    return best;
  }
  return chest.set(player.pos.x, player.pos.y + player.height * 0.56, player.pos.z);
}

// Distance to whatever the scope points at. Checked a few times a second, not every frame.
const look = new Vector3(), far = new Vector3();
let range = 0, rangeWait = 0;
function measure(dt) {
  const weapon = held();
  rangeWait -= dt;
  if (!weapon.scoped || rangeWait > 0) return;
  rangeWait = 0.12;
  camera.getWorldDirection(look);
  far.copy(camera.position).addScaledVector(look, 1500);
  const seen = bullets.firstHit(camera.position, far);
  range = seen ? seen.point.distanceTo(camera.position) : 0;
}

// ---------- Playing and pausing ----------
let ready = false;
let onRange = false;
let trying = '';                  // the gun being tried out from the workbench

// Puts everything back to how it was before a mission or practice.
function clearAll(place = 'outpost') {
  if (world.name !== place) arrive(place);
  mission = null;
  onRange = false;
  trying = '';
  night.turn(false, true); night.arcs.clear();
  robots.clear(); stealth.clear(); bolts.clear(); bullets.clear(); radio.clear();
  vitals.refill();
  arms.reset(); arms.carry();
  intro.stop(); glide.stop(); jump.stop(); score.clear(); curtain(0, 0);
  player.wide = 0;
  for (const name of Object.keys(sound.loops || {})) sound.setLoop(name, 0);
  shaking = 0;
  wind.strength = 1;
  world.reset();
  player.place(world.spawn.x, world.spawn.y, world.spawn.z, world.spawnTurn);
  hud.mission(null); hud.vitals(null); hud.clearToast();
  ui.showProgress(null);
  markers.update([], false);
  hints.show('');
  drones.data = ENEMIES.scout;
  rollers.data = ENEMIES.roller;
  rollers.bigData = ENEMIES.bigRoller;
  walkers.data = ENEMIES.walker;
  chasers.data = ENEMIES.chaser;
  trainWait = 0;
  arms.rifle.model.sock.visible = false;
  sound.setHum(0);
}

function startRange() {
  clearAll();
  arms.carried = Object.keys(arms.list);
  onRange = true;
  play();
}
// Guns for short distances get something to shoot at: scouts that fly close by and never fire.
let trainWait = 0;
function train(dt) {
  const { scouts } = arms.weapon.data, trainees = drones.list.filter((d) => d.trainee);
  if (!scouts) { for (const drone of trainees) drones.remove(drone); trainWait = 0; return; }
  if (trainees.length >= scouts.count || (trainWait -= dt) > 0) return;
  trainWait = 0.8;
  const [near, far] = scouts.away, { x, z } = world.spawn, side = (Math.random() - 0.5) * 60;
  drones.add({ from: [x + 130, 30, z + side], around: [x + (near + far) / 2, 4, z], roam: [(far - near) / 2, 3, near * 0.7], trainee: true });
}

// ---------- Going to another place ----------
function arrive(place) {
  if (['mountain', 'factory', 'valley'].includes(place)) walkers.load();
  if (place === 'mine') chasers.load();
  world.go(place);
  if (world.buggy) wireBuggy(world.buggy);
  if (world.leap) wireRoof();
  effects.onSnow(!!world.look.snow);
  if (world.towers) wireValley();
  night.arrive(settings.get('level'));
  graphics.apply();                                  // light, shadows and detail for this place
}
// The first visit takes a few seconds, because the land has to be made and its models loaded.
async function travel(place, name = '', more = []) {
  $('travel-to').textContent = name ? `On the way to ${name}...` : 'On the way...';
  $('travel').hidden = false;
  await new Promise((ok) => { requestAnimationFrame(() => requestAnimationFrame(ok)); });
  const loaded = new Promise((ok) => { whenLoaded = ok; setTimeout(ok, 15000); });
  arrive(place);
  await loaded;
  whenLoaded = null;
  world.sun.shadow.needsUpdate = true;
  warmUp();
  // Places that come later in the same mission are made now, so she can go there without waiting
  const tunes = more.includes('leap') && score.load();
  if (more.includes('leap') && !world.has('leap')) {
    await tunes;
    await world.loadRoof();
    arrive('leap');
    camera.position.set(-60, 184, -82); camera.lookAt(0, 180, -60); camera.updateMatrixWorld();
    warmUp(); jump.stop();
    world.update(0, camera, wind, canvas.height); world.before(graphics.renderer, camera); graphics.show(); graphics.draw();
    await jump.dive.make(graphics);                      // under water
    graphics.show();
    arrive(place);
  }
  $('travel').hidden = true;
}
let whenLoaded = null;

// saved: a checkpoint from an earlier visit, to go on from there
// flight: show the place first. The checks leave it out.
function startMission(data, level = settings.get('level'), saved = null, flight = false) {
  if (mission) mission.over = true;                    // the old one stops while the new place is made
  if (![data.place, ...data.more || []].every((name) => world.has(name))) return travel(data.place, data.intro.place, data.more).then(() => startMission(data, level, saved, flight));
  clearAll(data.place);
  arms.rifle.model.sock.visible = !!data.quiet;
  arms.carried = [...data.guns];
  arms.held = data.guns[0];
  drones.data = { ...ENEMIES.scout, ...LEVELS[level].scout };
  rollers.data = { ...ENEMIES.roller, ...LEVELS[level].roller };
  rollers.bigData = { ...ENEMIES.bigRoller, ...LEVELS[level].bigRoller };
  walkers.data = { ...ENEMIES.walker, ...LEVELS[level].walker };
  walkers.data.sight *= data.sight || 1;
  Object.assign(walkers.data, data.walkers?.[level]);
  chasers.data = { ...ENEMIES.chaser, ...LEVELS[level].chaser };
  night.level(level);
  vitals.data = { ...WREN, ...LEVELS[level].wren };
  mission = new Mission(data, { level, player, arms, weapon: arms.rifle.weapon, targets, robots, walkers, stealth, bolts, bullets, radio, world, wind, vitals, sound, drive,
    shake(seconds) { shaking = seconds; rumble.play(0.9, 0.6, seconds * 700); } });
  mission.on.checkpoint = () => hud.toast('Checkpoint', true);
  mission.on.save = (spot) => progress.keepCheckpoint(data.id, level, data.steps.length, spot);
  mission.on.stepDone = () => sound.chime();
  mission.on.give = (id) => {
    if (!arms.carried.includes(id)) arms.carried.push(id);
    arms.take(id);
    sound.chime();
    hud.toast(`New gun: ${WEAPONS[id].name}`, true);
  };
  mission.on.card = (place, note) => intro.showCard(place, note, 3.6);
  mission.on.box = () => { sound.ammoBox(); hud.toast('Ammo filled up', true); };
  mission.on.stones = () => { vitals.hit(LEVELS[level].stones, { x: player.pos.x - 5, y: 0, z: player.pos.z }); shaking = Math.max(shaking, 0.5); };
  mission.on.dark = () => { night.turn(false); };
  mission.on.place = (name) => { jump.stop(); if (world.name !== name) arrive(name); if (name === 'leap') { Object.assign(walkers.data, ROOF_ROBOTS[level].walker); Object.assign(drones.data, ROOF_ROBOTS[level].scout); world.jetHurts = JET.damage[level]; } };
  mission.on.curtain = (on) => curtain(on);
  mission.on.burn = (damage) => { vitals.hit(damage, { x: player.pos.x, y: 0, z: player.pos.z - 4 }); };
  mission.on.jump = (lines) => { intro.hideCard(); jump.onDone = () => { mission.landed = true; }; jump.start(lines, progress.mission(data.id).done); arms.hide(); };
  mission.on.tooSlow = () => { hud.toast('Too slow. Again!', false); sound.shieldBroken(); };
  mission.on.failed = (reason) => finish({ won: false, reason, data });
  mission.on.done = (result) => {
    const gained = progress.finishMission(data.id, level, result);
    finish({ won: true, result, data, next: nextOf(data), gained, best: progress.mission(data.id), level: LEVELS[level].label });
  };
  if (saved) mission.resume(saved); else mission.next();      // straight to the first checkpoint, where everything is in place
  play();
  if (flight && !saved) { intro.start(data.intro, () => { glide.start(1.3); input.clear(); }); arms.hide(); } else if (flight) intro.showCard(data.intro.place, data.objectives[mission.objective], 4);
  if (sound.ctx) for (const text of linesOf(data)) if (VOICES[text]) sound.loadVoice(VOICES[text].file);
}

const nextOf = (data) => MISSIONS[MISSIONS.indexOf(data) + 1];

function finish(outcome) {
  stopPlaying();
  arms.weapon.raise = 0;                             // lowers the scope for the picture behind the page
  radio.clear();
  curtain(0, 2.5);
  ui.showRank(progress);
  ui.showEnd(outcome);
  music.play(true);
}

// Everything that is said in a mission
function linesOf(part) {
  if (!part || typeof part !== 'object') return [];
  return Object.entries(part).flatMap(([key, value]) => (key === 'say' || key === 'backupSay' ? value.map((line) => line[1]) : linesOf(value)));
}

function retry() { mission.restart(); hud.clearToast(); play(); }

function openMenu() {
  sound.start();
  sound.hush(true);
  music.play(true);
  $('btn-continue').hidden = !progress.started;
  ui.showRank(progress);
  ui.show('menu');
}
function openMissions() {
  ui.buildMissions(MISSIONS, COMING, progress, (data) => ui.showBriefing(data));
  ui.showRank(progress);
  ui.show('missions');
}
function openRanks() {
  ui.buildRanks(progress);
  ui.showRank(progress);
  ui.show('rank');
}
function openBench(weapon) {
  music.play(true);
  benchPage.open(weapon);
  ui.showRank(progress);
  ui.show('bench');
}
// Leaving a game: back to the workbench after trying a gun, or to the menu.
function quit() {
  const weapon = trying;
  clearAll();
  if (weapon) openBench(weapon); else openMenu();
}

// Goes on where the player stopped: at the last checkpoint, or in the mission list.
function goOn() {
  const spot = progress.checkpointIn(MISSIONS);
  if (spot) startMission(spot.data, spot.level, spot.saved, true); else openMissions();
}
function newGame() {
  progress.erase();
  arms.fitAll();
  ui.showBriefing(MISSIONS[0]);
}
// The practice range with the gun as it looks on the bench, even if it is not bought yet
function tryIt() {
  const { weapon, showing } = benchPage;
  benchPage.close();
  arms.show(weapon, showing);
  startRange();
  trying = weapon;
  arms.held = weapon;
}

function play() {
  if (!ready) return;
  ui.setNotice('');
  ui.show(null);
  input.playing = true;
  input.clear();
  $('btn-checkpoint').hidden = !mission;
  sound.start();
  sound.hush(false);
  music.play(false);
  scopeView.reticle = arms.reticle;
  if (input.device === 'keys') input.lockMouse();
}

function stopPlaying() {
  input.playing = false;
  input.clear();
  input.unlockMouse();
  sound.hush(true);
}

function pause(notice = '') {
  if (!input.playing) return;
  stopPlaying();
  radio.pause();
  ui.setNotice(notice);
  ui.showProgress(mission?.data.objectives, mission?.objective);
  ui.show('pause');
}

function back() {
  if (ui.screen === 'pause') play();
  else if (ui.screen === 'test') ui.show('controls');
  else if (ui.screen === 'controls') { controls.leave(); ui.show(fromSettings ? 'settings' : 'pause'); }
  else if (ui.screen === 'settings') { music.play(!mission && !onRange); ui.show(mission || onRange ? 'pause' : 'menu'); }
  else if (ui.screen === 'brief') openMissions();
  else if (ui.screen === 'bench') { benchPage.close(); openMenu(); }
  else if (['new', 'missions', 'rank'].includes(ui.screen)) openMenu();
}
let fromSettings = false;                            // which page opened the controls
function openControls(settingsPage) { fromSettings = settingsPage; ui.show('controls'); }

$('screen-start').addEventListener('click', () => { if (ready) openMenu(); });
$('btn-continue').addEventListener('click', goOn);
$('btn-new').addEventListener('click', () => { if (progress.started) ui.show('new'); else ui.showBriefing(MISSIONS[0]); });
$('btn-new-no').addEventListener('click', back);
$('btn-new-yes').addEventListener('click', newGame);
$('btn-missions').addEventListener('click', openMissions);
$('btn-missions-bench').addEventListener('click', () => openBench());
$('btn-missions-back').addEventListener('click', back);
$('btn-bench').addEventListener('click', () => openBench());
$('btn-rank').addEventListener('click', openRanks);
$('btn-rank-missions').addEventListener('click', openMissions);
$('btn-rank-range').addEventListener('click', startRange);
$('btn-rank-back').addEventListener('click', back);
$('btn-bench-try').addEventListener('click', tryIt);
$('btn-bench-back').addEventListener('click', back);
$('btn-range').addEventListener('click', startRange);
$('btn-menu-settings').addEventListener('click', () => ui.show('settings'));
$('btn-set-controls').addEventListener('click', () => openControls(true));
$('btn-controls').addEventListener('click', () => openControls(false));
$('btn-buttons-reset').addEventListener('click', () => controls.reset());
$('btn-controls-back').addEventListener('click', back);
$('btn-begin').addEventListener('click', () => startMission(ui.briefed, undefined, null, true));
$('btn-next').addEventListener('click', () => { const next = nextOf(mission.data); clearAll(world.name); ui.showBriefing(next); });
$('btn-brief-back').addEventListener('click', back);
$('btn-checkpoint').addEventListener('click', retry);
$('btn-retry').addEventListener('click', retry);
$('btn-again').addEventListener('click', () => startMission(mission.data, undefined, null, true));
$('btn-end-menu').addEventListener('click', quit);
$('btn-end-bench').addEventListener('click', () => { clearAll(); openBench(); });
$('btn-quit').addEventListener('click', quit);
$('btn-resume').addEventListener('click', play);
$('btn-settings').addEventListener('click', () => ui.show('settings'));
$('btn-settings-back').addEventListener('click', back);
$('btn-rumble').addEventListener('click', () => { $('rumble-result').textContent = rumble.test(); });
$('btn-defaults').addEventListener('click', () => settings.reset());
$('btn-test').addEventListener('click', () => { test.open(); ui.show('test'); });
canvas.addEventListener('click', () => { if (input.playing && !input.mouseLocked) { sound.start(); input.lockMouse(); } });

addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' || e.repeat) return;
  if (performance.now() - unlockedAt < 300) return;    // this press already paused the game
  if (input.playing) pause(); else back();
});
// Esc also releases the mouse, and the browser does not always report the key press itself.
let wasLocked = false, unlockedAt = -1000;
document.addEventListener('pointerlockchange', () => {
  if (wasLocked && !input.mouseLocked && input.playing) { unlockedAt = performance.now(); pause(); }
  wasLocked = input.mouseLocked;
});
addEventListener('blur', () => pause());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); sound.sleep(document.hidden); });
addEventListener('mousemove', (e) => { if (ui.screen === 'bench' && e.buttons === 1) bench.rotate(e.movementX * 0.008, e.movementY * 0.006); });

input.onDisconnect = () => pause('Controller disconnected. Plug it back in.');
input.onConnect = () => ui.setNotice('');

// ---------- The loop ----------
let last = performance.now();
let leftover = 0;

// Moves the whole game forward a little. The checks also use this to play without drawing.
function tick(dt, actions) {
  if (jump.on) { fallOn(dt, actions); return; }
  if (mission?.usable) actions.reload = false;       // the same button is used for the beacon
  const driving = drive.active;
  if (driving) { player.wide = 1.3; drive.update(dt, actions); } else { player.look(actions, dt); arms.update(dt, actions, player); }
  leftover += dt;
  while (leftover >= STEP) {
    if (drive.active) drive.step(STEP); else player.step(actions, STEP);
    bullets.step(STEP, wind);
    casings.step(STEP);
    leftover -= STEP;
  }
  wind.update(dt);
  sound.setWind(wind.speed);
  if (onOutpost()) targets.update(dt, wind);
  world.move(dt, player.pos);
  drones.update(dt, preyOf);
  rollers.update(dt, preyOf);
  rideAlong(dt);
  onSnow(dt);
  const lift = world.plant?.riding ? world.plant.speed : 0, rises = lift && world.plant.along >= BOTTOM;   // the platform carries her too
  walkers.update(dt, { ...player.pos, height: player.height, crouching: player.crouching, vx: player.speed.x, vy: rises ? lift : 0, vz: player.speed.z - (rises ? 0 : lift), light: night.light });
  stealth.update(dt, player);
  if (actions.mark && stealth.mark(camera.position, camera.getWorldDirection(look), held().scoped ? 0.02 : 0.06)) { sound.marked(); learned.marked = true; }
  bolts.update(dt, player);
  effects.update(dt, wind);
  night.update(dt, actions, mission);
  bullets.fadeTrails(dt);
  shaking = Math.max(0, shaking - dt);
  const weapon = held();
  humming(dt, weapon);
  measure(dt);
  if (!driving) steam(dt);
  hud.update(dt, { weapon, wind, player, range });

  // The bridge groans while it comes down.
  if (mission?.step?.bridge && Math.random() < dt * 1.3) sound.creak();

  let nearest = 1000;
  for (const drone of drones.list) nearest = Math.min(nearest, farFrom(drone.center));
  sound.setHum(nearest < 1000 ? 1 / (1 + (nearest / 45) ** 2) : 0);

  if (mission) {
    vitals.update(dt);
    radio.update(dt);
    mission.update(dt, actions);
    const view = mission.view(input.device);
    hud.mission(view);
    hud.vitals(vitals);
    hints.show(view.hint);
    view.markers.sort((a, b) => a.point.distanceToSquared(camera.position) - b.point.distanceToSquared(camera.position));
    signs = view.markers;
  } else {
    learned.scoped ||= weapon.scoped;
    learned.zoomed ||= weapon.zoomStep > 0;
    learned.dialed ||= weapon.zero !== weapon.data.zero.start;
    hints.update(dt, learned, input.device);
    train(dt);
    signs = [];
  }
}
let signs = [];

// The music of The Leap starts with the fire on the roof, and stops while a menu is open
function followScore() {
  const fire = mission && input.playing ? mission.data.steps.findIndex((step) => step.fire) : -1, { phase } = jump;
  let part = '', time = jump.time;
  if (fire >= 0 && mission.index >= fire) part = !jump.on || phase === 'run' || phase === 'stop' && !jump.slid ? 'run' : phase === 'air' ? 'drop' : ['stop', 'edge'].includes(phase) ? 'edge' : '';
  if (jump.on && input.playing && !jump.skipped && jump.dive.music >= 0) { part = 'end'; time = jump.dive.music; }
  score.follow(part, time, !!radio.now);
}

// During the jump nobody shoots and nothing else is played
function fallOn(dt, actions) {
  world.move(dt);
  jump.update(dt, actions);
  effects.update(dt, wind);
  bullets.fadeTrails(dt);
  sound.setWind(jump.rush, jump.phase === 'air' ? 0.15 : 0.5);
  radio.update(dt);
  mission.update(dt, actions);
  signs = [];
}

// The gun's sway and kick, plus a shake when something big happens
function shaken() {
  const weapon = held();
  if (shaking <= 0) return weapon.offset;
  const size = Math.min(1, shaking) * 0.006, t = performance.now() / 1000;
  return { up: weapon.offset.up + Math.sin(t * 61) * size, side: weapon.offset.side + Math.sin(t * 47 + 1) * size };
}

function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000;
  last = now;
  if (real <= 0) return;
  if (real < 1) fps.frame(real); else fps.reset();   // a hidden tab is not a slow frame
  const dt = Math.min(real, LONGEST_FRAME);

  input.poll();
  document.body.dataset.device = input.device;
  ui.setPadStatus(input.pad);

  if (input.playing) {
    if (input.pressed(BTN.MENU)) pause();
  } else if (ui.screen === 'test') {
    test.update(dt);
  } else if (ui.screen === 'controls' && controls.update(dt)) {
    // The next press goes to the action being changed.
  } else {
    const menu = input.readMenu(dt);
    if (menu.step) ui.move(menu.step);
    if (menu.accept) ui.accept();
    else if (menu.back && ui.screen === 'end') { /* nothing behind this page */ }
    else if (menu.back || (menu.menu && ui.screen === 'pause')) back();
  }

  music.update();
  followScore();
  if (ui.screen === 'bench') {
    const [, , x, y] = input.pad.axes, push = (v) => (Math.abs(v) > 0.15 ? v : 0);
    bench.rotate(push(x) * dt * 2.4, push(y) * dt * 1.6);
    bench.update(dt, camera.aspect);
  }
  graphics.show(...(ui.screen === 'bench' ? [bench.scene, bench.camera] : []));

  if (input.playing) {
    $('mouse-hint').hidden = input.device === 'pad' || input.mouseLocked;
    const gun = held(), actions = input.readActions({ scoped: gun.aiming, aimScale: gun.aimScale });
    if (intro.on) {                                  // the mission starts when the camera has landed
      writeHint($('skip'), input.device === 'pad' ? '[A] Skip' : '[Space] Skip');
      radio.update(dt);
      if (actions.skip) intro.skip();
    } else {
      aimHelp.apply(actions, player, camera.position, input.device === 'pad' && settings.get('aimHelp') && gun.data.aimHelp);
      tick(dt, actions);
    }
    intro.update(dt);
    if (jump.on) writeHint($('ask'), jump.asked === 'jump' ? input.device === 'pad' ? '[A] Jump' : '[Space] Jump' : '');
    if (jump.on) writeHint($('skip'), jump.asked === 'skip' ? input.device === 'pad' ? 'Hold [A] to skip' : 'Hold [Space] to skip' : '');
  }
  const weapon = held(), scenic = ui.screen === 'end' || (!mission && !onRange), driving = drive.active;
  let fov = driving && !scenic ? drive.fov : weapon.fov;
  if (scenic) world.scenic(now / 1000, camera);
  else if (intro.on) fov = intro.place();
  else if (jump.on) { fov = jump.view(); graphics.show(jump.dive.scene || undefined); }
  else {
    if (driving) drive.place(leftover / STEP, shaken()); else player.placeCamera(leftover / STEP, shaken());
    fov = glide.apply(input.playing ? dt : 0, fov);
  }
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.near = weapon.scoped ? 1 : 0.05;          // sharper sorting of far things through the scope
    camera.updateProjectionMatrix();
  }
  if (input.playing) markers.update(intro.on ? [] : signs, weapon.scoped);
  if (ui.screen !== 'bench') arms.draw(input.playing ? dt : 0, player);
  if (scenic || driving || intro.on || jump.on || glide.on && glide.time < glide.total * 0.75) arms.hide();
  scopeView.update(weapon);
  world.update(input.playing ? dt : dt * 0.3, camera, wind, canvas.height);
  if (world.before) { world.stage.visible = false; world.before(graphics.renderer, camera); world.stage.visible = true; }   // the sea shows the factory upside down
  graphics.setScoped(weapon.scoped, jump.barred);
  if (world.leap && input.playing) graphics.keepUp(real);
  graphics.draw();
}

ui.show('start');
// Models and textures arrive a moment later. A missing one still counts as finished.
function begin() {
  whenLoaded?.();
  if (ready) return;
  ready = true;
  world.sun.shadow.needsUpdate = true;               // include the shadows of the loaded models
  warmUp();
  $('btn-start').textContent = 'Start';
  window.gameReady = true;
}
// Draws one of everything out of sight, so nothing stutters the first time it appears.
function warmUp() {
  const { x, y, z } = world.spawn, only = { from: [x, y + 14, z], around: [x, y + 14, z], roam: [1, 1, 1] };
  drones.add(only);
  if (!onOutpost()) rollers.add({ from: [x, z] });
  if (world.buggy) { chasers.add({ role: 'shoot', from: [x + 6, z] }); chasers.dropMine(x + 5, z); world.buggy.flare = 0.5; world.buggy.move(0); effects.blast(puff.set(x, y + 20, z), 200, false); }
  if (world.plant) { walkers.add({ shield: true, walk: [[x + 8, z]] }); night.arcs.add(puff.set(x, y + 9, z), chest.set(x + 3, y + 9, z)); effects.zap(puff, 5); }
  if (world.name === 'mountain' || world.plant || world.leap || world.towers) for (const state of ['patrol', 'look', 'hunt']) walkers.add({ walk: [[x + 8, z]] }).change(state);
  graphics.prepare(bench);
  robots.clear();
}
DefaultLoadingManager.onLoad = begin;
window.game = { jump, chasers, night, drive, intro, glide, walkers, stealth, player, input, settings, graphics, ui, bullets, targets, wind, sound, rumble, rollers, robots, aimHelp, arms, progress, buttons, bench, benchPage, music, score, followScore, casings, world, camera, drones, bolts, vitals, radio, tick, startRange, startMission, missions: MISSIONS, get mission() { return mission; }, get weapon() { return arms.weapon; }, get rifle() { return arms.rifle.model; } };   // for tests and the browser console
requestAnimationFrame(frame);
