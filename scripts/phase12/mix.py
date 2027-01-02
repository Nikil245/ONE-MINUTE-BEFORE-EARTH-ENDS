"""Offline stereo mix, run in .phase12. Render 48 kHz PCM ahead of the final limiter."""

import json
from glob import glob

import numpy as np
from scipy import signal as s
from scipy.io import wavfile as wav

sr = 48000


def times(n):
    return np.arange(int(sr * n)) / sr


def gain(db):
    return 10 ** (db / 20)


def envelope(t, *pairs):
    a, b = zip(*pairs)
    return np.interp(t, a, b)


def filter_(x, lo, hi):
    return s.sosfilt(s.butter(2, [lo, hi], btype="bandpass", fs=sr, output="sos"), x)


rng = np.random.default_rng(60)


def noise(t, lo, hi):
    x = filter_(rng.standard_normal(len(t)), lo, hi)
    return x / np.std(x)


def osc(t, hz):
    return np.sin(2 * np.pi / sr * np.cumsum(t * 0 + hz))


def read(f):
    rate, a = wav.read(f)
    if a.dtype == np.int16:
        a = a / 32768
    return s.resample_poly(a, sr, rate, axis=0) if rate != sr else a


T = times(68)
music = read(glob("music-68s-*.wav")[0])
music *= gain(
    envelope(
        T,
        (0, -8),
        (2.78, -12),
        (3, -4),
        (6, 2),
        (9, 4),
        (12.1, 3),
        (14.4, 2),
        (15, -4.5),
        (26.8, -4.5),
        (27.5, 1),
        (33, 2),
        (37, 1),
        (38, 0),
        (40, 4),
        (47, 4),
        (49.6, 3),
        (50, -4),
        (60, -4.5),
        (62, -3),
        (66, 1),
        (68, 0),
    )
)[:, None]
out = np.zeros_like(music)


def add(t, x, db, pan=0, attack=0.005, release=0.025):
    a = round(sr * t)
    x = x[: len(T) - a]
    u = np.arange(len(x)) / sr
    v = np.clip(np.minimum(u / attack, (u[-1] - u) / release), 0, 1)
    out[a : a + len(u)] += x[:, None] * (gain(db) * v[:, None]) * np.sqrt([1 - pan, 1 + pan])


def whoosh(at, secs, level, pan=0):
    t = times(secs)
    u = t / secs
    x = (
        noise(t, 60, 380) * (np.sin(np.pi * u) ** 3)
        + 0.15 * noise(t, 900, 8000) * np.sin(np.pi * u) ** 7
    )
    add(at - secs * 0.56, x, level, pan)


def hit(at, db, secs=1, weight=1):
    t = times(secs)
    x = osc(t, (46 + 91 * np.exp(-t * 28)) * weight) * np.exp(-5 * t / secs)
    x += 0.41 * noise(t, 56, 152) * np.exp(-6 * t / secs) + 0.24 * noise(t, 480, 5500) * np.exp(
        -24 * t / secs
    )
    add(at, x, db)


def heart(at, db):
    for a, level, h in [(at, db, 68), (at + 0.176, db - 4, 83)]:
        t = times(0.29)
        add(
            a,
            (osc(t, h + 52 * np.exp(-t * 21)) + 0.39 * noise(t, 55, 144)) * np.exp(-t * 15),
            level,
            attack=0.016,
        )


def tick(at, level, h=980):
    t = times(0.26)
    add(
        at,
        (osc(t, h) + 0.27 * osc(t, h * 2.01)) * np.exp(-t * 19)
        + 0.6 * noise(t, 1000, 6800) * np.exp(-t * 130),
        level,
    )


def siren(at, d, db):
    t = times(d)
    h = 568 + 164 * np.sin(3.35 * t - 1.55)
    for k, pan in [(1, 0.55), (1.015, -0.55)]:
        add(
            at,
            (osc(t, h * k) + 0.36 * osc(t, h * k * 2) + 0.14 * osc(t, h * k * 3)),
            db,
            pan,
            attack=0.51,
            release=0.7,
        )


def motor(a, n, db, curve):
    t = times(n)
    hz = envelope(t, *curve)
    amp = envelope(t, (0, 0.25), (0.28, 0.85), (0.7, 1), (n - 0.18, 0.83), (n, 0.36))
    x = sum(osc(t, hz * k * (1 + 0.002 * np.sin(63 * t))) / k**0.89 for k in range(1, 12))
    add(a, amp * (x + 0.45 * noise(t, 43, 260) + 0.12 * noise(t, 600, 2300)), db, release=0.21)


for at in (0, 1, 2):
    heart(at + 0.04, -14)
    tick(at + 0.017, -23)
t = times(3.3)
add(0, noise(t, 36, 175) * (0.3 + t / 4), -22)
whoosh(2.87, 0.62, -21)
# Impact and the matching reversed pressure wave.
hit(3, -5, 2.9)
t = times(3)
for pan in [-0.78, 0.78]:
    blast = (
        noise(t, 42, 138) * 0.68 + noise(t, 185, 580) * 0.3 + noise(t, 610, 8200) * 0.18 * np.exp(-t * 2)
    ) * np.exp(-0.85 * t)
    add(3.04, blast, -13, pan, attack=0.074, release=0.5)
    add(6.47, blast[::-1], -21, -pan, release=0.11)
