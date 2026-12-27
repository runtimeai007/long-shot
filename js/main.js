// Starts the game and runs it: read input, move Wren, draw the picture, repeat.
import { DefaultLoadingManager, PerspectiveCamera, Vector3 } from 'three';
import { Settings } from './settings.js';
import { Input, BTN } from './input.js';
import { Graphics } from './graphics.js';
import { makeWorld } from './world.js';
import { Player } from './player.js';
import { FpsCounter } from './fps.js';
import { ControllerTest } from './controller-test.js';
import { Ui } from './ui.js';
import { Buttons } from './buttons.js';
import { ControlsPage } from './controls-page.js';
import { Progress } from './progress.js';
import { Arms } from './arms.js';
import { Bench } from './bench.js';
import { BenchPage } from './bench-page.js';
import { Music } from './music.js';
import { ScopeView } from './scope-view.js';
import { Bullets } from './bullets.js';
import { Casings } from './casings.js';
import { Targets } from './targets.js';
import { Effects } from './effects.js';
import { Wind } from './wind.js';
import { Sound } from './sound.js';
import { Rumble } from './rumble.js';
import { Hud } from './hud.js';
import { Hints } from './hints.js';
import { Drones } from './drones.js';
import { Bolts } from './bolts.js';
import { Vitals } from './vitals.js';
import { Radio } from './radio.js';
import { Markers } from './markers.js';
import { Mission } from './mission.js';
import { MISSIONS, COMING } from '../data/missions.js';
import { ENEMIES, LEVELS, WREN } from '../data/enemies.js';
import { VOICES } from '../data/voices.js';
import { RANKS } from '../data/ranks.js';
import { WEAPONS } from '../data/weapons.js';

const STEP = 1 / 120;             // physics runs 120 small steps per second
const LONGEST_FRAME = 0.1;        // after a freeze, do not try to catch up all at once

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const settings = new Settings();
const progress = new Progress();
const buttons = new Buttons();
const input = new Input(canvas, settings, buttons);
const ui = new Ui(settings);
const world = makeWorld();
const camera = new PerspectiveCamera(70, 1, 0.05, 6000);
const player = new Player(camera, world);
world.scene.add(camera);          // so the rifle, which is attached to the camera, gets drawn

const wind = new Wind();
const targets = new Targets(world.scene);
const drones = new Drones(world.scene, world);
const bolts = new Bolts(world.scene, world);
const bullets = new Bullets(world.scene, world, targets, drones);
const effects = new Effects(world.scene);
const casings = new Casings(world.scene);
const arms = new Arms(camera, progress);
const scopeView = new ScopeView();
const sound = new Sound(settings);
const music = new Music(sound, settings);
settings.onChange((key) => { if (key === 'menuTune' && ui.screen === 'settings') music.play(true); });   // so a new tune can be heard at once
const rumble = new Rumble(input, settings);
const hud = new Hud();
const hints = new Hints(buttons);
const vitals = new Vitals();
const radio = new Radio(settings, sound);
const markers = new Markers(camera);
let mission = null;               // null on the practice range
let shaking = 0;                  // seconds of camera shake left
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
  let best = targets.aimedAt(from, dir), bestAngle = best ? look.copy(best.center).sub(from).angleTo(dir) : 0.06;
  for (const drone of drones.list) {
    const angle = look.copy(drone.center).sub(from).angleTo(dir);
    if (angle < bestAngle) { best = drone; bestAngle = angle; }
  }
  return best;
}
const farFrom = (point) => point.distanceTo(camera.position);

