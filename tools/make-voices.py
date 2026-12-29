"""Records every radio line in data/missions.js. Players do not need this file.

    python tools/make-voices.py MODEL_FOLDER [new]      new: only the lines that have no recording yet, which is much faster

It writes one small sound file per line to assets/voices and the list to data/voices.js.
Needs ffmpeg, node, and: pip install kokoro-onnx scipy
MODEL_FOLDER holds kokoro.onnx (onnx/model.onnx) and the voices/*.bin files listed in CAST, from
https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX (Apache-2.0).
The voices are made by a computer. They are not recordings of a real person.
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, resample, sosfilt
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "voices"
RATE = 24000
# Each voice is a mix of voices from the model, so nobody else has exactly the same one.
CAST = {
    "Juno": {"mix": {"af_heart": 0.7, "af_bella": 0.3}, "calm": 0.98, "excited": 1.08, "pause": 0.2},
    "Pip": {"mix": {"af_bella": 0.6, "af_heart": 0.4}, "calm": 0.9, "excited": 0.98, "pause": 0.22},
    "Wren": {"mix": {"af_kore": 0.8, "af_nicole": 0.2}, "calm": 0.93, "excited": 1.0, "pause": 0.2},
    "Foreman": {"mix": {"am_onyx": 0.75, "bm_george": 0.25}, "calm": 0.92, "excited": 0.92, "pause": 0.4},
}


def band(sound, low, high, order=4):
    return sosfilt(butter(order, [low, high], "bandpass", fs=RATE, output="sos"), sound)


def level(sound, loud=0.13):
    talking = np.abs(sound) > 0.02
    return sound * loud / np.sqrt(np.mean(sound[talking] ** 2))


def juno(sound, rng):
    """A person on a good headset: a bit thin, a bit warm, with faint static."""
    sound = level(band(sound, 260, 5200))
    sound = np.tanh(sound * 2.4) / 1.9
    static = band(rng.normal(0, 1, len(sound)), 900, 4200)
    return sound + static * 0.0035


def foreman(sound, rng):
    """A huge machine that learned to talk: lower, doubled, buzzing and echoing in steel."""
    deep = resample(sound, int(len(sound) / 0.84))
    t = np.arange(len(deep)) / RATE
    buzz = deep * (0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 47 * t)))
    buzz = band(buzz, 60, 6000, 2)
    under = np.interp(np.arange(len(deep)) * 0.97, np.arange(len(deep)), deep)
    mixed = level(deep * 0.8 + buzz * 0.5 + under * 0.22)
    long = np.concatenate([mixed, np.zeros(int(RATE * 0.7))])
    for delay, loud in ((0.011, 0.4), (0.093, 0.14), (0.21, 0.09)):
        step = int(delay * RATE)
        long[step:] += long[:-step] * loud
    return np.tanh(level(long) * 2.2) / 1.7


def pip(sound, rng):
    """A small, shy robot far away: higher, with a thin metal ring and a weak radio."""
    high = resample(sound, int(len(sound) / 1.24))
    t = np.arange(len(high)) / RATE
    ring = high * np.sin(2 * np.pi * 88 * t)
    step = int(0.006 * RATE)
    tin = high.copy()
    tin[step:] += high[:-step] * 0.55
    sound = level(band(tin * 0.8 + ring * 0.5, 420, 4300))
    static = band(rng.normal(0, 1, len(sound)), 900, 4200) * (1 + 0.8 * np.sin(2 * np.pi * 0.7 * t))
    return np.tanh(sound * 2.2) / 1.8 + static * 0.007


def wren(sound, rng):
    """Not over the radio: she is right in front of us, with water all around her."""
    sound = level(band(sound, 110, 10500, 2), 0.12)
    long = np.concatenate([sound, np.zeros(int(RATE * 0.25))])
    for delay, loud in ((0.017, 0.10), (0.041, 0.05)):
        step = int(delay * RATE)
        long[step:] += long[:-step] * loud
    return np.tanh(long * 1.5) / 1.4


# Lines that need more time than the others
SLOW = {"You... made it.": 0.8}
EFFECTS = {"Wren": wren, "Juno": juno, "Pip": pip, "Foreman": foreman}


def parts(text):
    """Sentences, for a breath between them. Very short ones stay with the next, because alone they sound odd."""
    out, short = [], ""
    for bit in re.split(r"(?<=[.!?]) +", text):
        short = f"{short} {bit}".strip()
        if len(short.split()) > 2:
            out.append(short)
            short = ""
    if short:
        out[-1:] = [f"{out[-1]} {short}"] if out else [short]
    return out


def lines():
    script = """import('./data/missions.js').then(({ MISSIONS }) => { const out = [];
      const look = (v) => { if (!v || typeof v !== 'object') return;
        for (const [k, x] of Object.entries(v)) if (k === 'say' && typeof x[0]?.[0] === 'string' || k === 'backupSay') out.push(...x); else look(x); };
      look(MISSIONS); console.log(JSON.stringify(out)); })"""
    found = json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))
    return list(dict.fromkeys(map(tuple, found)))


def main():
    models = Path(sys.argv[1])
    names = {n for c in CAST.values() for n in c["mix"]}
    np.savez(models / "voices.npz", **{n: np.fromfile(models / f"{n}.bin", np.float32).reshape(510, 1, 256) for n in names})
    kokoro = Kokoro(str(models / "kokoro.onnx"), str(models / "voices.npz"))
    OUT.mkdir(parents=True, exist_ok=True)
    listed, keep = {}, set()
    old_list = {}
    if "new" in sys.argv[2:]:
        old_list = {json.loads(a): json.loads(b) for a, b in re.findall(r'^  (".*?"): (\{.*\}),$', (ROOT / "data" / "voices.js").read_text(), re.M)}
    for who, text in lines():
        have = old_list.get(text)
        if have and (OUT / have["file"]).exists():
            listed[text] = have
            keep.add(have["file"])
            continue
        cast = CAST[who]
        style = sum(kokoro.get_voice_style(n) * w for n, w in cast["mix"].items())
        pieces = [np.zeros(int(RATE * 0.08))]
        for part in parts(text):
            sound, rate = kokoro.create(part, voice=style, speed=SLOW.get(text) or cast["excited" if "!" in part else "calm"], lang="en-us")
            assert rate == RATE
            pieces += [sound, np.zeros(int(RATE * cast["pause"]))]
        pieces[-1] = np.zeros(int(RATE * 0.1))
        sound = np.concatenate(pieces)
        sound = EFFECTS[who](sound, np.random.default_rng(1))
        sound = np.clip(sound, -0.98, 0.98).astype(np.float32)
        file = who.lower() + "-" + "-".join(re.findall(r"[a-z0-9]+", text.lower().replace("'", ""))[:6]) + ".mp3"
        assert file not in keep, file
        keep.add(file)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                        "-b:a", "56k", str(OUT / file)], input=sound.tobytes(), check=True)
        listed[text] = {"file": file, "seconds": round(len(sound) / RATE, 2)}
        print(f"{len(sound) / RATE:5.1f} s  {file}")
    for old in OUT.glob("*.mp3"):
        if old.name not in keep:
            old.unlink()
    (ROOT / "data" / "voices.js").write_text(
        "// Which recording belongs to which radio line. Made by tools/make-voices.py, so do not edit it by hand.\n"
        "export const VOICES = {\n" + "".join(f"  {json.dumps(t)}: {json.dumps(v)},\n" for t, v in listed.items()) + "};\n")


main()
