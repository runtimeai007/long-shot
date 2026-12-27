"""Mixes the reload sounds in assets/guns from recordings of real guns. Players do not need this file.

    python tools/make-gun-sounds.py FOLDER

Needs ffmpeg, and: pip install numpy scipy
FOLDER holds the recordings listed in CUTS. CREDITS.md says where they come from. All are CC0.
The player picked this style ("Real guns") from four samples.
"""
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

RATE, VERSIONS = 44100, 2
OUT = Path(__file__).resolve().parent.parent / "assets" / "guns"
LOUDEST = 0.8                    # the loudest moment of all the sounds together

# Single clicks cut out of longer recordings: file, start and end in seconds
CUTS = {
    "pistol out": ("reload.wav", 0.104, 0.22),
    "pistol in": ("reload.wav", 0.600, 0.88),
    "rifle out": ("assaultriflereload1_0.wav", 0.262, 0.42),
    "rifle in": ("assaultriflereload1_0.wav", 1.038, 1.18),
    "rifle handle": ("assaultriflereload1_0.wav", 1.197, 1.53),
    "seat": ("gunreload1.wav", 1.284, 1.56),
    "cock": ("shotguncock_0.wav", 0.046, 0.2),
    "clip": ("clipload1.wav", 0.078, 0.25),
    "pump back": ("Rack.mp3", 0.630, 0.81),
    "pump front": ("Rack.mp3", 0.812, 1.13),
    "shell push": ("5 Shell Reload.mp3", 5.386, 5.55),
    "shell click": ("5 Shell Reload.mp3", 5.592, 5.82),
    "bolt up": ("equipment_clicks3.wav", 0.207, 0.32),
    "bolt back": ("equipment_clicks3.wav", 3.274, 3.5),
    "bolt front": ("equipment_clicks3.wav", 3.726, 3.95),
    "bolt down": ("equipment_clicks3.wav", 1.517, 1.72),
    "cloth": ("cloth3.mp3", 0, 0.45),
    "palm": ("impactGeneric_light_000.mp3", 0, 0.16),
}

# What is heard in each step of each gun: cut, when (seconds), how loud, pitch.
# The loudest click comes when the part stops moving in js/*-model.js.
GUNS = {
    "surveyor": {
        "boltUp": [("bolt up", 0.02, 0.55, 0.9)],
        "boltBack": [("bolt back", 0.08, 1, 0.88)],
        "boltForward": [("bolt front", 0.05, 0.95, 0.88)],
        "boltDown": [("bolt down", 0.015, 0.75, 0.8)],
        "magOut": [("rifle out", 0, 0.6, 0.85)],
        "pouch": [("cloth", 0, 0.22, 1)],
        "magIn": [("clip", 0.055, 0.9, 0.8), ("seat", 0.06, 0.5, 0.85)],
        "magTap": [("palm", 0, 0.6, 0.9), ("pistol out", 0, 0.2, 0.8)],
    },
    "spark": {
        "magOut": [("pistol out", 0, 0.6, 1)],
        "pouch": [("cloth", 0, 0.2, 1.2)],
        "magIn": [("pistol in", 0.02, 0.9, 1)],
        "magTap": [("palm", 0, 0.5, 1.2), ("bolt up", 0, 0.3, 1.1)],
    },
    "carbine": {
        "magOut": [("rifle out", 0, 0.7, 1)],
        "pouch": [("cloth", 0, 0.22, 1)],
        "magIn": [("rifle in", 0.05, 0.95, 1)],
        "magTap": [("palm", 0, 0.55, 1), ("pistol out", 0, 0.2, 0.9)],
        "chargeBack": [("cock", 0.03, 0.8, 1)],
        "chargeFront": [("rifle handle", 0.01, 0.95, 1)],
        "ventOpen": [("rifle out", 0, 0.7, 1.15)],
        "ventShut": [("rifle in", 0.02, 0.75, 1.1)],
    },
    "scatter": {
        "shellIn": [("shell push", 0, 0.4, 0.9), ("shell click", 0.085, 0.65, 0.9)],
        "pumpBack": [("pump back", 0.02, 0.85, 0.9)],
        "pumpFront": [("pump front", 0.02, 1, 0.9)],
    },
    "any": {"swap": [("cloth", 0, 0.3, 1.1), ("palm", 0.22, 0.25, 1.1)]},
}


def cut(folder, name, start, end):
    """One click, with a clean start and a tail that fades to nothing."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", folder / name, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    part = np.frombuffer(raw, np.float32)[int(start * RATE):int(end * RATE)].astype(float)
    rise, fall = int(0.001 * RATE), len(part) // 3
    part[:rise] *= np.linspace(0, 1, rise)
    part[-fall:] *= np.cos(np.linspace(0, np.pi / 2, fall)) ** 2
    return part / np.abs(part).max()


def mix(layers, cuts, rng):
    parts = []
    for name, when, loud, pitch in layers:
        pitch *= rng.uniform(0.98, 1.02)
        whole = cuts[name]
        parts.append((int(when * RATE), np.interp(np.arange(0, len(whole) - 1, pitch), np.arange(len(whole)), whole) * loud))
    out = np.zeros(max(at + len(part) for at, part in parts) + int(0.08 * RATE))
    for at, part in parts:
        out[at:at + len(part)] += part
    out = sosfilt(butter(2, 9000, "lowpass", fs=RATE, output="sos"), out)
    out = sosfilt(butter(2, 45, "highpass", fs=RATE, output="sos"), out)
    # A few quiet, dull echoes from the ground and the wall, so it is not bone dry
    dull, wet = sosfilt(butter(1, 2200, "lowpass", fs=RATE, output="sos"), out), out.copy()
    for wait, share in ((0.013, 0.12), (0.023, 0.09), (0.037, 0.06), (0.058, 0.035)):
        late = int(wait * RATE)
        wet[late:] += dull[:-late] * share
    fade = int(0.02 * RATE)
    wet[-fade:] *= np.linspace(1, 0, fade)
    return wet


def main():
    folder, rng = Path(sys.argv[1]), np.random.default_rng(3)
    cuts = {name: cut(folder, *where) for name, where in CUTS.items()}
    made = {f"{gun}-{step}-{n + 1}": mix(layers, cuts, rng) for gun, steps in GUNS.items() for step, layers in steps.items() for n in range(VERSIONS)}
    # One volume for all of them, so quiet parts stay quiet next to loud ones
    top = max(np.abs(sound).max() for sound in made.values())
    OUT.mkdir(parents=True, exist_ok=True)
    for name, sound in made.items():
        data = (sound / top * LOUDEST * 32767).astype("<i2").tobytes()
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-c:a", "libvorbis", "-q:a", "6", OUT / f"{name}.ogg"], input=data, check=True)
    print(len(made), "files in", OUT)


main()
