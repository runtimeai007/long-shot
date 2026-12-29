"""Makes the music of The Leap (assets/music): the roof run, the edge, the drop and the ending. Players do not need this file.

    python tools/make-leap-music.py [run edge drop end]

Needs ffmpeg, and: pip install numpy scipy
Every sound is worked out here from nothing, and the tune was written for this game. No samples, no recordings.
All four parts have the same speed and key (84 beats per minute, D minor), so they fit together:
  run   loops while Wren runs over the roof
  edge  loops, very quiet, while she looks down
  drop  starts when she jumps. The big hit comes HIT seconds later, when she flips. It stops just before the water.
  end   starts when she is safe: two quiet bars while they talk, and then the big melody, slow, while the camera flies away.
"""
import subprocess
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

RATE = 44100
BEAT = 60 / 84
BAR = BEAT * 4
HIT = 1.5                        # the same as the start of the flip in data/roof.js
EXTRA = 0.25                     # a loop has this much more on both sides, so its ends never click. js/score.js knows it
OUT = Path(__file__).resolve().parent.parent / "assets" / "music"
rng = np.random.default_rng(12)

NOTES = {"C": 0, "C#": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "Bb": 10, "B": 11}


def hz(name):
    return 440 * 2 ** ((NOTES[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


def times(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def low(x, f, order=2):
    return sosfilt(butter(order, min(f, 20000), "low", fs=RATE, output="sos"), x, axis=0)


def high(x, f, order=2):
    return sosfilt(butter(order, f, "high", fs=RATE, output="sos"), x, axis=0)


def band(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], "band", fs=RATE, output="sos"), x, axis=0)


def sweep(x, start, end, curve=1.0, steps=24):
    """A low pass that opens or closes: slides from one filtered copy to the next."""
    cuts = start * (end / start) ** (np.linspace(0, 1, steps) ** curve)
    where = np.linspace(0, steps - 1, len(x))
    out = np.zeros_like(x)
    for i, f in enumerate(cuts):
        share = np.clip(1 - np.abs(where - i), 0, 1)
        out += low(x, f) * (share if x.ndim == 1 else share[:, None])
    return out


def shape(n, rise, fall, hold=1.0, sink=0.0):
    """Louder in "rise" seconds, sinks to "hold", and fades in the last "fall" seconds."""
    t = np.arange(n) / RATE
    env = np.minimum(1, t / max(rise, 1e-4))
    if sink:
        env *= hold + (1 - hold) * np.exp(-np.maximum(0, t - rise) / sink)
    return env * np.clip((n / RATE - t) / max(fall, 1e-4), 0, 1) ** 1.5


def saw(pitch, n):
    """A saw wave without harsh false tones. pitch: one number, or one for each moment"""
    step = np.broadcast_to(np.asarray(pitch, float) / RATE, (n,))
    phase = (np.cumsum(step) + rng.random()) % 1
    out = 2 * phase - 1
    for near, sign in ((phase < step, 1), (phase > 1 - step, -1)):
        k = phase[near] / step[near] if sign == 1 else (phase[near] - 1) / step[near]
        out[near] -= (2 * k - k * k - 1) if sign == 1 else (k * k + 2 * k + 1)
    return out


def wide(pitch, seconds, voices=7, spread=14, shake=0.0):
    """Many saws at once, a bit out of tune, spread from left to right"""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros((n, 2))
    for i in range(voices):
        off = (i / (voices - 1) * 2 - 1) if voices > 1 else 0
        tune = off * spread + shake * np.sin(2 * np.pi * (4.7 + rng.random()) * t + rng.random() * 6) * np.minimum(1, t / 0.5)
        side = 0.5 + 0.42 * off * (1 if i % 2 else -1)
        out += saw(pitch * 2 ** (tune / 1200), n)[:, None] * [np.sqrt(1 - side), np.sqrt(side)]
    return out / np.sqrt(voices)


def tail(x, seconds, loud, dull=5000):
    """A big hall behind it"""
    n = int(seconds * RATE)
    room = rng.normal(0, 1, (n, 2)) * np.exp(-6.2 * np.arange(n) / n)[:, None]
    room = high(low(room, dull, 1), 180)
    room[: int(0.018 * RATE)] = 0
    room /= np.sqrt((room ** 2).sum(0))
    wet = np.stack([fftconvolve(x[:, c], room[:, c]) for c in (0, 1)], 1)
    out = np.zeros((len(wet), 2))
    out[: len(x)] = x
    return out + wet * loud


class Track:
    """One group of instruments. put() lays a sound down at a beat."""

    def __init__(self, seconds):
        self.data = np.zeros((int((seconds + 6) * RATE), 2))

    def put(self, sound, at, loud=1.0, pan=0.0):
        if sound.ndim == 1:
            sound = sound[:, None] * [np.sqrt((1 - pan) / 2) * 1.414, np.sqrt((1 + pan) / 2) * 1.414]
        i = int(round(at * RATE))
        if i < 0:
            sound, i = sound[-i:], 0
        n = min(len(sound), len(self.data) - i)
        self.data[i : i + n] += sound[:n] * loud


# ---------- Instruments ----------
def kick(heavy=1.0):
    t = times(0.5)
    body = np.sin(2 * np.pi * (46 * t + 26 * 0.045 * (1 - np.exp(-t / 0.045)) * 4)) * np.exp(-t / (0.13 * heavy))
    return np.tanh((body * 1.9 + high(rng.normal(0, 1, len(t)), 2500) * np.exp(-t / 0.004) * 0.35)) * shape(len(t), 0.001, 0.05)


def clap(big=1.0):
    t = times(0.45)
    noise = rng.normal(0, 1, (len(t), 2))
    env = sum(np.where(t >= d, np.exp(-(t - d) / 0.011), 0) for d in (0, 0.011, 0.023)) * 0.5 + np.exp(-t / (0.1 * big)) * 0.75
    crack = band(noise, 900, 6500) * env[:, None]
    tone = (np.sin(2 * np.pi * (188 * t + 5 * (1 - np.exp(-t / 0.02)))) * np.exp(-t / 0.07))[:, None]
    return np.tanh((crack * 1.5 + tone * 0.9) * 1.3)


def hat(long=0.035):
    t = times(long * 5)
    return high(rng.normal(0, 1, len(t)), 7800, 4) * np.exp(-t / long)


def crash(seconds=3.0):
    t = times(seconds)
    metal = sum(np.sign(np.sin(2 * np.pi * f * t + f)) for f in (3170, 4231, 5387, 6841, 8123)) * 0.12
    return (high(rng.normal(0, 1, (len(t), 2)), 3800) * 0.6 + high(metal, 5000)[:, None]) * np.exp(-t / (seconds * 0.22))[:, None]


def taiko(pitch=62, seconds=0.9):
    t = times(seconds)
    skin = np.sin(2 * np.pi * (pitch * t + pitch * 0.05 * (1 - np.exp(-t / 0.03)))) * np.exp(-t / 0.2)
    rim = band(rng.normal(0, 1, len(t)), 200, 1600) * np.exp(-t / 0.03)
    return np.tanh(skin * 1.6 + rim * 0.9)


def deep(name, beats, slide=None, drive=2.6):
    """The long bass that shakes the room, with enough edge for small speakers"""
    n = int(beats * BEAT * RATE)
    t = np.arange(n) / RATE
    pitch = np.full(n, hz(name))
    if slide:
        k = np.clip((t - beats * BEAT * 0.45) / (beats * BEAT * 0.4), 0, 1)
        pitch = pitch * (hz(slide) / hz(name)) ** (k * k * (3 - 2 * k))
    pitch = pitch * (1 + 1.4 * np.exp(-t / 0.018))
    x = np.sin(2 * np.pi * np.cumsum(pitch) / RATE)
    return (np.tanh(x * drive) * 0.8 + low(np.tanh(x * 9), 900) * 0.28) * shape(n, 0.003, 0.06, 0.62, 0.5)


def brass(name, beats, bite=1.0, shake=6):
    seconds = beats * BEAT
    n = int((seconds + 0.12) * RATE)
    t = np.arange(n) / RATE
    x = wide(hz(name), n / RATE + 1e-6, 5, 7, shake)[:n]
    dark, open_ = low(x, 480 + hz(name)), low(x, min(9000, hz(name) * 7 * bite + 700))
    blow = (np.minimum(1, t / 0.07) * (0.45 + 0.55 * np.exp(-t / 0.35)))[:, None]
    return np.tanh((dark * (1 - blow) + open_ * blow) * 1.1) * shape(n, 0.022, 0.13, 0.75, 0.4)[:, None]


def strings(name, seconds, soft=0.004):
    n = int(seconds * RATE)
    x = wide(hz(name), seconds, 5, 10)
    grit = band(rng.normal(0, 1, (n, 2)), 2000, 6000) * np.exp(-np.arange(n) / RATE / 0.02)[:, None] * 0.12
    return (band(x, 220, 5200, 1) + grit) * shape(n, soft, seconds * 0.45, 0.45, 0.06)[:, None]


FORMANTS = {"ah": ((730, 1.0, 130), (1150, 0.6, 160), (2700, 0.22, 260), (3500, 0.12, 300)), "oh": ((480, 1.0, 110), (860, 0.5, 130), (2600, 0.1, 240)), "ey": ((520, 1.0, 120), (1850, 0.5, 190), (2600, 0.3, 260))}


def choir(name, seconds, vowel="ah", people=8, rise=0.12, breath=0.05):
    """Voices: a buzz, shaped like a mouth does it"""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros((n, 2))
    for i in range(people):
        drift = np.interp(t, np.arange(0, seconds + 1, 0.4), rng.normal(0, 6, len(np.arange(0, seconds + 1, 0.4))))
        tune = rng.normal(0, 7) + drift + 16 * np.sin(2 * np.pi * (4.9 + rng.random() * 1.1) * t + rng.random() * 6) * np.clip((t - 0.25) / 0.6, 0, 1) - 60 * np.exp(-t / 0.05)
        side = rng.random()
        late = int(rng.random() * 0.02 * RATE)
        voice = np.roll(saw(hz(name) * 2 ** (tune / 1200), n), late) + rng.normal(0, breath, n)
        voice[:late] = 0
        out += voice[:, None] * [np.sqrt(1 - side), np.sqrt(side)]
    mouth = sum(band(out, max(80, f - w), f + w, 1) * a for f, a, w in FORMANTS[vowel]) + low(out, 380) * 0.3
    return mouth / np.sqrt(people) * shape(n, rise, min(0.35, seconds * 0.4))[:, None]


def hey(name="D4"):
    t = times(0.34)
    x = choir(name, 0.34, "ey", 12, 0.012, 0.5) + choir(name[:-1] + str(int(name[-1]) - 1), 0.34, "ey", 8, 0.012, 0.5)
    return np.tanh(x * 1.6) * np.exp(-t / 0.12)[:, None]


def piano(name, seconds=4.0, soft=1.0):
    t = times(seconds)
    f = hz(name)
    x = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0004 * k * k) * t + k) * np.exp(-t * (0.5 + 0.35 * k) * (f / 260) ** 0.4) / k ** (1.3 + soft * 0.5) for k in range(1, 12) if f * k < 14000)
    return (x + low(rng.normal(0, 1, len(t)), 500) * np.exp(-t / 0.012) * 0.3) * shape(len(t), 0.003, 0.5)