// How each gun sounds when it fires, and how big it is, which changes the pitch of its clicks
const GUN_SOUNDS = {
  surveyor: { fire: () => sound.shot(), size: 1.06 }, spark: { fire: () => sound.zap(), size: 0.74 },
  carbine: { fire: (weapon) => sound.pulse(weapon.heat), size: 0.9 }, scatter: { fire: () => sound.boom(), size: 1.16 },
};
const puff = new Vector3();
for (const [id, { weapon, model }] of Object.entries(arms.list)) {
  const { fire, size } = GUN_SOUNDS[id];
  weapon.on.fire = (from, dir) => {
    bullets.fire(from, dir, weapon.data, aimedAt(from, dir));
    mission?.shotFired();
    model.fire();
    fire(weapon);
    if (weapon.heat > 0.7) sound.tick();             // slow down, or it has to cool
    const { strong, weak, ms } = weapon.data.rumble;
    rumble.play(strong, weak, ms);
    learned.shots++;
  };
  weapon.on.step = (step, job) => {
    sound.handle(step, size);
    model.step(step);
    if (['magIn', 'boltDown', 'shellIn', 'chargeFront', 'pumpFront'].includes(step)) rumble.play(0.12, 0.3, 45);
    if (step === 'pumpBack') rumble.play(0.25, 0.2, 60);
    if (step === 'magTap' && weapon.data.glow) sound.wake();
    if (step === 'ventOpen') sound.steam();
    if (step === 'boltBack' || step === 'pumpBack') {
      const { from, vel } = model.casingPath();
      casings.throw(from, vel, player.pos.y, weapon.data.round);
    }
  };
  weapon.on.dial = () => sound.dial();
  weapon.on.heartbeat = () => { sound.heartbeat(); rumble.play(0.28, 0.05, 90); };
}
// Steam keeps coming while the vents are open.
function steam(dt) {
  const { weapon, model } = arms, t = weapon.job?.kind === 'vent' ? weapon.job.time : 0;
  if (t < 0.28 || t > 1.3 || Math.random() > dt * 45) return;
  const { from, vel } = model.casingPath(), side = Math.random() < 0.5 ? -0.55 : 0.55;
  effects.steam(from, vel.set(side + Math.random() * 0.2 - 0.1, 0.7 + Math.random() * 0.4, 0).applyQuaternion(camera.quaternion).add(puff.set(player.speed.x, 0, player.speed.z)));
}
arms.onSwap = (to) => { sound.handle('swap'); hud.toast(WEAPONS[to].name, false); learned.swapped = true; };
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
  if (broke) { effects.burst(target.center, distance); sound.burst(distance, pan); rumble.play(0.45, 0.6, 160); }
  else if (first) { sound.clank(distance, pan); rumble.play(0.1, 0.4, 70); }
  mission?.scoutHit(distance, broke, report.area);
  if (first || broke) hud.robotHit(report);
};
bullets.onDust = ({ point, distance }) => effects.dust(point, distance * 0.4);
bullets.onMiss = (report) => {
  mission?.shotMissed(report.aimedAt);
  const { aimedAt: near, passed } = report;
  if (near?.isDrone && passed && Math.hypot(passed.up, passed.right) < 3) near.dodge();
  if (report.point) {
    effects.dust(report.point, report.distance);
    sound.dirt(report.distance, panOf(report.point));
  }
  if (!arms.weapon.data.scouts) hud.miss(report);   // the fast guns miss too often to explain each one
};

drones.on.chirp = (drone) => sound.chirp(farFrom(drone.center), panOf(drone.center));
drones.on.charge = (drone) => sound.charge(farFrom(drone.center), panOf(drone.center));
drones.on.fire = (drone, from, dir) => { bolts.fire(from, dir, drone.data); sound.bolt(farFrom(from), panOf(from)); };
drones.on.smoke = (point) => effects.smoke(point);
drones.on.crash = (point) => { effects.dust(point, farFrom(point) * 0.5); sound.crash(farFrom(point), panOf(point)); };

bolts.on.wren = (damage, from) => vitals.hit(damage, from);
bolts.on.beacon = (damage, point) => { effects.splash(point); sound.splash(farFrom(point), panOf(point)); mission?.beaconHit(damage); };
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
vitals.on.down = () => mission?.fail('Shot down. Duck behind a wall and let your shield fill up.');

// Where a robot looks and shoots: Wren's chest, or the thing she protects
const chest = new Vector3(), beaconAt = new Vector3(0, 2, -16);
function preyOf(drone) {
  if (drone.prey === 'beacon') return beaconAt;
  return chest.set(player.pos.x, player.pos.y + player.height * 0.56, player.pos.z);
}

