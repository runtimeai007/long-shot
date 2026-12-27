// Wren's gloved hands, built from simple rounded shapes.
import * as THREE from 'three';

// Makes one hand. The palm faces up (+y) and fingers wrap over toward +x for the left hand.
// The right hand is a mirror image. The arm is separate, so it can keep pointing at the shoulder.
export function makeHand(side) {
  const glove = new THREE.MeshStandardMaterial({ color: 0x2f353b, roughness: 0.9 });
  const pad = new THREE.MeshStandardMaterial({ color: 0x4a4137, roughness: 1 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x7d8790, roughness: 1 });
  const whole = new THREE.Group(), hand = new THREE.Group();
  whole.add(hand);
  const add = (shape, look, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(shape, look);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    hand.add(mesh);
    return mesh;
  };
  const bone = (radius, length) => new THREE.CapsuleGeometry(radius, length, 3, 8);

  const palm = add(new THREE.SphereGeometry(1, 14, 10), glove, 0, -0.012, 0.004);
  palm.scale.set(0.038, 0.02, 0.05);
  add(new THREE.BoxGeometry(0.05, 0.008, 0.03), pad, -0.004, -0.031, 0.002, 0, 0, 0.06);
  // Four fingers and a thumb. Each has two joints, so the hand can open and close.
  const joints = [];
  const joint = (parent, x, y, z, open) => {
    const at = new THREE.Group();
    at.position.set(x, y, z);
    parent.add(at);
    joints.push([at, open]);
    return at;
  };
  const piece = (parent, shape, x, y, z, rx, rz) => {
    const mesh = new THREE.Mesh(shape, glove);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    parent.add(mesh);
  };
  for (let i = 0; i < 4; i++) {
    const long = [0.024, 0.029, 0.028, 0.021][i];
    const knuckle = joint(hand, 0.024, -0.012, -0.036 + i * 0.0205, -0.75 - i * 0.06), middle = joint(knuckle, 0.02, 0.018, 0, -0.85);
    piece(knuckle, bone(0.0098, 0.026), 0.01, 0.008, 0, 0, -0.75);
    piece(middle, bone(0.0092, long), -0.001, 0.016, 0, 0, 0.12);
    piece(middle, bone(0.0085, 0.012), -0.008, 0.039, 0, 0, 0.75);
  }
  const base = joint(hand, -0.026, -0.008, 0.002, 0.7), tip = joint(base, -0.016, 0.022, -0.014, 0.5);
  piece(base, bone(0.0115, 0.026), -0.008, 0.01, -0.006, -0.35, 0.6);
  piece(tip, bone(0.0102, 0.024), -0.001, 0.012, -0.006, -0.45, -0.1);

  const arm = new THREE.Group();
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.035, 14), pad);
  cuff.position.y = -0.055;
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.055, 0.42, 14), sleeve);
  cloth.position.y = -0.27;
  const wrist = new THREE.Mesh(bone(0.026, 0.03), glove);
  wrist.position.y = -0.03;
  arm.add(wrist, cuff, cloth);
  arm.position.set(0, -0.014, 0.026);
  whole.add(arm);
  whole.arm = arm;
  // closed: 0 is a flat open hand, 1 holds on
  whole.close = (closed) => { for (const [at, open] of joints) at.rotation.z = open * (1 - closed); };

  hand.scale.x = side === 'left' ? 1 : -1;
  if (side === 'right') hand.traverse((m) => { if (m.material) m.material.side = THREE.DoubleSide; });
  return whole;
}
