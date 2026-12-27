"""Mixes the pistol shots in assets/guns from recordings of real pistols. Players do not need this file.

    python tools/make-shot-sounds.py FOLDER            makes the sounds for the game
    python tools/make-shot-sounds.py FOLDER SAMPLES    also makes an mp3 of every style, to compare them

Needs ffmpeg, and: pip install numpy scipy
FOLDER holds "The Free Firearm Sound Library", unpacked (see CREDITS.md, CC0).
"""
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "assets" / "guns"
LOUDEST = 0.85
STYLE = "snappy"                 # the one in the game

# Which recording and at which second the shot is, one for each version
SMALL = [("Walther PPQ/X_31P.wav", 1.08), ("Walther PPQ/X_31P.wav", 5.24), ("Walther PPQ/X_39P.wav", 6.44)]
BIG = [("1911/A_34P.wav", 1.54), ("1911/A_34P.wav", 6.65), ("1911/A_42P.wav", 5.0)]
# drive: how hard it is pushed. thump: a deep push under it. tail: seconds until the echo is gone. spark: an electric edge
STYLES = {
    "snappy": dict(shots=SMALL, drive=8, thump=0.6, tail=0.9, spark=0),
    "heavy": dict(shots=BIG, drive=9, thump=0.9, tail=1.4, spark=0),
    "electric": dict(shots=SMALL, drive=8, thump=0.6, tail=0.9, spark=0.4),
}


def band(x, low, high):
    return sosfilt(butter(2, [low, high], "bandpass", fs=RATE, output="sos"), x)


def cut(folder, name, at, seconds):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", folder / name, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    whole = np.frombuffer(raw, np.float32).astype(float)
    near = whole[int((at - 0.05) * RATE):int((at + 0.05) * RATE)]
    first = int((at - 0.05) * RATE) + int(np.argmax(np.abs(near) > np.abs(near).max() * 0.12)) - 40   # just before the bang
    part = whole[first:first + int(seconds * RATE)].copy()
    part[:30] *= np.linspace(0, 1, 30)
    return part / np.abs(part).max()


def make(folder, shot, style):
    x = cut(folder, *shot, style["tail"])
    t = np.arange(len(x)) / RATE
    # Pushed until it is rounded off: the bang is less thin, and the echo comes forward
    x = np.tanh(x * style["drive"]) / np.tanh(style["drive"])
    x += np.sin(2 * np.pi * (48 * t + 95 * 0.028 * (1 - np.exp(-t / 0.028)))) * np.exp(-t / 0.055) * style["thump"]
    if style["spark"]:
        rng = np.random.default_rng(5)
        arc = np.sign(np.sin(2 * np.pi * (300 * t + 2600 * 0.04 * (1 - np.exp(-t / 0.04))))) * np.exp(-t / 0.05)
        crackle = band(rng.normal(size=len(t)) * (rng.random(len(t)) < 0.02), 2500, 9000) * np.exp(-t / 0.12) * 4
        x += (band(arc, 500, 7000) * 0.7 + crackle) * style["spark"]
    x = sosfilt(butter(2, 38, "highpass", fs=RATE, output="sos"), x)
    x = sosfilt(butter(2, 13000, "lowpass", fs=RATE, output="sos"), x)
    x *= np.cos(np.clip((t / t[-1] - 0.35) / 0.65, 0, 1) * np.pi / 2) ** 2
    return x / np.abs(x).max() * LOUDEST


def save(path, x, *options):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", *options, path], input=(x * 32767).astype("<i2").tobytes(), check=True)


def main():
    folder = Path(sys.argv[1])
    for name, style in STYLES.items():
        made = [make(folder, shot, style) for shot in style["shots"]]
        if name == STYLE:
            for n, x in enumerate(made):
                save(OUT / f"spark-fire-{n + 1}.ogg", x, "-c:a", "libvorbis", "-q:a", "6")
        if len(sys.argv) > 2:
            # Two calm shots, then five quick ones
            whole = np.zeros(int(5 * RATE))
            for i, at in enumerate((0.1, 1.0, 2.0, 2.25, 2.5, 2.75, 3.0)):
                x = made[i % len(made)]
                whole[int(at * RATE):int(at * RATE) + len(x)] += x * 0.8
            save(Path(sys.argv[2]) / f"pistol {name}.mp3", np.clip(whole, -0.95, 0.95), "-b:a", "160k")
        for x in made:
            loud = np.sqrt(np.mean(x[:int(0.15 * RATE)] ** 2))
            print(name, "average of the first 0.15 s:", round(float(loud), 2))


main()
