"""
Synthesises the reel's sound: assets/music/bg-beat.mp3 and assets/sfx/*.mp3.

Every sample is computed here from sine waves and seeded noise, so the audio is original and
free to use anywhere: nothing is downloaded and nothing is sampled from a recording.
Run once (the results are committed); run again only to change the sound.

    python make_assets.py
"""

from __future__ import annotations

import array
import math
import os
import random
import wave

from studio_tools import ASSETS, find_tool, run

RATE = 44100
TAU = math.tau


def silence(seconds: float) -> list[float]:
    return [0.0] * int(seconds * RATE)


def add(track: list[float], sound: list[float], at: float, gain: float = 1.0) -> None:
    start = int(at * RATE)
    for i, value in enumerate(sound):
        j = start + i
        if j >= len(track):
            break
        track[j] += value * gain


def tone(freq: float, seconds: float, decay: float = 6.0, harmonics: tuple[float, ...] = (1.0,), attack: float = 0.004) -> list[float]:
    """A note with an exponential tail. `harmonics` are the levels of the 1st, 2nd, 3rd... partials."""
    out = []
    for i in range(int(seconds * RATE)):
        t = i / RATE
        env = min(1.0, t / attack) * math.exp(-decay * t)
        out.append(env * sum(level * math.sin(TAU * freq * (n + 1) * t) for n, level in enumerate(harmonics)))
    return out


def sweep(f0: float, f1: float, seconds: float, decay: float) -> list[float]:
    """A sine whose pitch glides from f0 to f1 (kick drums, pops)."""
    out, phase = [], 0.0
    for i in range(int(seconds * RATE)):
        t = i / RATE
        freq = f1 + (f0 - f1) * math.exp(-t * 28)
        phase += TAU * freq / RATE
        out.append(math.sin(phase) * math.exp(-decay * t))
    return out


def noise(seconds: float, decay: float, rng: random.Random, bright: float = 1.0) -> list[float]:
    """Seeded noise burst. `bright` 1 keeps it hissy (hats); lower values round it off (snares, whooshes)."""
    out, last = [], 0.0
    for i in range(int(seconds * RATE)):
        t = i / RATE
        last += bright * (rng.uniform(-1, 1) - last)
        out.append(last * math.exp(-decay * t))
    return out


