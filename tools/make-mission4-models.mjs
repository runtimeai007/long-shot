// Makes the Mission 4 models in assets/mission4 from the 3D design "Mission 4 set".
//
// It needs:
// - set.json, the design's shapes, colors and places. The 3D Builds design writes it with its export command.
// - the same npm packages as make-mission3-models.mjs, installed OUTSIDE this repository:
//   npm install @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//
// Run it with: node tools/make-mission4-models.mjs SET.JSON FOLDER-WITH-NODE_MODULES
import { about, group, into, rolling, times, w, wave, write } from './model-kit.mjs';

into('mission4');

// ---------- Buggy ----------
// The steering wheel turns about its own y, which leans back toward the driver.
await write('buggy', [-4600, -1200, 0], { name: 'body', parts: group('buggy', 'wheel', 'knuckle', 'steering_wheel'), kids: [
  { name: 'steering_wheel', at: [280, -200, 1010], turn: about('x', (28 - 90) * Math.PI / 180), parts: ['buggy.steering_wheel'] },
  { name: 'steer_left', at: [770, -1250, 450], parts: ['buggy.knuckle_left'], kids: [{ name: 'wheel_front_left', at: [820, -1250, 450], parts: group('buggy.wheel_front_left') }] },
  { name: 'steer_right', at: [-770, -1250, 450], parts: ['buggy.knuckle_right'], kids: [{ name: 'wheel_front_right', at: [-820, -1250, 450], parts: group('buggy.wheel_front_right') }] },
  { name: 'wheel_rear_left', at: [820, 1250, 450], share: 'wheel_front_left' }, { name: 'wheel_rear_right', at: [-820, 1250, 450], share: 'wheel_front_right' },
  { name: 'wheel_spare', at: [0, 1745, 1285], turn: about('y', Math.PI / 2), share: 'wheel_front_left' },
  { name: 'driver_eye', at: [280, 360, 1440] }, { name: 'pip_seat', at: [-290, 230, 690] },
] }, { slack: 0.005, dust: 0.8, dim: { '#ff9a2e': 0.2 }, extras: { wheelRadius: 0.45, steerLimit: 27 } });

// ---------- Robot motorbike ----------
// The fork turns about its own y, which leans like the neck of a real bike.
const lean = -Math.atan2(0.23, 0.973);
await write('robot-bike', [-1900, -2600, 0], { name: 'body', parts: group('bike', 'wheel', 'fork', 'head', 'mask', 'eyes'), kids: [
  { name: 'steer', at: [0, -440, 960], turn: about('x', lean), parts: ['bike.fork'], kids: [
    { name: 'head', at: [0, -440, 960], turn: about('x', lean), parts: w('bike', 'head', 'mask'), kids: [{ name: 'eyes', at: [0, -750, 985], parts: ['bike.eyes'] }] },
    { name: 'wheel_front', at: [0, -820, 380], parts: group('bike.wheel_front') }] },
  { name: 'wheel_rear', at: [0, 780, 380], share: 'wheel_front' },
] }, { slack: 0.004, dust: 0.6, extras: { wheelRadius: 0.38, steerLimit: 30 } });

