"""Make synthetic test clips without a camera. Requires PyAV and NumPy."""
from fractions import Fraction
from pathlib import Path

import av
import numpy as np


def clip(variable):
    path = Path(__file__).with_name("variable.webm" if variable else "fixed.webm")
    stamps = []
    with av.open(str(path), mode="w") as out:
        track = out.add_stream("libvpx", rate=20)
        codec = track.codec_context
        codec.width, codec.height = 640, 360
        codec.pix_fmt = "yuv420p"
        codec.time_base = track.time_base = Fraction(1, 1000)
        codec.options = {"crf": "8", "g": "25", "threads": "1"}
        yy, xx = np.mgrid[:360, :640]
        start = 0
        for i in range(40):
            rgb = np.zeros((360, 640, 3), dtype=np.uint8)
            rgb[:] = [48, 61, 78]
            t = start / 1000
            x, y = 70 + 200 * t, 64 + 40 * t * t
            rgb[(xx - x) ** 2 + (yy - y) ** 2 < 100] = [252, 219, 49]
            rgb[300:304, 100:301] = 220
            frame = av.VideoFrame.from_ndarray(rgb, format="rgb24")
            frame.pts, frame.time_base = start, Fraction(1, 1000)
            for packet in track.encode(frame):
                out.mux(packet)
            stamps.append(start)
            start += [33, 67, 47, 53][i % 4] if variable else 50
        for packet in track.encode():
            out.mux(packet)
    with av.open(str(path)) as frames:
        actual = [round(f.pts * f.time_base * 1000) for f in frames.decode(video=0)]
        assert actual == stamps
        print(path.name, len(actual), "verified timestamps")


if __name__ == "__main__":
    clip(False)
    clip(True)