for i in range(61):
    q = rng.uniform(0.24, 2.86)
    t = times(rng.uniform(0.08, 0.44))
    x = noise(t, 110, 500 + i * 23) * np.exp(-t * 19)
    level = rng.uniform(-36, -23)
    pan = rng.uniform(-0.92, 0.92)
    add(3 + q, x, level, pan)
    add(6.27 + 3 - q, x[::-1], level - 5, -pan, release=0.006)
whoosh(6, 0.77, -17)
tick(6, -21, 1540)
hit(9.47, -18, 1.8)
whoosh(11.36, 1.3, -25)
heart(12.07, -13)
t = times(3.1)
add(11.97, noise(t, 440, 3800), -39, attack=0.43, release=0.31)
whoosh(14.95, 0.89, -20)
hit(15, -11)
for a, n in [(17.54, 7), (43.59, 11)]:
    for j in range(n):
        hit(a + j * 0.226, -19, 0.14, 2.7)
hit(19.59, -19, 0.28, 3.6)
hit(20.99, -13, 0.28, 1.86)
motor(
    20.81, 2.5, -22, [(0, 49), (0.4, 102), (0.96, 154), (1, 122), (1.56, 173), (2.24, 104), (2.85, 175)]
)
t = times(1.03)
add(
    21.59,
    (osc(t, 1280 + 235 * np.sin(3.75 * t) + 22 * np.sin(75 * t)) + 0.83 * noise(t, 1270, 3200))
    * np.sin(t * 3.04),
    -24,
    0.31,
)
hit(23.23, -8, 0.88)
t = times(0.86)
add(23.23, (noise(t, 100, 750) + 0.7 * noise(t, 2200, 7800)) * np.exp(-6 * t), -16, -0.17)
siren(24, 3.8, -32)
hit(27, -10, 1.39)
t = times(0.9)
add(29.1, noise(t, 84, 489) + osc(t, 81 + 12 * t), -25)
tick(29.71, -23, 1490)
hit(30, -14, 1.82)
for j in range(10):
    tick(30 + j, -35, 1700 - j * 59)
t = times(10)
add(30, osc(t, 73) + 0.4 * osc(t, 146.4) + 0.16 * noise(t, 200, 800), -28, attack=0.2, release=0.71)
whoosh(32, 0.86, -24, 0.48)
tick(34.12, -25, 1100)
whoosh(36, 0.6, -27)
whoosh(37.5, 1, -25)
hit(37.5, -14)
heart(39, -16)
siren(41, 8.6, -37)
whoosh(46, 0.81, -24)
heart(47.57, -13)
heart(48.5, -14)
heart(49.23, -14)
hit(50, -10)
siren(49.7, 3.1, -31)
for i in range(3):
    tick(50 + i, -23)
whoosh(51, 0.48, -22)
motor(52.31, 2.54, -25, [(0, 99), (0.5, 163), (0.69, 134), (2, 213), (2.54, 190)])
whoosh(54.55, 0.52, -20)
tick(55.82, -19, 1370)
tick(55.95, -23, 1890)
hit(56, -11, 0.63, 2)
hit(56.59, -10, 1.53)
t = times(2.14)
for p in (-0.7, 0.7):
    add(56.42, (noise(t, 56, 360) + 0.36 * noise(t, 570, 7800)) * (1 - t / 2.16), -20, p, 0.28, 0.34)
whoosh(57.59, 0.55, -22)
hit(58.5, -12, 1.6)
whoosh(59.48, 0.79, -23)
heart(60.49, -14)
hit(62, -10, 2.8)
# Dialogue, including the original in-game lines, and short room reflections.
bank = read("story.wav")
with open("../src/story/lines.json") as cues:
    lines = {x["key"]: x for x in json.load(cues)}
duck = np.zeros_like(T)
for key, at in [
    (0, 0.1),
    (1, 6.51),
    ("badge", 34.45),
    ("family", 40.13),
    ("run", 43.34),
    (2, 50.43),
    (3, 52.84),
    (4, 57.86),
]:
    if isinstance(key, int):
        x = read(f"vo{key}.wav")
        x = x[int(sr * (0.354 if key in [2, 3] else 0.216)) :]
        x = s.resample_poly(x, 106, 100)
    else:
        info = lines[key]
        x = bank[round(sr * info["offset"]) : round(sr * (info["offset"] + info["duration"]))]
    x = filter_(x, 66, 10600)
    x = x + 0.23 * filter_(x, 1650, 5700)
    x = np.tanh(x * (0.22 / np.sqrt(np.mean(x**2))))
    x = x[: np.where(abs(x) > 0.012)[0][-1] + 3400]
    x *= 0.151 / np.sqrt(np.mean(x * x))
    print(key, at, round(at + len(x) / sr, 2))
    add(at, x, 0)
    for i in range(12):
        add(at + 0.032 + i * 0.023, x, -27 - i * 1.32, (-1) ** i * 0.73)
    end = at + len(x) / sr
    duck = np.maximum(duck, envelope(T, (at - 0.18, 0), (at, 1), (end - 0.07, 1), (end + 0.28, 0)))
out += music * gain(-6.4 * duck[:, None])
out *= envelope(
    T, (0, 0.25), (0.022, 1), (60.94, 1), (61.16, 0), (61.995, 0), (62.012, 1), (67.72, 1), (68, 0)
)[:, None]
wav.write("mix.wav", sr, out.astype("float32"))
