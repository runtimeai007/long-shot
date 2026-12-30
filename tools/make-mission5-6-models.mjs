// Makes the models in assets/mission5 (the factory) and assets/mission6 (the snow) from the 3D design "Mission 5 and 6 set".
//
// It needs:
// - set.json, the design's shapes, colors and places. The 3D Builds design writes it with its export command.
// - the same npm packages as make-mission3-models.mjs, installed OUTSIDE this repository:
//   npm install @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//
// Run it with: node tools/make-mission5-6-models.mjs SET.JSON FOLDER-WITH-NODE_MODULES
import { LOOKS, about, group, into, w, wave, write } from './model-kit.mjs';

// The colors that are new in this set
Object.assign(LOOKS, {
  '#d5dade': ['white_metal', '#d5dade', 0.6, 0.08, 'worn'], '#e8f0f6': ['snow', '#e8f0f6', 0.95, 0], '#a9d3e6': ['ice', '#a9d3e6', 0.12, 0.1],
  '#5f6673': ['cold_rock', '#7f8796', 1, 0, 'stone'], '#5e4a3b': ['pine_bark', '#7a624f', 1, 0, 'wood'], '#2f5147': ['pine_needles', '#3f6b5c', 1, 0, 'needles'], '#3f6650': ['young_needles', '#54856a', 1, 0, 'needles'],
});

// ---------- The Shield unit's walk ----------
// Each foot is planned first: flat on the ground and sliding back for 62% of a cycle, then lifted forward.
// The hip, knee and ankle angles follow from that, so feet do not slide when he moves WALK.meters each cycle.
const DOWN = 0.62, STEP = 460, LIFT = 110, WALK = { seconds: 1.3, meters: STEP / DOWN / 1000 };
const HIP = [40, 1130], KNEE = [-120, 650], ANKLE = [50, 200];      // [y, z] in the design. Forward is -y.
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]], THIGH = minus(KNEE, HIP), SHIN = minus(ANKLE, KNEE), LEG = minus(ANKLE, HIP);
const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r)), part = (p) => ((p % 1) + 1) % 1;
function foot(p) {
  if (p < DOWN) return [STEP * (p / DOWN - 0.5), 0];
  const q = (p - DOWN) / (1 - DOWN);
  return [STEP * (0.5 - q + Math.sin(2 * Math.PI * q) / (2 * Math.PI)), LIFT * Math.sin(Math.PI * q)];
}
const bob = (p) => -26 + 12 * Math.cos(4 * Math.PI * (p - 0.06));
function leg(p, lower) {
  const [back, lift] = foot(part(p)), y = LEG[0] + back, z = LEG[1] + lift - lower, a = Math.hypot(...THIGH), b = Math.hypot(...SHIN), d = Math.hypot(y, z);
  if (d > a + b) throw new Error('the step is too long');
  const upper = Math.atan2(z, y) - Math.acos((a * a + d * d - b * b) / (2 * a * d)), down = Math.atan2(z - a * Math.sin(upper), y - a * Math.cos(upper));
  const hip = wrap(upper - Math.atan2(THIGH[1], THIGH[0])), knee = wrap(down - Math.atan2(SHIN[1], SHIN[0]) - hip);
  return { thigh: hip, shin: knee, foot: -hip - knee };
}
function shieldClips(nodes) {
  const rest = nodes.body.getTranslation(), swing = (node, size, late) => ({ node, path: 'rotation', ...wave(24, WALK.seconds, (p) => about('x', size * Math.cos(2 * Math.PI * (p - late)))) });
  const walk = [{ node: 'body', path: 'translation', ...wave(48, WALK.seconds, (p) => [rest[0], rest[1] + bob(p) / 1000, rest[2]]) }, swing('arm_right', 0.09, 0.5), swing('arm_left', 0.02, 0)];
  for (const [side, late] of [['left', 0], ['right', 0.5]]) for (const joint of ['thigh', 'shin', 'foot']) walk.push({ node: `${joint}_${side}`, path: 'rotation', ...wave(48, WALK.seconds, (p) => about('x', leg(p + late, bob(p))[joint])) });
  return [{ name: 'Walk', tracks: walk }];
}

// ---------- The factory ----------
into('mission5');
const shieldLeg = (side, x) => ({ name: 'thigh_' + side, at: [x * 250, ...HIP], parts: w('shield_unit', 'thigh_' + side, 'thigh_plate_' + side), kids: [
  { name: 'shin_' + side, at: [x * 300, ...KNEE], parts: w('shield_unit', 'shin_' + side, 'shin_plate_' + side), kids: [{ name: 'foot_' + side, at: [x * 340, ...ANKLE], parts: ['shield_unit.foot_' + side] }] }] });
