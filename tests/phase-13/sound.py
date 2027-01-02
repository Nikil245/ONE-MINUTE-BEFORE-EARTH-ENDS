"""Render the stereo victory stem from the original Sound reel in .phase13."""

from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy import signal

rate = 48000
sr, raw = wavfile.read(next(Path(".phase13").glob("music-17s-*.wav")))
assert sr == rate
raw = raw.astype(float) / 32768
mix = np.zeros((rate * 12, 2))
rng = np.random.default_rng(13)


def time(d):
    return np.arange(round(rate * d)) / rate


def layer(at, x, level, fade=0.007, tail=0.08, pan=0):
    n = round(at * rate)
    t = np.arange(len(x)) / rate
    env = np.clip(np.minimum(t / fade, (t[-1] - t) / tail), 0, 1) * 10 ** (level / 20)
    v = x if x.ndim == 2 else x[:, None]
    mix[n : n + len(t)] += v * env[:, None] * np.sqrt([1 - pan, 1 + pan])


def noise(t, low, high):
    x = signal.sosfilt(
        signal.butter(2, [low, high], btype="bandpass", output="sos", fs=rate),
        rng.normal(size=len(t)),
    )
    return x / x.std()


def tone(t, hz):
    return np.sin(2 * np.pi * np.cumsum(t * 0 + hz) / rate)


def slam(at, amp, pitch, d):
    t = time(d)
    hz = pitch * (1 + 1.83 * np.exp(-t * 28))
    x = (
        tone(t, hz)
        + 0.46 * tone(t, hz * 2)
        + 0.32 * tone(t, hz * 3.01)
        + 0.28 * noise(t, 68, 197)
    )
    layer(at, x * np.exp(-5 * t / d), amp, 0.003)


slam(0.06, -22, 88, 0.44)
layer(0.41, raw[: int(rate * 4.38)], -8, 0.012, 0.3)
slam(0.51, -17, 51, 1.2)
for p in [-0.72, 0.72]:
    t = time(4.48)
    swell = np.interp(
        t, [0, 0.27, 1.4, 1.95, 3.44, 4.36, 4.48], [0, 0.74, 0.53, 1, 0.63, 1, 0]
    )
    layer(
        0.39,
        (noise(t, 43, 200) + 0.31 * noise(t, 225, 1200) + 0.11 * noise(t, 1600, 6200))
        * swell,
        -25,
        0.11,
        0.1,
        p,
    )
t = time(2.87)
layer(
    2,
    (tone(t, 74 + 42 * t**2) + 0.34 * tone(t, 220 + 103 * t**2)) * (t / 2.87) ** 1.5,
    -23,
    0.19,
    0.128,
)
layer(3.15, raw[int(2.67 * rate) : int(4.38 * rate)], -2, 0.09, 0.18, -0.54)
# Leave 330 ms of vacuum before the nose reaches the surface.
layer(5.19, raw[rate * 6 : rate * 12], -4, 0.005, 0.55)
slam(5.2, -12, 65, 0.81)
t = time(0.47)
layer(5.2, noise(t, 260, 7900) * np.exp(-24 * t), -15, 0.002)
layer(5.76, raw[rate * 13 : int(rate * 14.9)], -5, 0.02, 0.4, 0.32)
slam(6, -9.8, 42, 2.35)
for pan in [-0.75, 0.75]:
    t = time(3.75)
    layer(
        6,
        (noise(t, 38, 159) + 0.27 * noise(t, 180, 495)) * np.exp(-1.18 * t),
        -20,
        0.076,
        0.51,
        pan,
    )
    t = time(1.35)
    layer(5.95, noise(t, 110, 990) * np.sin(t * np.pi / 1.35) ** 4, -26, 0.2, 0.25, pan)
for i in range(37):
    at = rng.uniform(5.54, 7.96)
    t = time(0.33)
    layer(
        at,
        noise(t, 130, 1900) * np.exp(-24 * t),
        rng.uniform(-32, -22),
        0.003,
        0.09,
        rng.uniform(-1, 1),
    )
for i in range(11):
    at = rng.uniform(7.1, 8.85)
    t = time(1.45)
    x = (
        noise(t, 340, 2400) + 0.3 * tone(t, rng.uniform(830, 1580) - 460 * t)
    ) * np.sin(t * np.pi / 1.45) ** 3
    layer(at, x, -35, 0.18, 0.33, rng.uniform(-1, 1))
layer(7.76, raw[13 * rate :], -8, 0.071, 0.42, -0.36)
for j in range(4):
    offset = round(rate * (0.145 + j * 0.119))
    mix[5 * rate + offset :] += mix[5 * rate : -offset, ::-1] * (0.16 / (j + 1))
for p in [-0.64, 0.64]:
    t = time(2.58)
    layer(9.42, noise(t, 230, 1450), -43, 0.91, 0.48, p)
mix = np.tanh(mix * 1.17) * 0.78
wavfile.write(".phase13/stem.wav", rate, mix.astype("float32"))