def pad(names, seconds, start, end, curve=1.0):
    x = sum(wide(hz(n), seconds, 7, 16) for n in names) / np.sqrt(len(names))
    return sweep(x, start, end, curve)


def duck(track, hits, much=0.55, long=0.22):
    """Everything else makes room for the kick"""
    t = np.arange(len(track)) / RATE
    gain = np.ones(len(track))
    for at in hits:
        gain = np.minimum(gain, 1 - much * np.where(t >= at, np.exp(-(t - at) / long * 1.6), 0))
    return track * gain[:, None]


def bright(x, much, above=1800):
    """Turns up everything above that pitch"""
    return x + high(x, above, 1) * (much - 1)


def finish(x, loud, push=1.0):
    """Even and full, without ever going over the top"""
    x = bright(high(x, 30), 1.7, 2200)
    x *= loud / np.sqrt(np.mean(x[np.abs(x).max(1) > 1e-4] ** 2)) * push
    return np.tanh(x * 1.05) * 0.93


def loop(tracks, seconds):
    """The end rings on over the start"""
    x = sum(tracks)
    n = int(round(seconds * RATE))
    out = np.zeros((n, 2))
    for i in range(0, len(x), n):
        piece = x[i : i + n]
        out[: len(piece)] += piece
    return out


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-b:a", "128k", str(OUT / f"{name}.mp3")], input=x.astype("<f4").tobytes(), check=True)
    size = np.sqrt(np.mean(x ** 2))
    print(f"{name}: {len(x) / RATE:.2f} s, loudness {20 * np.log10(size):.1f} dB, peak {np.abs(x).max():.2f}")


