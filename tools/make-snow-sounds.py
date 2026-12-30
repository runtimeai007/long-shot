"""Mixes the snow steps and the avalanche in assets/mission6 from real recordings. Players do not need this file.

    python tools/make-snow-sounds.py FOLDER

Needs ffmpeg, and: pip install numpy scipy
FOLDER holds the recordings listed in FILES, under any folders. CREDITS.md says where they come from. All are CC0.

There is no free recording of a real snow avalanche here. The avalanche is made of a glacier that breaks
off (ice), and two old recordings of an avalanche or rockslide.
"""
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "assets" / "mission6"
LOUDEST = 0.8

FILES = {"ice": "271008", "far": "438680", "near": "438683"}      # Freesound numbers
STEP = "Corsica_S-Snow_Shoes-{:02d}"

# The clearest steps on deep snow. The left foot is a bit deeper than the right one, so walking has a rhythm.
FEET = {"left": ([8, 18, 32, 40], 0.92), "right": ([4, 20, 38, 6], 1.04)}


def find(folder, name):
    return next(p for p in sorted(folder.rglob("*")) if p.is_file() and p.stem == name)


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def save(name, sound):
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-c:a", "libvorbis", "-q:a", "6", "-map_metadata", "-1", str(OUT / f"{name}.ogg")],
                   input=sound.astype(np.float32).tobytes(), check=True)


def band(sound, kind, hertz, order=2):
    return sosfilt(butter(order, hertz, kind, fs=RATE, output="sos"), sound)


def cut(sound, start, end):
    return sound[int(start * RATE):int(end * RATE)].copy()


def loud(sound):
    return np.sqrt((sound ** 2).mean())


def shape(length, points):
    """A volume line through (second, volume) points."""
    return np.interp(np.arange(length) / RATE, *zip(*points))


def even(sound, seconds=3):
    """Takes out slow changes in loudness, so a loop does not swell."""
    slow = sosfiltfilt(butter(1, 1 / seconds, "low", fs=RATE, output="sos"), sound ** 2)
    return sound / np.sqrt(np.maximum(slow, slow.max() * 0.02))


def loop(sound, seconds=2.0):
    """Mixes the end into the start, so it can repeat without a gap."""
    n = int(seconds * RATE)
    t = np.linspace(0, np.pi / 2, n)
    body = sound[:-n].copy()
    body[:n] = body[:n] * np.sin(t) + sound[-n:] * np.cos(t)
    return body


def limit(sound, peak=LOUDEST):
    """Rounds off the highest peaks, so the rumble can be loud without crackling."""
    sound = sound / np.percentile(np.abs(sound), 99.7) * peak * 0.8
    return peak * np.tanh(sound / peak)


def steps(folder):
    for foot, (numbers, pitch) in FEET.items():
        for n, number in enumerate(numbers, 1):
            step = load(find(folder, STEP.format(number)))
            step = np.interp(np.arange(0, len(step) - 1, pitch), np.arange(len(step)), step)
            step = band(step, "high", 70)
            step = step + 1.2 * band(step, "high", 1400, 1)          # more crunch
            edge = int(0.006 * RATE)
            step[:edge] *= np.linspace(0, 1, edge)
            fade = int(0.12 * RATE)
            step[-fade:] *= np.linspace(1, 0, fade) ** 2
            step *= 0.11 / loud(step)
            top = np.abs(step).max()
            save(f"snow-step-{foot}-{n}", LOUDEST * np.tanh(step / LOUDEST) if top > 0.5 else step)


def avalanche(folder):
    ice, far, near = (load(find(folder, name)) for name in FILES.values())
    # Before these times the old tapes have a voice and test tones
    ice, far, near = cut(ice, 10.6, 34), cut(far, 14, 56), cut(near, 1.8, 38.5)
    ice, far, near = (band(s, "high", 28) for s in (ice, far, near))
    near = band(near + 0.9 * band(near, "high", 900, 1), "low", 8000, 1)      # more hiss, like powder snow
    deep = lambda s: s + 0.8 * band(s, "low", 120)

    save("avalanche-crack", limit(cut(deep(ice), 0, 9) * shape(9 * RATE, [(0, 0), (0.05, 1), (5, 1), (9, 0)])))
    save("avalanche-far", limit(loop(even(band(deep(far), "low", 900)))) * 0.7)
    save("avalanche-near", limit(loop(even(deep(cut(near, 0, 20))))))

    # The whole thing: the ice breaks, a far rumble comes closer, everything roars, and it settles
    whole = np.zeros(47 * RATE)
    def add(sound, at, volume, points):
        start = int(at * RATE)
        sound = sound[:len(whole) - start]
        whole[start:start + len(sound)] += sound / loud(sound) * volume * shape(len(sound), points)
    add(deep(ice), 0, 0.5, [(0, 0), (0.05, 1), (12, 0.9), (23, 0)])
    add(band(deep(far), "low", 900), 1.5, 1, [(0, 0), (10, 0.35), (22, 1), (30, 0.8), (42, 0)])
    add(deep(near), 9, 1.5, [(0, 0), (6, 0.18), (13, 0.7), (17, 1), (37, 1)])     # its own ending is real
    add(load(find(folder, FILES["ice"]))[int(11 * RATE):int(24 * RATE)], 21, 0.55, [(0, 0), (0.3, 1), (13, 0)])
    whole *= shape(len(whole), [(0, 1), (44, 1), (46.8, 0)])
    save("avalanche", limit(whole))


if __name__ == "__main__":
    steps(Path(sys.argv[1]))
    avalanche(Path(sys.argv[1]))