// Distance to whatever the scope points at. Checked a few times a second, not every frame.
const look = new Vector3(), far = new Vector3();
let range = 0, rangeWait = 0;
function measure(dt) {
  const { weapon } = arms;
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
function clearAll() {
  mission = null;
  onRange = false;
  trying = '';
  drones.clear(); bolts.clear(); bullets.clear(); radio.clear();
  vitals.refill();
  arms.reset();
  shaking = 0;
  wind.strength = 1;
  world.setBeacon(1);
  player.place(world.spawn.x, world.spawn.y, world.spawn.z, world.spawnTurn);
  hud.mission(null); hud.vitals(null); hud.clearToast();
  ui.showProgress(null);
  markers.update([], false);
  hints.show('');
  drones.data = ENEMIES.scout;
  trainWait = 0;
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

// saved: a checkpoint from an earlier visit, to go on from there
function startMission(data, level = settings.get('level'), saved = null) {
  clearAll();
  arms.carried = data.guns;
  drones.data = { ...ENEMIES.scout, ...LEVELS[level].scout };
  vitals.data = { ...WREN, ...LEVELS[level].wren };
  mission = new Mission(data, { level, player, arms, weapon: arms.rifle.weapon, targets, drones, bolts, bullets, radio, world, wind, vitals, sound,
    shake(seconds) { shaking = seconds; rumble.play(0.9, 0.6, seconds * 700); } });
  mission.on.checkpoint = () => hud.toast('Checkpoint', true);
  mission.on.save = (spot) => progress.keepCheckpoint(data.id, level, data.steps.length, spot);
  mission.on.stepDone = () => sound.chime();
  mission.on.tooSlow = () => { hud.toast('Too slow. Again!', false); sound.shieldBroken(); };
  mission.on.failed = (reason) => finish({ won: false, reason, data });
  mission.on.done = (result) => {
    const gained = progress.finishMission(data.id, level, result);
    finish({ won: true, result, data, gained, best: progress.mission(data.id), level: LEVELS[level].label });
  };
  if (saved) mission.resume(saved);
  play();
  if (sound.ctx) for (const { file } of Object.values(VOICES)) sound.loadVoice(file);
}

function finish(outcome) {
  stopPlaying();
  arms.weapon.raise = 0;                             // lowers the scope for the picture behind the page
  radio.clear();
  ui.showRank(progress);
  ui.showEnd(outcome);
  music.play(true);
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
  if (spot) startMission(spot.data, spot.level, spot.saved); else openMissions();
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
$('btn-begin').addEventListener('click', () => startMission(ui.briefed));
$('btn-brief-back').addEventListener('click', back);
$('btn-checkpoint').addEventListener('click', retry);
$('btn-retry').addEventListener('click', retry);
$('btn-again').addEventListener('click', () => startMission(mission.data));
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
  if (mission?.usable) actions.reload = false;       // the same button is used for the beacon
  player.look(actions, dt);
  arms.update(dt, actions, player);
  const { weapon } = arms;
  leftover += dt;
  while (leftover >= STEP) {
    player.step(actions, STEP);
    bullets.step(STEP, wind);
    casings.step(STEP);
    leftover -= STEP;
  }
  wind.update(dt);
  sound.setWind(wind.speed);
  targets.update(dt, wind);
  drones.update(dt, preyOf);
  bolts.update(dt, player);
  effects.update(dt, wind);
  bullets.fadeTrails(dt);
  shaking = Math.max(0, shaking - dt);
  measure(dt);
  steam(dt);
  hud.update(dt, { weapon, wind, player, range });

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

// The gun's sway and kick, plus a shake when something big happens
function shaken() {
  const { weapon } = arms;
  if (shaking <= 0) return weapon.offset;
  const size = Math.min(1, shaking) * 0.006, t = performance.now() / 1000;
  return { up: weapon.offset.up + Math.sin(t * 61) * size, side: weapon.offset.side + Math.sin(t * 47 + 1) * size };
}

// Behind the menus: a slow look over the base, with the ringed planet above it
function showBase(seconds) {
  const drift = Math.sin(seconds * 0.05);
  camera.position.set(-34 + drift * 3, 7, 44 + drift * 2);
  camera.lookAt(60, 17, -16);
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
  if (ui.screen === 'bench') {
    const [, , x, y] = input.pad.axes, push = (v) => (Math.abs(v) > 0.15 ? v : 0);
    bench.rotate(push(x) * dt * 2.4, push(y) * dt * 1.6);
    bench.update(dt, camera.aspect);
  }
  graphics.show(...(ui.screen === 'bench' ? [bench.scene, bench.camera] : []));

  if (input.playing) {
    $('mouse-hint').hidden = input.device === 'pad' || input.mouseLocked;
    tick(dt, input.readActions({ scoped: arms.weapon.aiming, aimScale: arms.weapon.aimScale }));
  }
  const { weapon } = arms;
  const scenic = ui.screen === 'end' || (!mission && !onRange);
  if (scenic) showBase(now / 1000); else player.placeCamera(leftover / STEP, shaken());
  if (camera.fov !== weapon.fov) {
    camera.fov = weapon.fov;
    camera.near = weapon.scoped ? 1 : 0.05;          // sharper sorting of far things through the scope
    camera.updateProjectionMatrix();
  }
  if (input.playing) markers.update(signs, weapon.scoped);
  if (ui.screen !== 'bench') arms.draw(input.playing ? dt : 0, player);
  if (scenic) arms.hide();
  scopeView.update(weapon);
  world.update(input.playing ? dt : dt * 0.3, camera, wind, canvas.height);
  graphics.setScoped(weapon.scoped);
  graphics.draw();
}

ui.show('start');
// Models and textures arrive a moment later. A missing one still counts as finished.
function begin() {
  if (ready) return;
  ready = true;
  world.sun.shadow.needsUpdate = true;               // include the shadows of the loaded models
  drones.add({ from: [150, 14, 12], around: [150, 14, 12], roam: [1, 1, 1] });
  graphics.prepare(bench);
  drones.clear();
  $('btn-start').textContent = 'Start';
  window.gameReady = true;
}
DefaultLoadingManager.onLoad = begin;
window.game = { player, input, settings, graphics, ui, bullets, targets, wind, sound, rumble, arms, progress, buttons, bench, benchPage, music, casings, world, camera, drones, bolts, vitals, radio, tick, startRange, startMission, missions: MISSIONS, get mission() { return mission; }, get weapon() { return arms.weapon; }, get rifle() { return arms.rifle.model; } };   // for tests and the browser console
requestAnimationFrame(frame);
