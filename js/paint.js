// Pictures drawn by code for the guns: wood grain, scratched metal and woven cloth, in any color.
import * as THREE from 'three';

function picture(base, strokes) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 128);
  strokes(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

const DRAW = {
  wood(ctx) {
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = i % 3 ? `rgba(38,18,8,${0.12 + Math.random() * 0.25})` : `rgba(210,150,95,${0.08 + Math.random() * 0.16})`;
      ctx.lineWidth = 0.6 + Math.random() * 2;
      const y = Math.random() * 128, bend = (Math.random() - 0.5) * 12;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(170, y + bend, 340, y - bend, 512, y); ctx.stroke();
    }
  },
  metal(ctx) {
    for (let i = 0; i < 120; i++) {
      ctx.strokeStyle = Math.random() > 0.35 ? `rgba(175,185,195,${Math.random() * 0.3})` : `rgba(110,65,35,${Math.random() * 0.4})`;
      ctx.lineWidth = 0.5 + Math.random();
      const x = Math.random() * 512, y = Math.random() * 128, long = 4 + Math.random() * 34;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + long, y + (Math.random() - 0.5) * 8); ctx.stroke();
    }
  },
  cloth(ctx) {
    for (let x = 0; x < 512; x += 4) { ctx.fillStyle = `rgba(30,22,15,${0.08 + Math.random() * 0.18})`; ctx.fillRect(x, 0, 2, 128); }
    for (let y = 0; y < 128; y += 4) { ctx.fillStyle = `rgba(235,225,200,${Math.random() * 0.16})`; ctx.fillRect(0, y, 512, 2); }
  },
};

// Each picture is made once and kept, so trying colors at the workbench is quick.
const made = new Map();
export function paint(kind, color) {
  const key = kind + color;
  if (!made.has(key)) made.set(key, picture(color, DRAW[kind]));
  return made.get(key);
}
