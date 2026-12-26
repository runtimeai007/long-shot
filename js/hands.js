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
  // Four fingers: each has one part going out and one curling up and over.
  for (let i = 0; i < 4; i++) {
    const z = -0.036 + i * 0.0205, long = [0.024, 0.029, 0.028, 0.021][i];
    add(bone(0.0098, 0.026), glove, 0.034, -0.004, z, 0, 0, -0.75);
    add(bone(0.0092, long), glove, 0.043, 0.022, z, 0, 0, 0.12);
    add(bone(0.0085, 0.012), glove, 0.036, 0.045, z, 0, 0, 0.75);
  }
  // Thumb on the other side
  add(bone(0.0115, 0.026), glove, -0.034, 0.002, -0.004, -0.35, 0, 0.6);
  add(bone(0.0102, 0.024), glove, -0.043, 0.026, -0.018, -0.45, 0, -0.1);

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

  hand.scale.x = side === 'left' ? 1 : -1;
  if (side === 'right') hand.traverse((m) => { if (m.material) m.material.side = THREE.DoubleSide; });
  return whole;
}
