// Shows how hard a mission is: node tests/balance.mjs LEVEL MISSION SKILL
// LEVEL is easy, normal or hard, MISSION 1 to 6, and SKILL beginner, decent or expert (without it: all three).
// A fourth word plays only one round, for example 3, 11 or 27, so the rounds can run side by side.
// Pretend players of different skill play it, going back to the checkpoint each time they fail.
const [, , , number = '1', only, seed] = process.argv;
process.argv[3] = '';
const { part, page, openGame, browser } = await import('./harness.mjs');
const { addPlayer } = await import('./player.mjs');

await openGame();
await addPlayer();
const players = { beginner: { skill: 0.35, speed: 2.8 }, decent: { skill: 0.6, speed: 1.9 }, expert: { skill: 0.9, speed: 1.2 } };
for (const [name, how] of Object.entries(players).filter(([name]) => !only || name === only)) {
  const runs = [];
  for (const n of seed ? [Number(seed)] : [3, 11, 27]) {
    runs.push(await page.evaluate(async ({ level, how, seed, number }) => {
      game.settings.set('level', level);
      await game.startMission(game.missions[number - 1]);
      let total = 0;
      const lost = {};
      for (let tries = 0; tries < 8; tries++) {
        const run = play({ ...how, seed: seed + tries * 7 });
        total += run.t;
        if (run.screen !== 'end') { const at = 'STUCK at ' + game.mission.step.task; lost[at] = (lost[at] || 0) + 1; return { minutes: +(total / 60).toFixed(1), fails: 'stuck', lost, at: run.at }; }
        if (document.getElementById('end-stamp').textContent === 'Complete') return { minutes: +(total / 60).toFixed(1), fails: tries, lost, guarded: run.beacon, spotted: run.score.spotted, alarms: run.score.alarms, walkers: run.score.walkers, bikes: run.score.bikes, boxes: run.score.boxes, health: run.health };
        const at = game.mission.step.task || 'talking';
        lost[at] = (lost[at] || 0) + 1;
        document.getElementById('btn-retry').click();
      }
      return { minutes: +(total / 60).toFixed(1), fails: 'gave up', lost };
    }, { level: part, how, seed: n, number }));
  }
  console.log(part.padEnd(7), name.padEnd(9), runs.map((r) => JSON.stringify(r)).join('\n' + ' '.repeat(18)));
}
await browser.close();
process.exit();
