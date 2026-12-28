// Wren's gloved hands: a real hand shape with bones in every finger, made by tools/make-glove.py.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GRIPS } from '../data/grips.js';

const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const JOINTS = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const PALM_AT = new THREE.Vector3(-0.014, 0.004, 0.004);   // the middle of the palm in the file. A pose says where this goes.
const turn = new THREE.Quaternion(), angles = new THREE.Euler();

let loading = null;
function load() {
  const picture = (name, color) => {
    const map = new THREE.TextureLoader().load(`assets/hands/${name}.jpg`);
    map.flipY = false;                               // the way .glb files count
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    if (color) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  };
  const glove = new THREE.MeshStandardMaterial({ map: picture('glove-color', true), normalMap: picture('glove-bumps'), roughnessMap: picture('glove-rough') });
  const sleeve = new THREE.MeshStandardMaterial({ map: picture('sleeve-color', true), normalMap: picture('sleeve-bumps'), roughness: 0.95, side: THREE.DoubleSide });
  return new GLTFLoader().loadAsync('assets/hands/glove.glb').then(({ scene }) => {
    scene.getObjectByName('glove').material = glove;
    scene.getObjectByName('sleeve').material = sleeve;
    return scene;
  }, () => null);                                    // without the file the gun floats, but the game goes on
}

// Makes one hand. The palm faces up (+y) and the fingers point toward +x for the left hand. The right
// hand is its mirror image. The arm is separate, so it can keep pointing at the shoulder.
export function makeHand(side) {
  const whole = new THREE.Group(), model = new THREE.Group(), arm = new THREE.Group();
  const flip = side === 'left' ? 1 : -1;
  const limb = new THREE.Group();
  model.scale.x = limb.scale.x = flip;
  whole.add(model, arm);
  arm.add(limb);
  whole.arm = arm;
  // An arm in line with the hand. js/gun-model.js bends the wrist from here.
  whole.armLine = new THREE.Vector3(-flip, 0, 0);
  whole.armHome = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -flip * Math.PI / 2);
  arm.quaternion.copy(whole.armHome);
  let joints = null, from = GRIPS.open, to = GRIPS.open, mix = 1, closed = 1;

  // Bends every finger. A grip lists, for each finger: sideways, then how far each joint is bent.
  const bend = () => {
    if (!joints) return;
    joints.forEach((finger, f) => finger.forEach(({ bone, rest }, j) => {
      const at = (grip) => (j ? grip[f][j + 1] : grip[f][1]) || 0, aside = (grip) => (j ? 0 : grip[f][0]);
      const blend = (value) => { const held = value(from) + (value(to) - value(from)) * mix, open = value(GRIPS.open); return open + (held - open) * closed; };
      bone.quaternion.copy(rest).multiply(turn.setFromEuler(angles.set(-blend(at), blend(aside), 0, 'YXZ')));
    }));
  };
  // closed: 0 is a flat open hand, 1 holds on
  whole.close = (amount) => { closed = amount; bend(); };
  // Which way to hold on, or something between two of them
  whole.hold = (a, b = a, share = 1) => { from = GRIPS[a] || GRIPS.hold; to = GRIPS[b] || GRIPS.hold; mix = share; };
  whole.bend = (grip) => { from = to = grip; closed = 1; bend(); };    // for tools/fit-hands.mjs

  loading ??= load();
  loading.then((file) => {
    if (!file) return;
    const copy = clone(file), glove = copy.getObjectByName('glove'), bone = (name) => copy.getObjectByName(name);
    // The file: fingers point to -y and the palm to +x. Here: fingers to +x and the palm up.
    copy.rotation.z = Math.PI / 2;
    copy.position.copy(PALM_AT).applyEuler(copy.rotation).negate();
    model.add(copy);
    glove.frustumCulled = false;
    copy.updateMatrixWorld(true);
    // Every bone follows the one before it.
    joints = FINGERS.map((name) => {
      const chain = JOINTS.map((joint) => bone(`${name}-${joint}`)).filter(Boolean);
      for (let i = chain.length - 1; i > 0; i--) chain[i - 1].attach(chain[i]);
      return chain.slice(name === 'thumb' ? 0 : 1, -1).map((b) => ({ bone: b, rest: b.quaternion.clone() }));
    });
    // The wrist and the sleeve belong to the arm.
    const wrist = bone('wrist'), sleeve = bone('sleeve');
    arm.position.copy(wrist.position).applyEuler(copy.rotation).add(copy.position);
    arm.position.x *= flip;
    wrist.quaternion.premultiply(copy.quaternion).premultiply(copy.quaternion);
    wrist.position.set(0, 0, 0);
    whole.joints = joints;                           // for tools/fit-hands.mjs
    limb.add(sleeve, wrist);
    sleeve.position.y = 0.004;
    bend();
    whole.ready = true;
  });
  return whole;
}
