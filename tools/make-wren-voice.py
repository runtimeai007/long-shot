"""Records Wren's lines. Players do not need this file.

    python tools/make-wren-voice.py KOKORO_FOLDER CHATTERBOX_FOLDER

The other voices come from tools/make-voices.py. Wren stands right in front of us, without a radio, so she needs a voice
that sounds more like a real person. Two computer voices work together, and no real person was recorded for it:
Kokoro reads a short text, and Chatterbox then says the line with that voice, but with more feeling.
KOKORO_FOLDER is explained in tools/make-voices.py. CHATTERBOX_FOLDER holds tokenizer.json and the folder onnx, from
https://huggingface.co/onnx-community/chatterbox-ONNX (MIT). Needs ffmpeg, and: pip install kokoro-onnx tokenizers scipy
"seed" picks the take, but it still sounds a little different every time. So a line that has a recording is left alone:
the player picked that one by ear. Add "again" at the end to record it again anyway.
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro
from scipy.signal import butter, sosfiltfilt
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parent.parent
RATE = 24000
VOICE = "af_sarah"
READS = "Well, that was close! I told you I could do it, didn't I? Come on, let's get out of here, before they find us. I'm cold, I'm wet, and I really need a coffee."
# feel: how much feeling, 0.5 is normal
LINES = {"Got the plans, didn't I?": {"seed": 1, "feel": 0.7}}
START, STOP = 6561, 6562


class Talker:
    def __init__(self, folder):
        self.listen, self.words, self.think, self.speak = (ort.InferenceSession(str(folder / "onnx" / f"{n}.onnx"), providers=["CPUExecutionProvider"])
                                                           for n in ("speech_encoder", "embed_tokens", "language_model", "conditional_decoder"))
        self.letters = Tokenizer.from_file(str(folder / "tokenizer.json"))

    def say(self, text, like, seed, feel, heat=0.8):
        rng = np.random.default_rng(seed)
        feel = np.array([feel], np.float32)
        ids = np.array([self.letters.encode(text).ids], np.int64)
        spots = np.where(ids >= START, 0, np.arange(ids.shape[1])[None] - 1)
        voice, before, who, how = self.listen.run(None, {"audio_values": like[None].astype(np.float32)})
        now = np.concatenate((voice, self.words.run(None, {"input_ids": ids, "position_ids": spots, "exaggeration": feel})[0]), 1)
        seen = np.ones(now.shape[:2], np.int64)
        past = {f"past_key_values.{i}.{k}": np.zeros((1, 16, 0, 64), np.float32) for i in range(30) for k in ("key", "value")}
        out = [START]
        for i in range(400):
            guess, *new = self.think.run(None, {"inputs_embeds": now, "attention_mask": seen, **past})
            guess = guess[0, -1].astype(np.float64)
            used = np.unique(out)
            guess[used] = np.where(guess[used] < 0, guess[used] * 1.2, guess[used] / 1.2)
            chance = np.exp((guess - guess.max()) / heat)
            chance[chance < chance.max() * 0.05] = 0
            out.append(int(rng.choice(len(chance), p=chance / chance.sum())))
            if out[-1] == STOP:
                break
            now = self.words.run(None, {"input_ids": np.array([[out[-1]]], np.int64), "position_ids": np.array([[i + 1]], np.int64), "exaggeration": feel})[0]
            seen = np.ones((1, seen.shape[1] + 1), np.int64)
            past = dict(zip(past, new))
        sounds = np.array([[t for t in out if t < START]], np.int64)
        return self.speak.run(None, {"speech_tokens": np.concatenate((before, sounds), 1), "speaker_embeddings": who, "speaker_features": how})[0].squeeze()


def clean(sound):
    """Only cut, made evenly loud and faded. No effect: that would make her sound like a machine again."""
    sound = sosfiltfilt(butter(2, [80, 11000], "bandpass", fs=RATE, output="sos"), sound)
    loud = np.flatnonzero(np.abs(sound) > 0.012)
    sound = sound[max(0, loud[0] - int(RATE * 0.06)): loud[-1] + int(RATE * 0.18)]
    sound *= 0.12 / np.sqrt(np.mean(sound[np.abs(sound) > 0.02] ** 2))
    sound *= min(1, 0.95 / np.abs(sound).max())
    n = int(RATE * 0.03)
    sound[:n] *= np.linspace(0, 1, n)
    sound[-3 * n:] *= np.linspace(1, 0, 3 * n)
    return sound.astype(np.float32)


def main():
    kokoro, folder = Path(sys.argv[1]), Path(sys.argv[2])
    listing = ROOT / "data" / "voices.js"
    todo = {text: how for text, how in LINES.items() if "again" in sys.argv[3:] or f"  {json.dumps(text)}:" not in listing.read_text()}
    if not todo:
        return print("Every line has a recording.")
    np.savez(kokoro / "wren.npz", **{VOICE: np.fromfile(kokoro / f"{VOICE}.bin", np.float32).reshape(510, 1, 256)})
    reader = Kokoro(str(kokoro / "kokoro.onnx"), str(kokoro / "wren.npz"))
    like, _ = reader.create(READS, voice=reader.get_voice_style(VOICE), speed=1.0, lang="en-us")
    talker = Talker(folder)
    for text, how in todo.items():
        sound = clean(talker.say(text, like, **how))
        file = "wren-" + "-".join(re.findall(r"[a-z0-9]+", text.lower().replace("'", ""))[:6]) + ".mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "96k", str(ROOT / "assets" / "voices" / file)], input=sound.tobytes(), check=True)
        line = f'  {json.dumps(text)}: {json.dumps({"file": file, "seconds": round(len(sound) / RATE, 2)})},\n'
        old = "".join(x for x in listing.read_text().splitlines(True) if not x.startswith(f"  {json.dumps(text)}:"))
        listing.write_text(old.replace("};\n", line + "};\n"))
        print(f"{len(sound) / RATE:5.2f} s  {file}")


main()