await write('shield-unit', [-12300, 0, 0], { name: 'body', at: [0, 0, 1130], parts: w('shield_unit', 'body', 'chest_plate', 'chest_patch', 'pack_frame'), kids: [
  { name: 'head', at: [0, -50, 2030], parts: w('shield_unit', 'head', 'head_trim'), kids: [{ name: 'eye', at: [0, -245, 2165], parts: ['shield_unit.eye'] }] },
  { name: 'power_pack', at: [0, 400, 1685], parts: ['shield_unit.power_pack'] },
  { name: 'arm_left', at: [400, 0, 1770], parts: w('shield_unit', 'arm_left', 'arm_left_pad'), kids: [{ name: 'shield', at: [480, -640, 1355], parts: w('shield_unit', 'shield', 'shield_trim', 'shield_patch', 'shield_mount') }] },
  { name: 'arm_right', at: [-400, 0, 1770], parts: w('shield_unit', 'arm_right', 'arm_right_pad') }, shieldLeg('left', 1), shieldLeg('right', -1),
] }, { slack: 0.002, clips: shieldClips, extras: { metersPerWalkCycle: WALK.meters, walkSpeed: WALK.meters / WALK.seconds }, dim: { '#ff9a2e': 0.3 } });

await write('robot-arm', [-9600, 0, 0], { name: 'base', parts: ['robot_arm.base'], kids: [{ name: 'turret', at: [0, 0, 380], parts: w('robot_arm', 'turret', 'turret_pins'), kids: [
  { name: 'status_light', at: [0, -290, 505], parts: ['robot_arm.status_light'] },
  { name: 'arm_lower', at: [0, 0, 900], parts: ['robot_arm.arm_lower'], kids: [{ name: 'arm_upper', at: [0, 205, 3100], parts: w('robot_arm', 'arm_upper', 'elbow_motor', 'arm_stripes'), kids: [
    { name: 'claw', at: [0, -1340, 2250], parts: ['robot_arm.claw'], kids: [{ name: 'finger_left', at: [190, -1340, 1890], parts: ['robot_arm.claw_finger_left'] }, { name: 'finger_right', at: [-190, -1340, 1890], parts: ['robot_arm.claw_finger_right'] }] }] }] }] }] },
{ slack: 0.003, names: { '#ff9a2e': 'status_light' }, extras: { shoulderLimit: 40, elbowLimits: [-35, 25], fingersClose: 0.06 } });
await write('conveyor', [-4000, 0, 0], { name: 'frame', parts: group('conveyor', 'belt'), kids: [{ name: 'belt', at: [0, 0, 788], parts: ['conveyor.belt'] }] }, { slack: 0.004, extras: { metersPerSection: 4, barEvery: 0.5, beltTop: 0.8 } });
await write('half-robot', [-4000, 0, 800], { name: 'holder', parts: ['robot_half.jig'], kids: [{ name: 'robot', at: [0, 0, 180], parts: group('robot_half', 'jig') }] }, { slack: 0.004 });
await write('power-box', [300, 0, 0], { name: 'cabinet', parts: group('power_box', 'coil', 'status_light'), kids: [{ name: 'coil', at: [0, 0, 2130], parts: ['power_box.coil'] }, { name: 'status_light', at: [0, -425, 1690], parts: ['power_box.status_light'] }] },
  { slack: 0.004, names: { '#ff9a2e': 'coil', '#ff4b36': 'status_light' }, dim: { '#ff9a2e': 0.4 } });
await write('control-desk', [2700, 0, 0], { name: 'desk', parts: group('control_desk', 'screen', 'lever').concat('control_desk.screen_frames'), kids: [{ name: 'screen', at: [0, -170, 1330], parts: ['control_desk.screen'] }, { name: 'lever', at: [835, -240, 850], parts: ['control_desk.lever'] }] },
  { slack: 0.003, screen: '#ff9a2e', dim: { '#ff4b36': 0.6 } });
await write('walkway', [6500, 0, 0], { name: 'section', parts: group('walkway') }, { slack: 0.003, extras: { metersPerSection: 4, floor: 3 } });
await write('stairs', [8500, 0, 0], { name: 'stairs', parts: group('stairs') }, { slack: 0.003, extras: { floor: 3, length: 3.7 } });
const half = (side, x) => ({ name: 'door_' + side, at: [x * 1250, 0, 20], parts: group('factory_door.door_' + side).concat(w('factory_door', `door_${side}_stripes`, `door_${side}_patch`)) });
await write('factory-door', [18000, 0, 0], { name: 'frame', parts: w('factory_door', 'frame', 'frame_trim', 'warning_lights'), kids: [half('left', -1), half('right', 1)] }, { slack: 0.003, names: { '#ff9a2e': 'warning_lights' }, extras: { openBy: 2.35 } });
// These two hang: 0 is the wall behind the camera and the ceiling above the lamp.
await write('security-camera', [15300, -312, 3500], { name: 'bracket', parts: ['security_camera.bracket'], kids: [{ name: 'head', at: [0, -300, -60], parts: w('security_camera', 'head', 'head_trim'), kids: [{ name: 'lens', at: [0, -540, -150], parts: ['security_camera.lens'] }] }] }, { slack: 0.002, names: { '#ff4b36': 'lens' }, extras: { turnLimit: 55 } });
await write('factory-lamp', [6500, 0, 2820], { name: 'shade', parts: w('factory_lamp', 'rod', 'shade'), kids: [{ name: 'lamp', at: [0, 0, -870], parts: ['factory_lamp.lamp'] }] }, { slack: 0.002, names: { '#ffd9a0': 'lamp' } });