def save(track: list[float], path: str, peak: float = 0.89, bitrate: str = "128k") -> None:
    top = max(1e-9, max(abs(v) for v in track))
    pcm = array.array("h", (int(max(-1.0, min(1.0, v / top * peak)) * 32767) for v in track))
    wav = path[:-4] + ".wav"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(wav, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(pcm.tobytes())
    run([find_tool("ffmpeg"), "-y", "-loglevel", "error", "-i", wav, "-codec:a", "libmp3lame", "-b:a", bitrate, path])
    os.remove(wav)
    print(f"  {os.path.relpath(path, ASSETS)}  {len(track) / RATE:.1f}s")


def fade(track: list[float], seconds_in: float, seconds_out: float) -> None:
    a, b = int(seconds_in * RATE), int(seconds_out * RATE)
    for i in range(min(a, len(track))):
        track[i] *= i / a
    for i in range(min(b, len(track))):
        track[-1 - i] *= i / b


NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hz(name: str) -> float:
    """'A3' -> 220.0"""
    return 440.0 * 2 ** ((NOTE[name[0]] + (int(name[1:]) - 4) * 12 - 9) / 12)


def beat() -> list[float]:
    """A four-bar, 100 BPM loop (kick, clap, hats, bass, soft keys), repeated to 96 seconds."""
    rng = random.Random(7)
    step = 60 / 100 / 4  # one sixteenth note
    bar = step * 16
    loop = silence(bar * 4)
    kick = sweep(150, 46, 0.32, 9)
    clap = [a + 0.5 * b for a, b in zip(noise(0.2, 22, rng, 0.45), tone(190, 0.2, 26))]
    hat = noise(0.05, 70, rng, 1.0)
    chords = [("A2", ["A3", "C4", "E4"]), ("F2", ["F3", "A3", "C4"]), ("C3", ["G3", "C4", "E4"]), ("G2", ["G3", "B3", "D4"])]
    for b, (root, notes) in enumerate(chords):
        t0 = b * bar
        for s in (0, 6, 10):
            add(loop, kick, t0 + s * step, 0.95)
        for s in (4, 12):
            add(loop, clap, t0 + s * step, 0.5)
        for s in range(0, 16, 2):
            add(loop, hat, t0 + s * step + (0.012 if s % 4 else 0), 0.16 if s % 4 else 0.24)
        for s, length in ((0, 3), (6, 2), (10, 3), (14, 1.5)):
            add(loop, tone(hz(root), step * length, 3.5, (1.0, 0.35, 0.1)), t0 + s * step, 0.5)
        for s in (0, 3, 8, 11):
            for n in notes:
                add(loop, tone(hz(n), 0.5, 7, (1.0, 0.25, 0.12, 0.05)), t0 + s * step, 0.13)
        add(loop, tone(hz(notes[2]) * 2, 0.7, 5, (1.0, 0.2)), t0 + 14 * step, 0.1)
    track = loop * 10
    fade(track, 0.4, 2.0)
    return track


def effects() -> dict[str, list[float]]:
    rng = random.Random(11)
    out: dict[str, list[float]] = {}

    horn = silence(0.5)
    for at in (0.0, 0.24):
        for f in (440, 554):
            add(horn, [v * min(1.0, i / 200) * min(1.0, (7000 - i) / 400) for i, v in enumerate(tone(f, 0.16, 0.5, (1.0, 0.5, 0.3, 0.2)))], at, 0.5)
    out["beep"] = horn

    ting = silence(1.0)
    add(ting, tone(1760, 1.0, 5, (1.0, 0.0, 0.3)), 0)
    add(ting, tone(2637, 0.8, 7), 0, 0.5)
    out["ting"] = ting

    whoosh, last = [], 0.0
    n = int(0.55 * RATE)
    for i in range(n):
        p = i / n
        cutoff = 0.03 + 0.5 * math.sin(math.pi * p) ** 2
        last += cutoff * (rng.uniform(-1, 1) - last)
        whoosh.append(last * math.sin(math.pi * p) ** 1.5)
    out["whoosh"] = whoosh

    out["pop"] = [v * min(1.0, i / 60) for i, v in enumerate(sweep(300, 900, 0.12, 30))]

    cash = silence(0.9)
    add(cash, noise(0.04, 60, rng, 0.9), 0, 0.5)
    add(cash, tone(1319, 0.5, 9, (1.0, 0.3)), 0.02, 0.7)
    add(cash, tone(1976, 0.7, 6, (1.0, 0.3)), 0.13, 0.8)
    add(cash, tone(2637, 0.6, 7), 0.13, 0.35)
    out["cash"] = cash

    alert = silence(0.75)
    for k in range(3):
        add(alert, tone(880 if k % 2 == 0 else 660, 0.2, 4, (1.0, 0.4, 0.2)), k * 0.22, 0.8)
    out["alert"] = alert

    success = silence(1.2)
    for k, name in enumerate(("C5", "E5", "G5", "C6")):
        add(success, tone(hz(name), 0.7, 5, (1.0, 0.3, 0.1)), k * 0.09, 0.7)
    out["success"] = success

    out["tick"] = tone(2100, 0.05, 90, (1.0, 0.4))
    return out


def main() -> None:
    print("Synthesising audio into assets/ ...")
    save(beat(), os.path.join(ASSETS, "music", "bg-beat.mp3"), peak=0.8, bitrate="96k")
    for name, sound in effects().items():
        save(sound, os.path.join(ASSETS, "sfx", f"{name}.mp3"))


if __name__ == "__main__":
    main()
