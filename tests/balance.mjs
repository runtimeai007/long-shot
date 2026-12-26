// Shows how hard Mission 1 is: node tests/balance.mjs LEVEL (easy, normal or hard)
// Pretend players of different skill play it, going back to the checkpoint each time they fail.
import { part, page, openGame, browser } from './harness.mjs';
import { addPlayer } from './player.mjs';

await openGame();
await addPlayer();
const players = { beginner: { skill: 0.35, speed: 2.8 }, decent: { skill: 0.6, speed: 1.9 }, expert: { skill: 0.9, speed: 1.2 } };
for (const [name, how] of Object.entries(players)) {
  const runs = [];
  for (const seed of [3, 11, 27]) {
    runs.push(await page.evaluate(({ level, how, seed }) => {
      game.settings.set('level', level);
      game.startMission(game.missions[0]);
      let total = 0;
      const lost = {};
      for (let tries = 0; tries < 8; tries++) {
        const run = play({ ...how, seed: seed + tries * 7 });
        total += run.t;
        if (document.getElementById('end-stamp').textContent === 'Complete') return { minutes: +(total / 60).toFixed(1), fails: tries, lost, beacon: run.beacon, health: run.health };
        const at = game.mission.step.task || 'talking';
        lost[at] = (lost[at] || 0) + 1;
        document.getElementById('btn-retry').click();
      }
      return { minutes: +(total / 60).toFixed(1), fails: 'gave up', lost };
    }, { level: part, how, seed }));
  }
  console.log(part.padEnd(7), name.padEnd(9), runs.map((r) => JSON.stringify(r)).join('\n' + ' '.repeat(18)));
}
await browser.close();
process.exit();
