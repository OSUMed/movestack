"""Generates the tutorials' background music: a warm, minimalist instrumental
synthesized from scratch, so it is wholly owned with no third-party license.

    uv run --with numpy python scripts/make-music.py   # writes out/quiet-joy.wav

Then encode it for the videos (see README): public/music/quiet-joy.m4a.
Soft electric-piano tones over a quiet pad, 72 BPM, four slow chords
(Fmaj9 - Am7 - Dm9 - Bbmaj7), a gentle arpeggio, a small reverb.
"""

import wave
from pathlib import Path

import numpy as np

SR = 44100
BPM = 72
BEAT = 60 / BPM
SECONDS = 80
rng = np.random.default_rng(7)


def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


# MIDI notes. Root low, then the chord tones.
CHORDS = [
    [41, 57, 60, 64, 67],  # Fmaj9: F2 | A3 C4 E4 G4
    [45, 57, 60, 64, 67],  # Am7:   A2 | A3 C4 E4 G4
    [38, 57, 60, 62, 65],  # Dm9:   D2 | A3 C4 D4 F4
    [46, 57, 62, 65, 69],  # Bbmaj7: Bb2 | A3 D4 F4 A4
]
BARS_PER_CHORD = 2
BAR = 4 * BEAT


def epiano(freq: float, dur: float, vel: float) -> np.ndarray:
    """A soft bell-like electric piano: a few decaying partials."""
    t = np.arange(int(dur * SR)) / SR
    env = np.exp(-t * 2.2) * (1 - np.exp(-t * 80))
    tone = (
        np.sin(2 * np.pi * freq * t)
        + 0.35 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t * 3)
        + 0.12 * np.sin(2 * np.pi * 3.01 * freq * t) * np.exp(-t * 5)
    )
    return vel * env * tone


def pad(freqs: list[float], dur: float) -> np.ndarray:
    """A quiet, slowly breathing pad of slightly detuned sines."""
    t = np.arange(int(dur * SR)) / SR
    attack = np.minimum(1, t / 1.6)
    release = np.minimum(1, (dur - t) / 1.6)
    out = np.zeros_like(t)
    for f in freqs:
        for detune in (-0.6, 0.6):
            out += np.sin(2 * np.pi * (f + detune) * t + rng.uniform(0, 6.28))
    breathe = 0.85 + 0.15 * np.sin(2 * np.pi * t / 6)
    return out * attack * release * breathe / (2 * len(freqs))


total = int(SECONDS * SR)
left = np.zeros(total + SR * 4)
right = np.zeros(total + SR * 4)


def place(sig: np.ndarray, at: float, pan: float) -> None:
    i = int(at * SR)
    n = min(len(sig), len(left) - i)
    left[i : i + n] += sig[:n] * (1 - pan) ** 0.5
    right[i : i + n] += sig[:n] * pan**0.5


# Arpeggio pattern over eighth notes (indexes into the chord's upper tones).
PATTERN = [1, 2, 3, 4, 3, 2, 3, 1]
t0 = 0.0
section = 0
while t0 < SECONDS:
    chord = CHORDS[section % len(CHORDS)]
    span = BARS_PER_CHORD * BAR
    place(pad([hz(n) for n in chord[1:]], span + 1.5), t0, 0.5)
    place(epiano(hz(chord[0]), span, 0.55), t0, 0.5)  # soft bass note
    for bar in range(BARS_PER_CHORD):
        for step, idx in enumerate(PATTERN):
            at = t0 + bar * BAR + step * BEAT / 2
            if at >= SECONDS:
                break
            vel = 0.22 + 0.06 * rng.random() - (0.05 if step % 2 else 0)
            place(epiano(hz(chord[idx]), 2.2, vel), at, 0.3 + 0.4 * rng.random())
    t0 += span
    section += 1


def reverb(x: np.ndarray) -> np.ndarray:
    """A small Schroeder reverb: parallel combs, then allpasses."""
    out = np.zeros_like(x)
    for delay, gain in ((1557, 0.77), (1617, 0.76), (1491, 0.75), (1422, 0.74)):
        y = np.copy(x)
        for i in range(delay, len(y)):
            y[i] += gain * y[i - delay]
        out += y
    for delay, gain in ((225, 0.5), (556, 0.5)):
        y = np.zeros_like(out)
        for i in range(len(out)):
            past = out[i - delay] if i >= delay else 0.0
            y_past = y[i - delay] if i >= delay else 0.0
            y[i] = -gain * out[i] + past + gain * y_past
        out = y
    return out / 4


def lowpass(x: np.ndarray, cutoff: float = 5200) -> np.ndarray:
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    for i in range(1, len(x)):
        y[i] = (1 - a) * x[i] + a * y[i - 1]
    return y


mix = []
for ch in (left, right):
    wet = reverb(ch[::2].repeat(2)[: len(ch)])  # cheaper reverb at half rate
    mix.append(lowpass(0.75 * ch + 0.35 * wet)[:total])
stereo = np.stack(mix, axis=1)
# Fade in and out; normalize to a quiet peak (the videos lower it further).
fade = np.ones(total)
fade[: SR * 2] = np.linspace(0, 1, SR * 2)
fade[-SR * 4 :] = np.linspace(1, 0, SR * 4)
stereo *= fade[:, None]
stereo *= 0.6 / np.max(np.abs(stereo))

out = Path(__file__).resolve().parent.parent / "out" / "quiet-joy.wav"
out.parent.mkdir(exist_ok=True)
with wave.open(str(out), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((stereo * 32767).astype("<i2").tobytes())
print(f"Wrote {out} ({SECONDS} s)")