// ---------- Pip ----------
function pipClips() {
  const S = (p) => Math.sin(2 * Math.PI * p), ease = (t) => t * t * (3 - 2 * t);
  const blink = (seconds, when) => ['eye_left', 'eye_right'].map((node) => ({ node, path: 'scale', ...wave(Math.round(seconds * 20), seconds, (p) => [1, when.some((b) => Math.abs(p * seconds - b) < 0.06) ? 0.08 : 1, 1]) }));
  // Looks around, moves his arms a little and blinks
  const idle = [{ node: 'head', path: 'rotation', ...wave(40, 4, (p) => times(about('y', 0.35 * S(p)), about('z', 0.06 * S(2 * p)))) },
    { node: 'arm_left', path: 'rotation', ...wave(40, 4, (p) => about('x', 0.12 * S(p * 2))) }, { node: 'arm_right', path: 'rotation', ...wave(40, 4, (p) => about('x', -0.12 * S(p * 2))) }, ...blink(4, [1.2, 3.1])];
  // Lifts one arm out to the side and waves, with his head tilted away from it. Higher than this the hand would touch his ear.
  const up = (p) => ease(Math.min(1, p / 0.15, (1 - p) / 0.15));
  const hello = [{ node: 'arm_right', path: 'rotation', ...wave(48, 2.4, (p) => about('z', -up(p) * (1.72 + 0.3 * S(p * 2.4 * 2)))) },
    { node: 'arm_left', path: 'rotation', ...wave(48, 2.4, (p) => about('z', 0.35 * up(p))) }, { node: 'head', path: 'rotation', ...wave(48, 2.4, (p) => about('z', -0.14 * up(p))) }, ...blink(2.4, [1.5])];
  // Two steps. He waddles from side to side.
  const swing = (size) => ({ path: 'rotation', ...wave(16, 0.6, (p) => about('x', size * S(p))) }), rock = (size) => ({ path: 'rotation', ...wave(16, 0.6, (p) => about('z', size * Math.cos(2 * Math.PI * p))) });
  const walk = [{ node: 'leg_left', ...swing(-0.5) }, { node: 'leg_right', ...swing(0.5) }, { node: 'arm_left', ...swing(0.5) }, { node: 'arm_right', ...swing(-0.5) }, { node: 'body', ...rock(0.09) }, { node: 'head', ...rock(-0.06) }];
  return [{ name: 'Idle', tracks: idle }, { name: 'Wave', tracks: hello }, { name: 'Walk', tracks: walk }];
}
const limbs = (side, x) => [{ name: 'arm_' + side, at: [x * 158, 0, 268], parts: w('pip', 'arm_' + side, 'hand_' + side) }, { name: 'leg_' + side, at: [x * 62, 0, 118], parts: w('pip', 'leg_' + side, 'foot_' + side) }];
await write('pip', [2500, -2600, 0], { name: 'body', parts: w('pip', 'body', 'chest_light', 'scarf', 'body_joints'), kids: [
  { name: 'head', at: [0, 0, 345], parts: w('pip', 'joints', 'head', 'visor', 'smile', 'head_trim', 'antenna', 'antenna_light'), kids: [
    { name: 'eye_left', at: [68, -175, 486], parts: ['pip.eye_left'] }, { name: 'eye_right', at: [-68, -175, 486], parts: ['pip.eye_right'] }] },
  ...limbs('left', 1), ...limbs('right', -1),
] }, { slack: 0.0012, clips: pipClips, names: { '#f0b93a': 'body_color', '#5cc3ff': 'eye_color', '#c8622a': 'scarf_color' } });

// ---------- The mine ----------
await write('tunnel', [0, 2500, 0], { name: 'entrance', parts: group('tunnel', 'dark'), kids: [{ name: 'dark_wall', parts: ['tunnel.dark'] }] }, { slack: 0.003, dust: 1.2 });
await write('water-pump', [6900, 300, 0], { name: 'machine', parts: group('pump', 'flywheel', 'valve_wheel', 'light'), kids: [
  { name: 'flywheel', at: [1150, -640, 880], parts: ['pump.flywheel'] }, { name: 'valve_wheel', at: [-700, -40, 1940], parts: ['pump.valve_wheel'] }, { name: 'status_light', at: [-1430, -700, 1500], parts: ['pump.light'] },
] }, { slack: 0.006, dust: 0.9, names: { '#ff4b36': 'status_light' }, clips: () => rolling('Run', 'flywheel', 1.4) });
await write('giant-drill', [-9000, 600, 0], { name: 'machine', parts: group('rig', 'cone', 'teeth'), kids: [{ name: 'cone', at: [0, -2780, 1560], parts: w('rig', 'cone', 'teeth') }] }, { slack: 0.008, dust: 1.4, clips: () => rolling('Drill', 'cone', 2.5) });
await write('mine-cart', [0, -300, 170], { name: 'cart', parts: w('cart', 'frame', 'tub'), kids: [{ name: 'ore', parts: w('cart', 'ore', 'crystals') },
  { name: 'axle_front', at: [0, -380, 170], parts: ['cart.axle_front'] }, { name: 'axle_rear', at: [0, 380, 170], share: 'axle_front' }] }, { slack: 0.003, dust: 0.5, extras: { wheelRadius: 0.17 } });
await write('rails', [0, -2500, 0], { name: 'section', parts: group('rails_a') }, { slack: 0.001, extras: { metersPerSection: 3, railTop: 0.17 } });
await write('barrel-blue', [3500, -1500, 0], { name: 'barrel', parts: ['barrel_blue'] }, { slack: 0.003, dust: 0.5 });
await write('barrel-rust', [4200, -1250, 0], { name: 'barrel', parts: ['barrel_rust'] }, { slack: 0.003, dust: 0.5 });
await write('beam', [6900, -2600, 0], { name: 'beam', parts: group('beam_a') });
await write('roof-support', [11200, 600, 0], { name: 'support', parts: group('support') }, { dust: 0.8 });
await write('lantern', [4500, -3000, 0], { name: 'lantern', parts: group('lantern') }, { slack: 0.0015 });
await write('work-light', [3500, -3000, 0], { name: 'stand', parts: group('light') }, { slack: 0.002 });