// ---------- The snow ----------
into('mission6');
const hunterArm = (side, x) => ({ name: 'arm_' + side, at: [x * 186, -10, 1800], parts: w('hunter', 'arm_' + side, 'claws_' + side) });
const hunterLeg = (side, x) => ({ name: 'thigh_' + side, at: [x * 120, 40, 1230], parts: ['hunter.thigh_' + side], kids: [{ name: 'shin_' + side, at: [x * 120, -190, 780], parts: ['hunter.shin_' + side], kids: [{ name: 'foot_' + side, at: [x * 120, 170, 330], parts: ['hunter.foot_' + side] }] }] });
await write('hunter', [-14500, 0, 0], { name: 'body', at: [0, 0, 1230], parts: w('hunter', 'body', 'body_trim'), kids: [
  { name: 'head', at: [0, -250, 1995], parts: w('hunter', 'head', 'jaw', 'eye_ring'), kids: [{ name: 'eye', at: [0, -580, 2015], parts: ['hunter.eye'] }] },
  hunterArm('left', 1), hunterArm('right', -1), hunterLeg('left', 1), hunterLeg('right', -1)] }, { slack: 0.001, names: { '#ff4b36': 'eye' } });
await write('antenna-tower', [-6500, 9000, 0], { name: 'tower', parts: group('antenna_tower', 'dish', 'feed', 'patch', 'top_light', 'cabinet_light'), kids: [
  { name: 'dish', at: [0, 0, 11500], parts: w('antenna_tower', 'dish_mount', 'dish', 'feed', 'feed_light', 'patch') }, { name: 'top_light', at: [0, 0, 13900], parts: ['antenna_tower.top_light'] },
  { name: 'cabinet_light', at: [210, -315, 1100], parts: ['antenna_tower.cabinet_light'] }] }, { slack: 0.006, names: { '#ff4b36': 'tower_light', '#ff9a2e': 'dish_light' } });
await write('rail-cannon', [-2300, 9000, 0], { name: 'trestles', parts: ['rail_cannon.trestles'], kids: [{ name: 'cannon', at: [0, 0, 1075], parts: group('rail_cannon', 'trestles', 'glow_rings'), kids: [{ name: 'glow_rings', at: [0, 0, 1075], parts: ['rail_cannon.glow_rings'] }] }] }, { slack: 0.003, names: { '#5cc3ff': 'glow_rings' }, dim: { '#5cc3ff': 0.6 } });
await write('sled', [500, 9000, 0], { name: 'body', parts: group('sled', 'steering', 'ski', 'headlight'), kids: [
  { name: 'steering', at: [0, -375, 842], turn: about('x', -Math.PI / 6), parts: ['sled.steering'] },
  { name: 'ski_left', at: [430, -840, 420], parts: ['sled.ski_left'] }, { name: 'ski_right', at: [-430, -840, 420], parts: ['sled.ski_right'] },
  { name: 'headlight', at: [0, -1126, 443], parts: ['sled.headlight'] }, { name: 'driver_eye', at: [0, 230, 1450] },
] }, { slack: 0.0025, names: { '#ffd9a0': 'headlight' }, extras: { steerLimit: 30 } });
for (const [file, id, x] of [['pine-young', 'pine_young', -14000], ['pine-tall', 'pine_tall', -11000], ['pine-old', 'pine_old', 18800]]) await write(file, [x, 9000, 0], { name: 'tree', parts: group(id) }, { slack: 0.01 });
// Cloth has no chipped paint.
const [paint, rust] = [LOOKS['#4f8391'], LOOKS['#9a5434']]; LOOKS['#4f8391'] = ['tent_cloth', '#5f97a6', 1, 0]; LOOKS['#9a5434'] = ['tent_patch', '#a8603d', 1, 0];
await write('tent', [5200, 9000, 0], { name: 'tent', parts: group('tent') }, { slack: 0.002 });
[LOOKS['#4f8391'], LOOKS['#9a5434']] = [paint, rust];
await write('heater', [2600, 9000, 0], { name: 'stove', parts: group('heater', 'glow'), kids: [{ name: 'glow', at: [0, -140, 345], parts: ['heater.glow'] }] }, { slack: 0.003, names: { '#ffd9a0': 'glow' } });
await write('crate', [7700, 9000, 0], { name: 'crate', parts: group('crate') }, { slack: 0.003 });
for (const [file, id, x] of [['ice-rock-small', 'rock_small', 9200], ['ice-rock-medium', 'rock_medium', 11000], ['ice-rock-large', 'rock_large', 14600]]) await write(file, [x, 9000, 0], { name: 'rock', parts: group(id) }, { slack: 0.005 });
