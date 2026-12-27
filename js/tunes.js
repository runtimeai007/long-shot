// The menu tunes. Each one writes one bar (four beats) at a time, forever.
//
// speed  beats per minute
// bar    band: the instruments in js/music.js. n: which bar this is. at(beats): when that beat is, in seconds.
//
// Notes are piano key numbers: 60 is middle C, and 12 more is the same note one step higher.

const any = (list) => list[Math.floor(Math.random() * list.length)];

export const TUNES = {
  // Slow and wide: looking out over the moon at sunrise
  sky: {
    label: 'Big sky', speed: 66,
    bar(band, n, at, start, beat) {
      const chord = [
        { low: 38, keys: [57, 62, 64, 69] },         // D minor, open
        { low: 34, keys: [58, 62, 65, 69] },         // B flat
        { low: 41, keys: [57, 60, 65, 67] },         // F
        { low: 36, keys: [55, 60, 62, 67] },         // C
      ][Math.floor(n / 2) % 4];
      if (n % 2 === 0) {
        band.pad(chord.keys, start, beat * 8, 0.19, n % 16 < 8 ? 1900 : 3200);
        band.bass(chord.low, start, beat * 7.6, 0.2);
        if (n >= 8) band.boom(start, 0.3);
      }
      // One small song, played on bells. The second half climbs higher.
      const song = [
        [[0, 69], [1.5, 72], [3, 74]], [[1, 69]],
        [[0, 70], [1.5, 74], [3, 77]], [[1, 74]],
        [[0, 72], [1.5, 77], [3, 81]], [[0.5, 79], [2, 77]],
        [[0, 76], [2, 74]], [[1, 72], [3, 67]],
      ][n % 8];
      if (n >= 2) for (const [when, key] of song) band.bell(key, at(when), 0.17, when / 4 - 0.35);
      if (n >= 16 && n % 16 < 8) for (const [when, key] of song) if (when % 1 === 0) band.lead(key - 12, at(when), beat * 1.8, 0.07);
    },
  },

  // Quiet and tense: lying still and waiting for something to move
  watch: {
    label: 'Night watch', speed: 88,
    bar(band, n, at, start, beat) {
      const part = Math.floor(n / 2) % 4, root = [40, 40, 36, 35][part], round = Math.floor(n / 8);
      // A low motor that slowly opens and closes
      const open = 520 + 1500 * (0.5 - 0.5 * Math.cos((n / 8) * Math.PI));
      [0, 0, 12, 0, 0, 7, 0, n % 2 ? 10 : 12].forEach((up, i) => band.synth(root + up, at(i / 2), beat * 0.42, i % 4 ? 0.16 : 0.22, open * (i % 4 ? 0.8 : 1.3), 0.1, i % 2 ? 0.15 : -0.15));
      // A heartbeat
      band.kick(start, 0.5);
      band.kick(at(0.5), 0.26);
      if (round > 0) for (let i = 0; i < 16; i++) band.hat(at(i / 4), i % 4 === 2 ? 0.2 : 0.08 + Math.random() * 0.05, i % 2 ? 0.45 : -0.45);
      if (n % 2 === 0) band.pad([[52, 59, 66], [52, 59, 67], [52, 60, 66], [51, 59, 66]][part], start, beat * 8, 0.12, 1700);
      if (round > 0 && n % 4 === 1) { band.bell(78, at(1), 0.16, 0.5); band.bell(79, at(2), 0.12, 0.6); }
      if (round > 0 && n % 4 === 3) { band.bell(71, at(1), 0.16, -0.5); band.bell(any([74, 76]), at(2.5), 0.12, -0.3); }
      if (n % 8 === 0) band.boom(start, 0.6);
      if (n % 8 === 7) { band.boom(at(2.5), 0.28); band.boom(at(3), 0.36); band.boom(at(3.5), 0.45); }
    },
  },

  // A beat to pack your bag to
  gear: {
    label: 'Gear up', speed: 104,
    bar(band, n, at, start, beat) {
      const { low, keys } = [
        { low: 33, keys: [57, 60, 64, 69] },         // A minor
        { low: 29, keys: [57, 60, 65, 69] },         // F
        { low: 36, keys: [55, 60, 64, 67] },         // C
        { low: 31, keys: [55, 59, 62, 67] },         // G
      ][n % 4];
      const time = n % 24, drums = time >= 4, song = time >= 8, rest = time >= 20;
      // Quick notes running up and down the chord
      [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2].forEach((i, step) =>
        band.synth(keys[i] + (step % 8 === 7 ? 12 : 0), at(step / 4), beat * 0.24, step % 4 ? 0.1 : 0.14, 1500 + Math.min(time, 12) * 260, 0.3, step % 2 ? 0.4 : -0.4));
      if (!rest) [[0, 0.7], [0.75, 0.7], [1.5, 0.4], [2, 0.9], [3, 0.4], [3.5, 0.4]].forEach(([when, long]) => band.bass(low + (when === 3.5 ? 12 : 0), at(when), beat * long, 0.17));
      if (time % 4 === 0) band.pad(keys, start, beat * 4, 0.12, 2600);
      if (drums && !rest) {
        for (const when of [0, 1.5, 2]) band.kick(at(when), 0.46);
        for (const when of [1, 3]) band.snap(at(when), 0.4);
        for (let i = 0; i < 8; i++) band.hat(at(i / 2), i % 2 ? 0.36 : 0.18);
        if (time % 4 === 3) for (const when of [3.5, 3.75]) band.snap(at(when), 0.24);
      }
      if (time === 4 || time === 8) band.boom(start, 0.5);
      // The tune on top
      if (song && !rest) {
        const line = [
          [[0, 1.4, 76], [1.5, 0.5, 74], [2, 1.9, 72]], [[0, 1.4, 69], [1.5, 0.5, 72], [2, 1.9, 74]],
          [[0, 2.4, 76], [2.5, 0.5, 79], [3, 0.9, 76]], [[0, 1.9, 74], [2, 1.8, 71]],
          [[0, 1.4, 76], [1.5, 0.5, 79], [2, 1.9, 81]], [[0, 1.4, 79], [1.5, 0.5, 76], [2, 1.9, 77]],
          [[0, 2.4, 76], [2.5, 0.5, 74], [3, 0.9, 72]], [[0, 3.4, 74]],
        ][(time - 8) % 8];
        line.forEach(([when, long, key], i) => band.lead(key, at(when), beat * long, 0.17, i ? line[i - 1][2] : key));
      }
    },
  },
};
