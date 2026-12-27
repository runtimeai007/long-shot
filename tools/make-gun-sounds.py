"""Mixes the reload sounds in assets/guns from real recordings. Players do not need this file.

    python tools/make-gun-sounds.py KENNEY_FOLDER SFX_KIT_FOLDER [real|soft] [OUT_FOLDER]

Needs ffmpeg, and: pip install numpy scipy
KENNEY_FOLDER   the unpacked npm package game-sound-effects (sounds by Kenney and OpenGameArt authors, CC0)
SFX_KIT_FOLDER  the unpacked npm package @fastmotion/sfx (SFX Kit by Wyzowl, CC0)
real: metal parts of real guns, latches and levers. soft: deeper and rounder.
"""
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

RATE, VERSIONS = 44100, 3
ROOT = Path(__file__).resolve().parent.parent

# Single clicks cut out of longer recordings: file, start and end in seconds
CUTS = {
    "latch": ("k/rpg-audio/metalLatch.mp3", 0.031, 0.13),
    "click": ("k/rpg-audio/metalClick.mp3", 0.086, 0.19),
    "tick": ("k/rpg-audio/metalClick.mp3", 0.267, 0.35),
    "clack": ("k/opengameart/reload-3.mp3", 0.031, 0.13),
    "slip": ("k/opengameart/reload-2.mp3", 0.896, 0.962),
    "chunk": ("k/opengameart/reload-2.mp3", 1.076, 1.26),
    "seat": ("k/opengameart/reload-4.mp3", 0.034, 0.17),
    "snap": ("k/opengameart/reload-4.mp3", 0.181, 0.33),
    "lever": ("k/opengameart/lever-1.mp3", 0.004, 0.13),
    "lever2": ("k/opengameart/lever-2.mp3", 0.007, 0.13),
    "bump": ("k/impact-sounds/impactGeneric_light_000.mp3", 0, 0.16),
    "cloth": ("k/rpg-audio/cloth1.mp3", 0, 0.5),
    "cloth2": ("k/rpg-audio/cloth3.mp3", 0, 0.45),
    "deep": ("s/mechanical/mechanical-latch-heavy.flac", 0.066, 0.18),
    "light": ("s/mechanical/mechanical-latch-light.flac", 0.043, 0.11),
    "lock": ("s/mechanical/mechanical-lock-heavy.flac", 0.317, 0.45),
    "lock2": ("s/mechanical/mechanical-lock-light.flac", 0.199, 0.29),
    "shut": ("s/mechanical/mechanical-shutter-heavy.flac", 0.109, 0.18),
    "clip": ("s/interface/click-clip-firm.flac", 0, 0.055),
}