def save_loop(name, x):
    e = int(EXTRA * RATE)
    save(name, np.concatenate([x[-e:], x, x[:e]]))


# ---------- The tune ----------
CHORDS = [("D", ["D", "F", "A"]), ("Bb", ["Bb", "D", "F"]), ("G", ["G", "Bb", "D"]), ("A", ["A", "C#", "E"])]
LOW = {"D": "D2", "Bb": "Bb1", "G": "G1", "A": "A1"}
SUB = {"D": "D1", "Bb": "Bb1", "G": "G1", "A": "A1"}
# Small, quick notes that never stop, 16 in a bar
RUNNING = {"D": "D4 A4 D5 A4 F5 A4 D5 A4 E5 A4 D5 A4 F5 A4 E5 A4", "Bb": "D4 Bb4 D5 Bb4 F5 Bb4 D5 Bb4 E5 Bb4 D5 Bb4 F5 Bb4 D5 Bb4",
           "G": "D4 G4 Bb4 G4 D5 G4 Bb4 G4 E5 G4 D5 G4 Bb4 G4 D5 G4", "A": "C#4 A4 C#5 A4 E5 A4 C#5 A4 F5 A4 E5 A4 C#5 A4 E5 A4"}
RUNNING = {k: v.split() for k, v in RUNNING.items()}
# The big melody: note, start and length in beats
SONG = [[("D4", 0, 0.7), ("F4", 0.75, 0.7), ("A4", 1.5, 1.0), ("G4", 2.5, 0.5), ("F4", 3, 0.5), ("A4", 3.5, 0.5)],
        [("D5", 0, 1.5), ("C5", 1.5, 0.5), ("Bb4", 2, 1.0), ("A4", 3, 0.5), ("F4", 3.5, 0.5)],
        [("G4", 0, 0.7), ("Bb4", 0.75, 0.7), ("D5", 1.5, 1.0), ("E5", 2.5, 0.5), ("D5", 3, 0.5), ("Bb4", 3.5, 0.5)],
        [("A4", 0, 0.7), ("C#5", 0.75, 0.7), ("E5", 1.5, 1.0), ("F5", 2.5, 0.5), ("E5", 3, 0.95)]]


