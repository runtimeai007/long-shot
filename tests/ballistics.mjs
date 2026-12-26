// Checks the bullet math on its own, without a browser: node tests/ballistics.mjs
import { readFileSync } from 'node:fs';
const load = (file) => import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../' + file, import.meta.url))));
const { fly, zeroAngle } = await load('js/ballistics.js');
const { WEAPONS } = await load('data/weapons.js');
const gun = WEAPONS.surveyor;
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log((ok ? 'pass  ' : 'FAIL  ') + name + (ok ? '' : '  ' + JSON.stringify(extra))); };

const at = (d, wind) => fly(gun, d, zeroAngle(gun, 100), wind);
check('bullet meets the crosshair at every zero', [100, 300, 500, 800].every((d) => Math.abs(fly(gun, d, zeroAngle(gun, d)).height) < 0.001));
check('bullet drops more with distance', at(200).height < 0 && at(400).height < at(200).height * 3);
check('no wind means no drift', at(500).side === 0);
check('wind from the left pushes right, and the opposite', at(500, { x: 0, z: 4 }).side > 0.2 && at(500, { x: 0, z: -4 }).side < -0.2);
check('stronger wind pushes farther', at(500, { x: 0, z: 6 }).side > at(500, { x: 0, z: 3 }).side * 1.9);
const fine = fly(gun, 800, 0, { x: 0, z: 4 }, 1 / 2400), normal = fly(gun, 800, 0, { x: 0, z: 4 });
check('game steps match very fine steps within 3 cm at 800 m', Math.hypot(fine.height - normal.height, fine.side - normal.side) < 0.03, [fine, normal]);
console.log('ballistics: ' + (failed ? `${failed} failed` : 'all checks passed'));
process.exit(failed ? 1 : 0);
