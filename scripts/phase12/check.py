"""Decode the whole master, check exact presentation cadence and prepare visual review sheets."""

import json
import subprocess
from fractions import Fraction
from pathlib import Path

import cv2
import numpy as np

cv2.setNumThreads(1)
base = Path(".phase12")
base.mkdir(exist_ok=True)
movie = Path("docs/recordings/t60-official-trailer.mp4")
info = json.loads(
    subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(movie)]
    )
)
video, audio = info["streams"]
for track in (video, audio):
    print(
        {
            k: v
            for k, v in track.items()
            if k
            in (
                "codec_name",
                "width",
                "height",
                "pix_fmt",
                "sample_rate",
                "channels",
                "start_time",
                "duration",
                "avg_frame_rate",
                "nb_frames",
                "bit_rate",
            )
        }
    )
    assert float(track["duration"]) == 68 and float(track["start_time"]) == 0
assert (video["codec_name"], video["width"], video["height"], video["pix_fmt"]) == (
    "h264",
    1920,
    1080,
    "yuv420p",
)
assert (audio["codec_name"], audio["channels"], audio["sample_rate"]) == ("aac", 2, "48000")
timestamps = sorted(
    int(v)
    for v in subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v",
            "-show_entries",
            "packet=pts",
            "-of",
            "csv=p=0",
            str(movie),
        ]
    ).split()
)
assert len(timestamps) == 4080 and all(
    pts * Fraction(video["time_base"]) == Fraction(j, 60) for j, pts in enumerate(timestamps)
)
with movie.open("rb") as fp:
    prefix = fp.read(1024 * 1024)
    assert 0 < prefix.index(b"moov") < prefix.index(b"mdat")
print("File size", movie.stat().st_size, "bytes. Faststart and 4080 timestamps passed.")


def runs(nums):
    if not nums:
        return []
    return [
        (int(group[0]), int(group[-1])) for group in np.split(nums, np.where(np.diff(nums) != 1)[0] + 1)
    ]


# Compare luma on every frame, including camera cuts and the intentional blackout.
prev = None
blacks = []
repeat = []
delta = []
i = 0
sheet = np.zeros((180 * 8, 320 * 5, 3), np.uint8)
with subprocess.Popen(
    [
        "ffmpeg",
        "-v",
        "error",
        "-xerror",
        "-i",
        str(movie),
        "-an",
        "-vf",
        "scale=320:180:in_color_matrix=bt709",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "bgr24",
        "-",
    ],
    stdout=subprocess.PIPE,
) as proc:
    while data := proc.stdout.read(320 * 180 * 3):
        frame = np.frombuffer(data, np.uint8).reshape(180, 320, 3)
        luma = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        if luma.max() < 4:
            blacks.append(i)
        if prev is not None:
            d = cv2.absdiff(luma, prev)
            if d.max() == 0:
                repeat.append(i)
            delta.append(d.mean())
        prev = luma
        if i % 30 == 10:
            j = i // 30 % 40
            y, x = divmod(j, 5)
            sheet[y * 180 : (y + 1) * 180, x * 320 : (x + 1) * 320] = frame
            if j == 39 or i == 4060:
                cv2.imwrite(str(base / f"review{i // 1200}.jpg"), sheet)
                sheet.fill(0)
        i += 1
    assert proc.wait() == 0
assert i == 4080
print("All-black intervals", runs(blacks), "matching consecutive luma frames", runs(repeat))
print(
    "Largest differences",
    [(round((j + 1) / 60, 3), round(float(delta[j]), 2)) for j in np.argsort(delta)[-32:]],
)
subprocess.run(
    [
        "ffmpeg",
        "-nostats",
        "-hide_banner",
        "-xerror",
        "-i",
        str(movie),
        "-vn",
        "-af",
        "ebur128=peak=true:framelog=verbose,silencedetect=noise=-65dB:d=0.25",
        "-f",
        "null",
        "-",
    ],
    check=True,
)