# What is heard in each step: cut, when (seconds), how loud, pitch. Then the peak of the whole step.
# The loudest click comes when the part stops moving in js/*-model.js.
REAL = {
    "boltUp": ([("latch", 0.02, 0.6, 0.72), ("lever", 0.03, 0.5, 1.25)], 0.42),
    "boltBack": ([("slip", 0.02, 0.4, 0.9), ("lever", 0.1, 1, 0.92), ("clack", 0.104, 0.35, 0.75)], 0.7),
    "boltForward": ([("slip", 0.015, 0.35, 1.05), ("lever2", 0.095, 0.9, 1), ("latch", 0.1, 0.3, 0.7)], 0.66),
    "boltDown": ([("lever2", 0.02, 1, 0.86), ("tick", 0.03, 0.35, 0.8)], 0.62),
    "magOut": ([("click", 0, 0.7, 0.75), ("lever", 0.07, 0.4, 0.8)], 0.5),
    "pouch": ([("cloth2", 0, 1, 1)], 0.26),
    "magIn": ([("seat", 0.01, 0.45, 0.85), ("lever2", 0.075, 1, 0.74), ("snap", 0.085, 0.5, 0.85)], 0.8),
    "magTap": ([("bump", 0, 1, 1), ("lever", 0.004, 0.45, 0.8)], 0.55),
    "chargeBack": ([("slip", 0.02, 0.4, 1.1), ("clack", 0.082, 0.7, 0.8), ("lever", 0.084, 0.6, 1.1)], 0.6),
    "chargeFront": ([("chunk", 0.04, 0.8, 0.9), ("lever2", 0.042, 0.8, 0.9)], 0.75),
    "pumpBack": ([("seat", 0.015, 0.5, 0.78), ("lever", 0.105, 1, 0.68), ("snap", 0.11, 0.45, 0.72)], 0.8),
    "pumpFront": ([("slip", 0.02, 0.4, 0.8), ("lever2", 0.095, 1, 0.76), ("chunk", 0.098, 0.5, 0.76)], 0.82),
    "shellIn": ([("bump", 0.02, 0.5, 1.4), ("lever", 0.082, 0.9, 1.2), ("tick", 0.088, 0.4, 0.75)], 0.5),
    "ventOpen": ([("clack", 0, 0.7, 0.7), ("lever", 0.005, 0.6, 1)], 0.5),
    "ventShut": ([("lever2", 0.02, 1, 1.05), ("latch", 0.025, 0.4, 0.75)], 0.55),
    "swap": ([("cloth", 0, 1, 1.1), ("lever", 0.24, 0.3, 0.9)], 0.3),
}
SOFT = {
    "boltUp": ([("light", 0.02, 1, 1)], 0.4),
    "boltBack": ([("light", 0.03, 0.4, 0.9), ("shut", 0.1, 1, 0.95)], 0.7),
    "boltForward": ([("light", 0.03, 0.35, 1.1), ("deep", 0.095, 1, 1.05)], 0.66),
    "boltDown": ([("deep", 0.02, 1, 0.9), ("clip", 0.022, 0.4, 0.8)], 0.62),
    "magOut": ([("lock2", 0, 1, 1.1), ("light", 0.07, 0.5, 0.8)], 0.5),
    "pouch": ([("cloth2", 0, 1, 0.9)], 0.24),
    "magIn": ([("light", 0.01, 0.4, 1), ("lock", 0.075, 1, 0.95), ("clip", 0.082, 0.5, 0.9)], 0.8),
    "magTap": ([("bump", 0, 1, 0.9), ("lock2", 0.003, 0.4, 0.8)], 0.55),
    "chargeBack": ([("light", 0.03, 0.5, 1), ("shut", 0.082, 1, 1.1)], 0.6),
    "chargeFront": ([("deep", 0.04, 1, 1.05), ("clip", 0.042, 0.6, 0.9)], 0.75),
    "pumpBack": ([("light", 0.02, 0.4, 0.8), ("deep", 0.105, 1, 0.8), ("shut", 0.108, 0.5, 0.85)], 0.8),
    "pumpFront": ([("light", 0.02, 0.4, 0.85), ("lock", 0.095, 1, 1.1), ("shut", 0.098, 0.6, 0.95)], 0.82),
    "shellIn": ([("bump", 0.02, 0.4, 1.4), ("lock2", 0.082, 1, 1.15)], 0.5),
    "ventOpen": ([("shut", 0, 1, 1.15)], 0.5),
    "ventShut": ([("deep", 0.02, 1, 1.2)], 0.55),
    "swap": ([("cloth", 0, 1, 1), ("light", 0.24, 0.4, 0.8)], 0.28),
}


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def cut(sound, start, end):
    """One click, with a clean start and a tail that fades to nothing."""
    part = sound[int(start * RATE):int(end * RATE)].copy()
    rise, fall = int(0.0008 * RATE), len(part) // 2
    part[:rise] *= np.linspace(0, 1, rise)
    part[-fall:] *= np.cos(np.linspace(0, np.pi / 2, fall)) ** 2
    return part / np.abs(part).max()


def pitched(part, pitch):
    return np.interp(np.arange(0, len(part) - 1, pitch), np.arange(len(part)), part)


def mix(layers, peak, cuts, rng):
    long = max(when + len(cuts[name]) / RATE / pitch for name, when, _, pitch in layers) + 0.09
    out = np.zeros(int(long * RATE) + 200)
    for i, (name, when, loud, pitch) in enumerate(layers):
        part = pitched(cuts[name], pitch * rng.uniform(0.97, 1.03)) * loud * rng.uniform(0.9, 1.1)
        at = int((when + (rng.uniform(-0.002, 0.002) if i and when > 0.01 else 0)) * RATE)
        out[at:at + len(part)] += part
    # Takes the scratchy top and the useless bottom away
    out = sosfilt(butter(2, 6200, "lowpass", fs=RATE, output="sos"), out)
    out = sosfilt(butter(2, 70, "highpass", fs=RATE, output="sos"), out)
    # A few quiet, dull echoes from the ground and the wall, so it is not bone dry
    dull, dry = sosfilt(butter(1, 1800, "lowpass", fs=RATE, output="sos"), out), out.copy()
    for wait, share in ((0.011, 0.16), (0.019, 0.11), (0.031, 0.07), (0.047, 0.04)):
        late = int(wait * RATE)
        dry[late:] += dull[:-late] * share
    fade = int(0.02 * RATE)
    dry[-fade:] *= np.linspace(1, 0, fade)
    return dry / np.abs(dry).max() * peak


def main():
    kenney, kit = Path(sys.argv[1]) / "public/sounds", Path(sys.argv[2]) / "sounds"
    style = sys.argv[3] if len(sys.argv) > 3 else "real"
    out = Path(sys.argv[4]) if len(sys.argv) > 4 else ROOT / "assets" / "guns"
    out.mkdir(parents=True, exist_ok=True)
    cuts = {name: cut(load({"k": kenney, "s": kit}[file[0]] / file[2:]), start, end) for name, (file, start, end) in CUTS.items()}
    rng = np.random.default_rng(7)
    for step, (layers, peak) in {"real": REAL, "soft": SOFT}[style].items():
        for n in range(1, VERSIONS + 1):
            sound = (mix(layers, peak, cuts, rng) * 32767).astype("<i2").tobytes()
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-c:a", "libvorbis", "-q:a", "5", out / f"{step}-{n}.ogg"], input=sound, check=True)
    print(f"{style}: {len(list(out.glob('*.ogg')))} files in {out}")


main()
