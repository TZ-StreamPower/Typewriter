#!/usr/bin/env python3
"""Synthesise the original Typewriter sound set (no recordings, no third-party audio).

Usage: python tools/generate_sounds.py   -> writes Typewriter/Resources/Sounds/*.wav
Mono, 16-bit, 44.1 kHz PCM. Deterministic (fixed seeds) so output is reproducible.
"""
import math, random, struct, wave, pathlib

SR = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / "Typewriter" / "Resources" / "Sounds"


def buf(seconds):
    return [0.0] * int(SR * seconds)


def add_noise_burst(b, start, dur, amp, rng, lp=0.35):
    """Filtered noise with exponential decay (a 'click' or 'scrape')."""
    n, y = int(SR * dur), 0.0
    s = int(SR * start)
    for i in range(n):
        if s + i >= len(b):
            break
        y += lp * (rng.uniform(-1, 1) - y)
        b[s + i] += amp * y * math.exp(-6.0 * i / n)


def add_tone(b, start, dur, freq, amp, decay=7.0, harmonics=((1, 1.0),)):
    s, n = int(SR * start), int(SR * dur)
    for i in range(n):
        if s + i >= len(b):
            break
        t = i / SR
        env = math.exp(-decay * i / n)
        v = sum(a * math.sin(2 * math.pi * freq * h * t) for h, a in harmonics)
        b[s + i] += amp * env * v


def normalise(b, peak=0.85):
    m = max(1e-9, max(abs(x) for x in b))
    fade = int(SR * 0.004)
    out = [x / m * peak for x in b]
    for i in range(min(fade, len(out))):          # avoid end clicks
        out[-1 - i] *= i / fade
    return out


def save(name, b):
    OUT.mkdir(parents=True, exist_ok=True)
    data = normalise(b)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, x)) * 32767)) for x in data))


def key(variant):
    rng = random.Random(100 + variant)
    b = buf(0.14)
    add_noise_burst(b, 0.000, 0.012, 1.0, rng, lp=0.7)                       # typebar hits platen
    add_tone(b, 0.001, 0.030, 1500 + 140 * variant, 0.45, 9, ((1, 1), (2.7, .3)))
    add_tone(b, 0.000, 0.060, 150 - 9 * variant, 0.65, 8)                    # body thunk
    add_noise_burst(b, 0.045 + 0.004 * variant, 0.010, 0.35, rng, lp=0.5)    # return spring
    return b


def space():
    rng = random.Random(7)
    b = buf(0.18)
    add_noise_burst(b, 0, 0.020, 0.9, rng, lp=0.4)
    add_tone(b, 0, 0.090, 95, 0.9, 6)
    add_tone(b, 0.002, 0.050, 420, 0.25, 9)
    return b


def tick():
    rng = random.Random(3)
    b = buf(0.04)
    add_noise_burst(b, 0, 0.008, 1.0, rng, lp=0.8)
    add_tone(b, 0, 0.015, 2600, 0.3, 10)
    return b


def lever():
    rng = random.Random(11)
    b = buf(0.16)
    add_noise_burst(b, 0, 0.030, 0.8, rng, lp=0.3)
    add_tone(b, 0.004, 0.100, 210, 0.8, 6, ((1, 1), (1.5, .4)))
    return b


def slide():
    """Carriage ratchet sweep + end-stop thunk (about 0.62 s)."""
    rng = random.Random(21)
    b = buf(0.62)
    t = 0.0
    while t < 0.46:
        add_noise_burst(b, t, 0.006, 0.55, rng, lp=0.8)
        t += 0.011 + 0.0015 * rng.random()
    add_noise_burst(b, 0, 0.46, 0.12, rng, lp=0.15)                           # rolling friction
    add_noise_burst(b, 0.47, 0.030, 0.9, rng, lp=0.3)
    add_tone(b, 0.47, 0.120, 120, 0.9, 6)                                     # end stop
    return b


def paper():
    rng = random.Random(31)
    b = buf(0.26)
    for k in range(5):
        add_noise_burst(b, 0.015 + k * 0.032, 0.007, 0.6, rng, lp=0.7)
    add_noise_burst(b, 0, 0.22, 0.10, rng, lp=0.12)
    return b


def bell():
    b = buf(1.5)
    for f, a in ((2093, 1.0), (2093 * 2.76, .45), (2093 * 5.4, .2), (2093 * 1.504, .3)):
        add_tone(b, 0, 1.5, f, a, 4.2)
    rng = random.Random(5)
    add_noise_burst(b, 0, 0.006, 0.6, rng, lp=0.9)
    return b


def jam():
    rng = random.Random(9)
    b = buf(0.1)
    add_noise_burst(b, 0, 0.018, 0.8, rng, lp=0.25)
    add_tone(b, 0, 0.050, 180, 0.7, 10)
    return b


if __name__ == "__main__":
    for v in range(4):
        save(f"key{v + 1}", key(v))
    save("space", space()); save("tick", tick()); save("lever", lever())
    save("slide", slide()); save("paper", paper()); save("bell", bell()); save("jam", jam())
    print("wrote", len(list(OUT.glob("*.wav"))), "files to", OUT)
