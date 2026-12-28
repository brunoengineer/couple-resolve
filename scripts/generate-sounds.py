"""Synthesizes the app's sound effects into assets/sounds/ (original sounds, no licensing issues).

Run:  python scripts/generate-sounds.py
Uses only the Python standard library. Mono, 22.05 kHz, 16-bit WAV, kept short and small.
"""
import math
import os
import random
import struct
import wave

RATE = 22050
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sounds')
random.seed(7)  # same output every run


def silence(seconds):
    return [0.0] * int(seconds * RATE)


def mix(base, layer, start=0.0, gain=1.0):
    """Adds `layer` into `base` starting at `start` seconds (extends base if needed)."""
    i0 = int(start * RATE)
    if len(base) < i0 + len(layer):
        base.extend([0.0] * (i0 + len(layer) - len(base)))
    for i, v in enumerate(layer):
        base[i0 + i] += v * gain
    return base


def tone(freq, seconds, wave_fn=math.sin, attack=0.01, decay=None, vibrato=0.0):
    n = int(seconds * RATE)
    decay = seconds if decay is None else decay
    out = []
    for i in range(n):
        t = i / RATE
        env = min(1.0, t / attack) * math.exp(-3.0 * t / decay)
        f = freq * (1 + vibrato * math.sin(2 * math.pi * 5 * t))
        out.append(wave_fn(2 * math.pi * f * t) * env)
    return out


def soft_saw(x):
    """A few harmonics of a sawtooth: warm, brass-like."""
    return sum(math.sin(k * x) / k for k in range(1, 6)) * 0.55


def bell(x):
    return math.sin(x) + 0.4 * math.sin(2.76 * x) + 0.2 * math.sin(5.4 * x)


def noise_burst(seconds, gain=1.0):
    n = int(seconds * RATE)
    return [random.uniform(-1, 1) * gain * math.exp(-12 * i / n) for i in range(n)]


def thump(freq=55, seconds=0.18):
    """Low heartbeat thump: a sine that drops in pitch."""
    n = int(seconds * RATE)
    out, phase = [], 0.0
    for i in range(n):
        t = i / RATE
        f = freq * (1.6 - 0.6 * i / n)
        phase += 2 * math.pi * f / RATE
        out.append(math.sin(phase) * math.exp(-14 * t))
    return out


def normalize(samples, peak=0.85):
    m = max(abs(s) for s in samples) or 1.0
    return [s / m * peak for s in samples]


def fade_out(samples, seconds=0.05):
    n = int(seconds * RATE)
    for i in range(min(n, len(samples))):
        samples[-1 - i] *= i / n
    return samples


def save(name, samples):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    data = fade_out(normalize(samples))
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s)) * 32767)) for s in data))
    print(f'{name}: {len(data) / RATE:.2f}s, {os.path.getsize(path) // 1024} KB')


def suspense():
    """3 s: heartbeat (lub-dub) under a drumroll that speeds up and gets louder."""
    out = silence(3.0)
    beat = 0.0
    while beat < 2.9:
        mix(out, thump(55), beat, 0.9)
        mix(out, thump(48, 0.15), beat + 0.22, 0.7)
        beat += 0.75 - beat * 0.08  # heart speeds up
    t = 0.0
    while t < 3.0:
        progress = t / 3.0
        mix(out, noise_burst(0.05, 0.15 + 0.45 * progress), t)
        t += 0.09 - 0.055 * progress  # roll speeds up
    return out


def win():
    """1.6 s fanfare: rising arpeggio, then a held major chord."""
    out = silence(1.6)
    for i, f in enumerate([523.25, 659.25, 783.99]):  # C5 E5 G5
        mix(out, tone(f, 0.22, soft_saw, decay=0.4), i * 0.12, 0.6)
    for f in [523.25, 659.25, 783.99, 1046.5]:
        mix(out, tone(f, 1.2, soft_saw, attack=0.03, decay=1.4, vibrato=0.004), 0.38, 0.4)
    return out


def tie():
    """1.3 s: two gentle bell chimes, a friendly 'both of you'."""
    out = silence(1.3)
    mix(out, tone(659.25, 1.0, bell, decay=0.7), 0.0, 0.6)
    mix(out, tone(659.25 * 1.5, 1.0, bell, decay=0.7), 0.25, 0.6)
    return out


def ticket():
    """0.9 s: quick sparkly ascending pings."""
    out = silence(0.9)
    for i, f in enumerate([880, 1108.7, 1318.5, 1760]):
        mix(out, tone(f, 0.35, bell, attack=0.002, decay=0.25), i * 0.09, 0.5)
    return out


def pop():
    """0.12 s soft pop for each good point appearing."""
    n = int(0.12 * RATE)
    out, phase = [], 0.0
    for i in range(n):
        f = 900 - 500 * i / n
        phase += 2 * math.pi * f / RATE
        out.append(math.sin(phase) * math.exp(-30 * i / n))
    return out


if __name__ == '__main__':
    save('suspense.wav', suspense())
    save('win.wav', win())
    save('tie.wav', tie())
    save('ticket.wav', ticket())
    save('pop.wav', pop())
