"""Render from the project root. Set CHECK to a list of frame numbers to proof the layout."""

import math
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

cv2.setNumThreads(1)
work = Path(".phase12")
dest = Path("docs/recordings")
for path, name in [
    (
        "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2",
        "Barlow",
    ),
    ("node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2", "Manrope"),
]:
    f = TTFont(path)
    if "fvar" in f:
        f = instantiateVariableFont(f, {"wght": 750})
    f.flavor = None
    f.save(work / (name + ".ttf"))
W, H = 1920, 1080
white = (234, 245, 255)
gold = (74, 178, 255)
blue = (245, 212, 100)
black = (10, 6, 4)


def ramp(t, a, b):
    u = max(0, min(1, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)


# Keep the game's golden highlights. Roll off hot whites and cool deep shadows.
y, x = np.ogrid[-1:1:1080j, -1:1:1920j]


def shade(field):
    return cv2.merge([np.uint8(np.clip(255 * field, 0, 255))] * 3)


vignette = shade(1.025 - 0.094 * (x * x + y * y) ** 1.52)
levels = [0, 16, 55, 132, 214, 255]
grade = (
    np.array(
        [
            np.interp(np.arange(256), levels, vals)
            for vals in [
                [7, 17, 53, 132, 214, 249],
                [4, 13, 51, 134, 217, 251],
                [3, 12, 52, 135, 219, 255],
            ]
        ],
        np.uint8,
    )
    .T.copy()
    .reshape(256, 1, 3)
)


def source(i):
    img = cv2.imread(str(work / "raw" / f"{i:04d}.jpg"))
    if img is None or img.shape != (1080, 1920, 3):
        raise RuntimeError("Missing frame " + str(i))
    return cv2.multiply(cv2.LUT(img, grade), vignette, scale=1 / 255)


@lru_cache(180)
def typeface(text, size, spacing, body):
    f = ImageFont.truetype(str(work / ("Manrope.ttf" if body else "Barlow.ttf")), size)
    a = Image.new("L", (int(f.getlength(text) + len(text) * spacing + size * 2), size * 2))
    g = ImageDraw.Draw(a)
    pos = size // 2
    if not spacing:
        g.text((pos, 0), text, fill=255, font=f)
    else:
        for ch in text:
            g.text((round(pos), 0), ch, fill=255, font=f)
            pos += f.getlength(ch) + spacing
    return np.asarray(a.crop(a.getbbox()))


def typeon(img, text, cx, cy, size, color=white, space=0, body=False, alpha=1, scale=1):
    if alpha <= 0:
        return
    mask = typeface(text, size, space, body)
    if scale != 1:
        mask = cv2.resize(mask, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR)
    h, w = mask.shape
    top, left = round(cy - h * 0.5), round(cx - w * 0.5)
    part = img[top : top + h, left : left + w]
    fac = (mask.astype(np.float32) * (alpha / 255))[:, :, None]
    part[:] = part * (1 - fac) + fac * np.float32(color)


def dim(im, factor):
    return cv2.convertScaleAbs(im, alpha=max(0, factor))


def blend(img, shade_map):
    cv2.multiply(img, shade_map, dst=img, scale=1 / 255)


def line(img, x1, y1, x2, y2, c, w=2):
    cv2.line(img, (int(x1), int(y1)), (int(x2), int(y2)), c, w, cv2.LINE_AA)


captions = [
    (0.08, 2.94, "What if you had only sixty seconds left?"),
    (6.46, 9.97, "And what if those sixty seconds never ended?"),
    (34.38, 36.27, "That's me. I worked here?"),
    (40.08, 41.58, "Please! The bus never came."),
    (41.58, 43.22, "Can you get us to the vault?"),
    (43.3, 45.35, "Stay close. We'll cross together."),
    (50.36, 52.1, "Seven chapters."),
    (52.78, 54.54, "Seven destinies."),
    (57.81, 60.95, "One minute to change everything."),
]
lower = shade(np.broadcast_to(1 - 0.86 * np.clip((y[715:] + 0 - 0.33) / 0.48, 0, 1) ** 1.7, (365, W)))
timer = shade(
    1
    - 0.84
    * np.exp(-((x[:, :640] + 0.81) ** 2 * 8 + (y[:450] + 0.73) ** 2 * 6))
    * np.minimum(1, np.linspace(4, 0, 640))
    * np.minimum(1, np.linspace(4, 0, 450)[:, None])
)
bottom = shade(np.broadcast_to(1 - 0.85 * np.exp(-(((y[460:] - 0.58) / 0.38) ** 2)), (620, W)))


def caption(img, t):
    for start, end, text in captions:
        if start <= t < end:
            blend(img[715:], lower)
            typeon(img, text, 960, 937, 60, body=True)
            return


def counter(img, sec, color=gold):
    blend(img[:450, :640], timer)
    # Fixed character cells keep the changing count aligned.
    minutes, seconds = divmod(math.ceil(sec - 1e-8), 60)
    for j, ch in enumerate(f"{minutes:02d}:{seconds:02d}"):
        typeon(img, ch, 111 + [0, 52, 88, 124, 176][j], 122, 103, white)
    for k in range(20):
        height = 11 if k % 5 == 0 else 7
        line(
            img,
            91 + 11 * k,
            178,
            91 + 11 * k,
            178 + height,
            color if sec and k / 20 < (sec % 1 or 1) else (53, 51, 46),
            4,
        )


def slogan(img, t, start, end, a, b, c):
    if not start <= t < end:
        return
    dt = t - start
    u = dt / (end - start)
    fade = ramp(dt, 0, 0.21) * ramp(t, end, end - 0.22)
    width = 240 * ramp(dt, 0, 0.41) * ramp(t, end, end - 0.22)
    area = img[460:]
    cv2.addWeighted(area, 1 - fade, cv2.multiply(area, bottom, scale=1 / 255), fade, 0, dst=area)
    zoom = 0.96 + u * 0.075
    typeon(img, a, 960, 733, 52, c, 11, True, fade, zoom)
    typeon(img, b, 960, 845 + 23 * (1 - ramp(dt, 0, 0.27)), 154, white, 3, False, fade, zoom)
    if width:
        for side in [-1, 1]:
            p = 960 + side * (typeface(a, 52, 11, True).shape[1] * zoom * 0.5 + 43)
            line(img, p, 733, p + side * width, 733, c, 3)


def logo(img, cx, cy, scale=1, alpha=1):
    # The minus sits on the optical centreline of the capital and numerals.
    for word, dx in [("T", -274), ("60", 147)]:
        typeon(img, word, cx + dx * scale, cy, 408, white, 3, False, alpha, scale)
    w = round(55 * scale)
    h = round(23 * scale)
    m = round(cx - 107 * scale)
    patch = img[cy - h : cy + h, m - w : m + w]
    patch[:] = patch * (1 - alpha) + alpha * np.float32(gold)


def dial(im, cx, cy, radius, q=1, rotation=0):
    for k in range(120):
        a = math.pi * k / 60 + rotation
        dx, dy = math.cos(a), math.sin(a)
        large = k % 10 == 0
        length = 35 if large else 19 if k % 2 == 0 else 9
        value = q * (0.68 if large else 0.39 if k % 2 == 0 else 0.18)
        p = radius - length
        line(
            im,
            cx + dx * p,
            cy + dy * p,
            cx + dx * radius,
            cy + dy * radius,
            tuple(v * value for v in gold),
            4 if large else 2,
        )


rng = np.random.default_rng(60)
embers = rng.random((260, 5))


def title(i):
    t = i / 60 - 62
    # A light halo sampled from the game's impact behind a counter-rotating clock.
    bg = endplate.copy()
    pulse = math.exp(-5 * t)
    if pulse > 0.001:
        bg = cv2.addWeighted(bg, 1, glint, pulse, 0)
    dial(bg, 960, 366, 525 - 27 * ramp(t, 0, 1.1), 0.53, -0.13 * t)
    for h, k, v, l, b in embers:
        px = int((W * h + 20 * t * v) % W)
        py = int((H * k - 46 * t * (v + 0.35)) % H)
        glow = (0.5 + 0.47 * math.cos(4 * l + t * 2.1)) * v * (abs(px - 960) / 960) ** 0.72
        cv2.circle(bg, (px, py), 1 + int(b * 1.5), tuple(d * glow for d in gold), -1, cv2.LINE_AA)
    logo(bg, 960, 321, 0.96 + 0.12 * pulse + 0.023 * ramp(t, 0, 1.2), ramp(t, 0, 0.26))
    typeon(bg, "ONE MINUTE BEFORE EARTH ENDS", 960, 542, 48, white, 9, True, ramp(t, 0.21, 0.73))
    a = ramp(t, 0.67, 1.02)
    typeon(bg, "PLAY NOW", 960, 698, 57, gold, 9, False, a)
    typeon(bg, "t-60.onrender.com", 960, 799, 82, white, 1, True, a)
    typeon(bg, "Developed by Nikil S Suvarna", 960, 974, 44, white, 1, True, ramp(t, 0.94, 1.38))
    return bg


def render(i):
    t = i / 60
    if i >= 3720:
        return title(i)
    if i >= 3675:
        return np.zeros((1080, 1920, 3), np.uint8)
    im = source(i)
    if t >= 61:
        im = dim(im, ramp(t, 61.25, 61))
    if 11.8 < t < 12.19:
        im = dim(im, ramp(abs(t - 12), 0, 0.18))
    if 35.94 < t < 36.17 or 37.4 < t < 37.7 or 58.62 < t < 59.71:
        v = max(
            0.66 * math.exp(-abs(t - 36) * 21),
            0.49 * math.exp(-abs(t - 37.5) * 19),
            0.94 * math.exp(-abs(t - 59.49) * 7),
        )
        im = cv2.addWeighted(im, 1 - v, flash, v, 0)
    if t < 3.45:
        counter(im, max(0, 3 - t), (65, 102, 255))
    if 6 <= t < 12:
        counter(im, 10 * (t - 6), blue)
    if 13.7 <= t < 15:
        counter(im, 60)
    if 50 <= t < 51:
        counter(im, 9 - (t - 50), (65, 102, 255))
    if 51 <= t < 52.5:
        counter(im, 8 - 5 * (t - 51) / 1.5, (65, 102, 255))
    slogan(im, t, 15, 17.5, "EXPLORE A", "LIVING CITY", gold)
    slogan(im, t, 37.5, 40, "DISCOVER", "THE TRUTH", blue)
    slogan(im, t, 47.5, 50, "EVERY CHOICE", "MATTERS", gold)
    # Re-typeset the real prompt at its first visible tick, at a size suited to phones.
    if 3303 <= i < 3360:
        panel = im[876:989, 1240:1824]
        panel[:] = panel * 0.15 + np.array([23, 18, 13])
        panel[:, :5] = gold
        panel[23:90, 26:92] = gold
        typeon(im, "E", 1299, 933, 58, black)
        typeon(im, "Launch interceptor", 1570, 933, 43, body=True)
    caption(im, t)
    return im


def plate():
    global endplate, glint, flash
    flash = np.full((1080, 1920, 3), (222, 245, 255), np.uint8)
    base = cv2.GaussianBlur(source(60), (0, 0), 6)
    glow = np.exp(-((x + 0.08) ** 2 * 2 + (y + 0.25) ** 2 * 2))
    endplate = np.uint8(
        base * (0.056 * glow[:, :, None]) + np.array([12, 7, 4]) + glow[:, :, None] * [4, 9, 18]
    )
    glint = np.uint8(198 * np.exp(-abs(y + 0.4) * 6 - x * x * 3)[:, :, None] * [0.28, 0.58, 1])


def thumb():
    shot = cv2.imread(str(work / "key3.jpg"))
    im = cv2.LUT(shot, grade)
    im = cv2.convertScaleAbs(im, alpha=1.11, beta=2)
    # Keep the full 16:9 still beneath the title treatment.
    blend(im, shade(np.broadcast_to(0.095 + 0.905 * np.clip((x + 0.45) * 1.81, 0, 1) ** 1.8, (H, W))))
    dial(im, 456, 470, 489, 0.61)
    logo(im, 453, 433, 1.04)
    typeon(im, "ONE MINUTE BEFORE EARTH ENDS", 457, 650, 37, white, 4, True)
    typeon(im, "OFFICIAL GAMEPLAY TRAILER", 456, 818, 48, gold, 6)
    cv2.imwrite(str(dest / "t60-official-trailer-thumbnail.jpg"), im, [cv2.IMWRITE_JPEG_QUALITY, 96])


if __name__ == "__main__":
    if os.getenv("THUMB"):
        thumb()
        raise SystemExit(0)
    plate()
    if os.getenv("CHECK"):
        for i in map(int, os.environ["CHECK"].split(",")):
            cv2.imwrite(
                str(work / f"check{i:04d}.jpg"),
                cv2.resize(render(i), (800, 450), interpolation=cv2.INTER_AREA),
            )
    else:
        args = [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "rawvideo",
            "-s",
            "1920x1080",
            "-pix_fmt",
            "bgr24",
            "-framerate",
            "60",
            "-i",
            "-",
            "-i",
            str(work / "mix.m4a"),
            "-map",
            "0:v",
            "-map",
            "1:a",
            "-vf",
            "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
            "-colorspace",
            "bt709",
            "-color_trc",
            "bt709",
            "-color_primaries",
            "bt709",
            "-c:v",
            "libx264",
            "-threads",
            "7",
            "-preset",
            "fast",
            "-crf",
            "17",
            "-maxrate",
            "25M",
            "-bufsize",
            "36M",
            "-g",
            "120",
            "-profile:v",
            "high",
            "-level",
            "4.2",
            "-c:a",
            "copy",
            "-movflags",
            "+faststart",
            str(work / "export.mp4"),
        ]
        with (
            ThreadPoolExecutor(max_workers=3) as pool,
            subprocess.Popen(args, stdin=subprocess.PIPE) as ff,
        ):
            for i in range(0, 4080, 12):
                for frame in pool.map(render, range(i, i + 12)):
                    ff.stdin.write(frame)
                if i % 240 == 0:
                    print(i, flush=True)
            ff.stdin.close()
            if ff.wait():
                raise RuntimeError("ffmpeg failed")
        (work / "export.mp4").replace(dest / "t60-official-trailer.mp4")