def make_run():
    """Eight bars. Fast drums and quick strings, over a bass that pushes"""
    long = BAR * 8
    drums, bass, body, air = (Track(long) for _ in range(4))
    k, c, h, t1, t2, hits = kick(0.8), clap(0.7), hat(), taiko(58), taiko(86, 0.6), []
    for bar in range(8):
        root, chord = CHORDS[bar // 2]
        at = bar * BAR
        for half in (0, 2):                              # twice as fast as the drop will be
            for beat in (0, 1.25) if half == 0 else (0, 0.75, 1.25):
                hits.append(at + (half + beat) * BEAT)
                drums.put(k, hits[-1], 0.85)
            for beat in (0.5, 1.5):
                drums.put(c, at + (half + beat) * BEAT, 0.3)
        for i in range(16):
            drums.put(h, at + i * BEAT / 4, (0.17 if i % 2 else 0.26) * (0.85 + 0.3 * rng.random()), 0.3 if i % 2 else -0.2)
        for beat, drum, loud in ((0, t1, 0.8), (0.75, t2, 0.35), (1.5, t1, 0.5), (2, t1, 0.6), (2.75, t2, 0.4), (3.25, t2, 0.35), (3.5, t1, 0.55), (3.75, t2, 0.4)):
            drums.put(drum, at + beat * BEAT, loud, -0.35 if drum is t2 else 0.15)
        for i in range(8):                               # the pushing bass
            n = int(BEAT * 0.46 * RATE)
            f = hz(LOW[root]) * (2 if i in (3, 6) else 1)
            x = low(saw(f, n) + saw(f * 1.006, n), 260 + 90 * (bar % 4) + (i % 2) * 140) + np.sin(2 * np.pi * f * np.arange(n) / RATE) * 0.8
            bass.put(np.tanh(x * 1.2) * shape(n, 0.005, 0.07), at + i * BEAT / 2, 0.5)
        for i, name in enumerate(RUNNING[root]):
            body.put(strings(name, BEAT * 0.25), at + i * BEAT / 4, 0.62 if i % 4 == 0 else 0.42)
        if bar % 2 == 0:
            for name in (LOW[root], chord[0] + "3", chord[2] + "3"):
                body.put(brass(name, 1.4, 0.8), at, 0.3)
            body.put(brass(LOW[root], 0.45, 1), at + 3.5 * BEAT, 0.4)
            air.put(pad([chord[0] + "3", chord[1] + "4", chord[2] + "4"], BAR * 2, 300, 2300, 1.4) * shape(int(BAR * 2 * RATE), 0.8, 0.5)[:, None], at, 0.16)
        if bar in (3, 7):                                # climbs into the next part
            n = int(BAR * RATE)
            noise = sweep(rng.normal(0, 1, (n, 2)), 500, 9000) * (np.linspace(0, 1, n) ** 2.5)[:, None]
            air.put(high(noise, 400), at, 0.16)
            for i in range(8):
                drums.put(t1, at + (3 + i / 8) * BEAT, 0.2 + i * 0.05, 0.1)
    air.put(crash(), 0, 0.22)
    air.put(crash(), BAR * 4, 0.16)
    tracks = [bright(drums.data, 2.0) * 0.72, duck(bass.data, hits, 0.5, 0.16) * 0.42, duck(tail(body.data, 1.6, 0.35)[: len(body.data)], hits, 0.3) * 1.75, duck(tail(air.data, 2.2, 0.4)[: len(air.data)], hits, 0.35) * 1.8]
    save_loop("run", finish(loop(tracks, long), 0.19))


def make_edge():
    """Four bars. Almost nothing: a deep tone, a few notes, and one far voice"""
    long = BAR * 4
    t = times(long)
    ground, notes = Track(long), Track(long)
    breath = 0.75 + 0.25 * np.sin(2 * np.pi * t / long * 2)                    # comes back to its start with the loop
    f = round(hz("D2") * long) / long
    drone = np.sin(2 * np.pi * f / 2 * t) * 0.7 + np.sin(2 * np.pi * f * t) * 0.45 + np.sin(2 * np.pi * f * 1.5 * t) * 0.12 + np.sin(2 * np.pi * f * 2 * t) * 0.07
    ground.put(drone * breath, 0, 0.24)
    for name, beat, loud in (("D4", 0, 0.8), ("F4", 1.5, 0.6), ("A4", 3, 0.75), ("G4", 6, 0.55), ("Bb4", 8, 0.65), ("A4", 9.5, 0.6), ("C#5", 12, 0.55), ("E4", 14, 0.5)):
        notes.put(piano(name), beat * BEAT, loud * 0.42, rng.random() * 0.5 - 0.25)
    for name, beat, beats in (("A4", 4, 3.6), ("D5", 8, 3.4), ("C#5", 12, 3.6)):
        notes.put(choir(name, beats * BEAT, "oh", 3, 0.7, 0.12), beat * BEAT, 0.3)
    for name in ("D3", "A3"):
        notes.put(choir(name, BAR * 4 + 1, "oh", 5, 1.0, 0.1) , 0, 0.07)
    save_loop("edge", finish(loop([ground.data, tail(notes.data, 3.4, 0.9, 3500)[: len(notes.data)]], long), 0.085))


def make_drop():
    """She jumps: everything is sucked away, one moment of nothing, and then the hit"""
    end = HIT + BAR * 4
    drums, bass, body, song, air = (Track(end) for _ in range(5))
    # The climb
    n = int(HIT * RATE)
    climb = np.linspace(0, 1, n)
    gone = np.clip((HIT - 0.13 - np.arange(n) / RATE) / 0.02, 0, 1)
    rise = sum(saw(hz("A2") * 2 ** (climb ** 2) * d, n)[:, None] * s for d, s in ((0.994, [1, 0.3]), (1.0, [0.7, 0.7]), (1.007, [0.3, 1])))
    air.put(sweep(rise, 250, 6500) * (climb ** 1.6 * gone)[:, None], 0, 0.3)
    air.put((crash(HIT)[::-1] * gone[:, None])[:n], 0, 0.75)
    for name in ("A3", "E4", "A4", "C#5"):
        air.put(choir(name, HIT, "ah", 7, HIT * 0.95) * (climb * gone)[:, None], 0, 0.36)
    for beat in np.arange(0, HIT - 0.15, BEAT / 4):
        drums.put(taiko(70, 0.5), beat, 0.12 + 0.5 * (beat / HIT) ** 1.5)
    t = times(1.1)
    air.put(np.sin(2 * np.pi * np.cumsum(180 * np.exp(-t * 2.3)) / RATE) * shape(len(t), 0.02, 0.3), 0, 0.3)
    # The hit
    k, c, hits = kick(1.4), clap(1.3), []
    boom = np.sin(2 * np.pi * np.cumsum(28 + 60 * np.exp(-times(2.4) / 0.09)) / RATE) * np.exp(-times(2.4) / 0.6)
    bass.put(np.tanh(boom * 2.2), HIT, 0.85)
    air.put(crash(4.5), HIT, 0.5)
    for i, name in enumerate(("D2", "D3", "A3", "D4", "F4")):
        body.put(brass(name, 1.6, 1.3), HIT, 0.34)
    for bar, (root, chord) in enumerate(CHORDS):
        at = HIT + bar * BAR
        last = bar == 3
        for beat in [(0, 1.5, 2.75), (0, 0.75, 1.5, 2.5), (0, 1.5, 2.75, 3.25), (0, 0.75, 1.5)][bar]:
            hits.append(at + beat * BEAT)
            drums.put(k, hits[-1], 1.0)
        drums.put(c, at + 2 * BEAT, 0.62)
        drums.put(clap(0.6), at + 3.75 * BEAT, 0.0 if last else 0.2)
        for i in range(16):
            drums.put(hat(), at + i * BEAT / 4, 0.32 if i % 4 == 2 else 0.2, 0.25 if i % 2 else -0.25)
        for start, count, step in ((1.75, 3, 1 / 12), (3.5, 6, 1 / 12)):       # rolls
            for i in range(count):
                drums.put(hat(0.022), at + (start + i * step) * BEAT, 0.16 + i * 0.03, -0.5 + i * 0.18)
        drums.put(taiko(52, 1.2), at, 0.7)
        drums.put(taiko(60), at + 2.5 * BEAT, 0.45, 0.2)
        sub = SUB[root]
        up = sub[:-1] + str(int(sub[-1]) + 1)
        bass.put(deep(sub, 1.45), at, 0.8)
        bass.put(deep(sub, 0.95), at + 1.5 * BEAT, 0.75)
        bass.put(deep(up, 1.45, sub), at + 2.5 * BEAT, 0.7)
        # Low brass that growls
        for beat, beats in ((0, 1.35), (1.5, 0.9), (2.5, 1.35)):
            for name, loud in ((LOW[root], 0.42), (chord[0] + ("3" if root != "D" else "3"), 0.3), (chord[2] + "3", 0.24)):
                body.put(brass(name, beats, 1.2), at + beat * BEAT, loud)
        for i, name in enumerate(RUNNING[root]):
            body.put(strings(name, BEAT * 0.25), at + i * BEAT / 4, 0.42 if i % 4 == 0 else 0.3)
        # The people sing, and shout on the beats between
        for name in (chord[0] + "4", chord[1] + "4", chord[2] + "4"):
            song.put(choir(name, BAR * 0.98, "ah", 9, 0.09), at, 0.5)
        song.put(choir({"D": "A5", "Bb": "F5", "G": "G5", "A": "E5"}[root], BAR * 0.98, "ah", 6, 0.2), at, 0.24)
        for beat in (1, 3):
            song.put(hey(), at + beat * BEAT, 0.5, 0)
        for name, beat, beats in SONG[bar]:
            song.put(brass(name, beats, 1.5, 12), at + beat * BEAT, 0.62)
            song.put(brass(name[:-1] + str(int(name[-1]) + 1), beats, 1.0, 12), at + beat * BEAT, 0.16)
        if last:                                         # and the last beat climbs into nothing
            n = int(BEAT * 2 * RATE)
            up2 = sweep(rng.normal(0, 1, (n, 2)), 700, 11000) * (np.linspace(0, 1, n) ** 2)[:, None]
            air.put(high(up2, 500), at + 2 * BEAT, 0.34)
            for i in range(16):
                drums.put(clap(0.5), at + (2 + i / 8) * BEAT, 0.1 + 0.028 * i)
    tracks = [bright(drums.data, 1.9) * 0.85, duck(bass.data, hits, 0.35, 0.09) * 0.55, duck(tail(body.data, 1.8, 0.35)[: len(body.data)], hits, 0.4) * 1.15, duck(tail(song.data, 2.4, 0.5)[: len(song.data)], hits, 0.28) * 1.55, tail(air.data, 2.6, 0.5)[: len(air.data)] * 1.25]
    x = sum(tracks)
    # All of it stops at once. Only a little of the hall is left, and then the wind.
    t = np.arange(len(x)) / RATE
    x *= np.where(t < end, 1, 0.22 * np.exp(-(t - end) / 0.35))[:, None]
    x *= (1 - 0.93 * np.clip((t - (HIT - 0.2)) / 0.02, 0, 1) * np.clip((HIT - 0.004 - t) / 0.002, 0, 1))[:, None]     # one moment of nothing
    x = x[: int((end + 1.3) * RATE)]
    save("drop", finish(x, 0.26))


def make_end():
    """The melody of the drop again, but slow and happy. It ends in major, so everybody knows: she made it."""
    chords = [("D2", ["D3", "A3", "D4", "F4"]), ("Bb1", ["Bb2", "F3", "D4", "F4"]),                          # quiet
              ("Bb1", ["Bb3", "D4", "F4"]), ("F1", ["A3", "C4", "F4"]), ("C2", ["G3", "C4", "E4"]), ("A1", ["A3", "C#4", "E4"]), ("D2", ["A3", "D4", "F#4"])]
    song = {2: [("D5", 0, 2.9), ("C5", 3, 0.95)], 3: [("A4", 0, 1.9), ("F5", 2, 1.95)], 4: [("E5", 0, 2.9), ("D5", 3, 0.95)], 5: [("E5", 0, 1.4), ("D5", 1.5, 0.5), ("C#5", 2, 1.95)], 6: [("D5", 0, 8)]}
    end = BAR * 8
    drums, bass, body, tune, air = (Track(end) for _ in range(5))
    # Two quiet bars: the first three notes of the melody, on a piano
    for name, beat, loud in (("D4", 0, 0.8), ("F4", 1.5, 0.7), ("A4", 3, 0.85), ("G4", 4, 0.75), ("F4", 5.5, 0.65), ("A4", 7, 0.9)):
        tune.put(piano(name, 5), beat * BEAT, loud * 0.5, rng.random() * 0.4 - 0.2)
        tune.put(piano(name[:-1] + str(int(name[-1]) + 1), 4), beat * BEAT, loud * 0.12, 0.2)
    for bar in (0, 1):
        low1, high1 = chords[bar]
        air.put(pad(high1[:3], BAR * 1.15, 250, 700 + 1500 * bar) * shape(int(BAR * 1.15 * RATE), 1.2, 0.5)[:, None], bar * BAR, 0.1 + 0.05 * bar)
        t = times(BAR * 1.1)
        bass.put(np.sin(2 * np.pi * hz(low1) * t) * shape(len(t), 0.5, 0.4), bar * BAR, 0.3)
    n = int(BAR * RATE)                                      # a wave that rises into the big part
    wave = sweep(rng.normal(0, 1, (n, 2)), 400, 8000) * (np.linspace(0, 1, n) ** 2.6)[:, None]
    air.put(high(wave, 350), BAR, 0.13)
    air.put(crash(BAR)[::-1][:n], BAR, 0.32)
    for i in range(8):
        drums.put(taiko(58, 0.8), BAR + (2 + i / 4) * BEAT, 0.08 + 0.045 * i, 0.1)
    # The big part. The last chord lasts two bars and fades with the picture.
    for bar in range(2, 7):
        low1, chord = chords[bar]
        at, last = bar * BAR, bar == 6
        bars = 2 if last else 1
        long = BAR * bars
        fade = shape(int(long * 1.04 * RATE), 0.06, BAR * 1.7 if last else 0.3)[:, None]
        up = low1[:-1] + str(int(low1[-1]) + 1)
        t = times(long * 1.02)
        bass.put((np.tanh(np.sin(2 * np.pi * hz(low1) * t) * 1.5) * 0.7 + np.sin(2 * np.pi * hz(up) * t) * 0.3) * shape(len(t), 0.02, BAR * 1.5 if last else 0.15, 0.7, 1.2), at, 0.5)
        body.put(pad([up] + chord + [chord[0][:-1] + str(int(chord[0][-1]) + 1)], long * 1.04, 1500, 4200 if not last else 900, 0.7) * fade, at, 0.42)
        for name in [up] + chord:
            body.put(brass(name, 4 * bars * 0.98, 0.75, 7) * fade[: int((4 * bars * 0.98 * BEAT + 0.12) * RATE)], at, 0.17)
        for name in chord:
            tune.put(choir(name, long, "ah", 9, 0.25) * fade[: int(long * RATE)], at, 0.42)
        for name, beat, beats in song[bar]:
            slow = fade[: int(beats * BEAT * RATE)] if last else 1
            tune.put(choir(name, beats * BEAT, "ah", 8, 0.12) * slow, at + beat * BEAT, 0.6)
            horn = brass(name, beats, 1.0, 12)
            tune.put(horn * (fade[: len(horn)] if last else 1), at + beat * BEAT, 0.42)
            tune.put(piano(name, 5), at + beat * BEAT, 0.3)
        for i in range(0 if last else 8):                    # soft, quick notes, like light on the water
            name = (chord + chord[1:2])[i % 4]
            body.put(strings(name[:-1] + str(int(name[-1]) + 1), BEAT * 0.5, 0.01), at + i * BEAT / 2, 0.26 if i % 2 else 0.36)
        for beat, loud in ((0, 0.75),) if last else ((0, 0.75), (2.5, 0.3), (3, 0.4)):
            drums.put(taiko(50, 1.3), at + beat * BEAT, loud, 0.05)
        if bar in (2, 4, 6):
            air.put(crash(4.0), at, 0.26 if bar != 4 else 0.16)
    for name, beat in (("F#5", 2), ("A5", 3), ("D6", 4)):    # a last star: three high notes over the end
        tune.put(piano(name, 5), BAR * 6 + beat * BEAT, 0.22, 0.25)
    tracks = [bright(drums.data, 1.3) * 0.7, bass.data * 0.5, tail(body.data, 2.6, 0.5)[: len(body.data)] * 0.95, tail(tune.data, 3.2, 0.6)[: len(tune.data)] * 1.35, tail(air.data, 3.0, 0.5)[: len(air.data)]]
    x = sum(tracks)[: int((end + 0.6) * RATE)]
    x *= np.clip((len(x) - np.arange(len(x))) / RATE / 2.2, 0, 1)[:, None] ** 1.3
    save("end", finish(x, 0.17))


if __name__ == "__main__":
    for name in sys.argv[1:] or ("run", "edge", "drop", "end"):         # or only the parts that are named
        rng = np.random.default_rng(12) if len(sys.argv) > 1 else rng
        {"run": make_run, "edge": make_edge, "drop": make_drop, "end": make_end}[name]()
