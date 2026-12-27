// The two scopes that can be bought. Both are built from simple round shapes, in meters.
import * as THREE from 'three';

// parts: [radius at the back, radius at the front, start, end], along the barrel. Minus is forward.
const SHAPES = {
  quick: { up: 0.066, tube: [[0.021, 0.019, 0.17, 0.145], [0.015, 0.015, 0.145, 0.09], [0.015, 0.027, 0.09, 0.06], [0.027, 0.028, 0.06, 0.01]],
    turret: 0.118, mounts: [0.13, 0.08], front: 0.01, lens: 0.0245 },
  long: { up: 0.076, tube: [[0.026, 0.024, 0.3, 0.255], [0.0165, 0.0165, 0.255, 0.02], [0.0165, 0.034, 0.02, -0.06], [0.034, 0.034, -0.06, -0.13], [0.037, 0.037, -0.13, -0.215]],
    turret: 0.13, mounts: [0.2, 0.05], front: -0.21, lens: 0.031 },
};

export function makeScope(kind, metal) {
  const { up, tube, turret, mounts, front, lens } = SHAPES[kind], group = new THREE.Group();
  const add = (shape, look, x, y, z) => { const mesh = new THREE.Mesh(shape, look); mesh.position.set(x, y, z); group.add(mesh); return mesh; };
  const round = (back, ahead, from, to) => new THREE.CylinderGeometry(ahead, back, from - to, 20, 1, true).rotateX(-Math.PI / 2);
  const inside = new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 1, side: THREE.BackSide });
  const glass = new THREE.MeshStandardMaterial({ color: 0x15324a, roughness: 0.05, metalness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.45 });

  for (const [back, ahead, from, to] of tube) {
    add(round(back, ahead, from, to), metal, 0, up, (from + to) / 2);
    add(round(back, ahead, from, to), inside, 0, up, (from + to) / 2);
  }
  add(new THREE.CircleGeometry(tube[0][0] * 0.92, 20), glass, 0, up, tube[0][2] - 0.006);
  add(new THREE.CircleGeometry(lens, 24).rotateY(Math.PI), glass, 0, up, front + 0.012);
  add(new THREE.TorusGeometry(lens + 0.003, 0.0022, 8, 24), steel, 0, up, front);
  // Turning knobs on the top and the right side
  add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.018, 14), metal, 0, up + 0.022, turret);
  add(new THREE.CylinderGeometry(0.0095, 0.0095, 0.018, 14).rotateZ(Math.PI / 2), metal, 0.022, up, turret);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.003, 14), steel, 0, up + 0.0325, turret);
  for (const z of mounts) {
    add(new THREE.TorusGeometry(0.0175, 0.0035, 8, 20), steel, 0, up, z);
    add(new THREE.BoxGeometry(0.014, up - 0.036, 0.014), metal, 0, (up + 0.012) / 2, z);
  }
  group.position.z = kind === 'long' ? -0.085 : 0;
  return group;
}
