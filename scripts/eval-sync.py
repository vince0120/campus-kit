"""Independent caption checks. Run with python scripts/eval-sync.py (PyAV optional)."""
from fractions import Fraction
from io import BytesIO
import json
from pathlib import Path
import random
import subprocess

ROOT = Path(__file__).resolve().parents[1]
rng = random.Random(272026)
try:
    import av
except ImportError:
    av = None


def timecode(n):
    seconds, ms = divmod(n, 1000)
    minutes, sec = divmod(seconds, 60)
    hour, minute = divmod(minutes, 60)
    return f"{hour:02d}:{minute:02d}:{sec:02d},{ms:03d}"


def point(t, pins):
    before = [(x, y) for x, y in pins if x <= t]
    after = [(x, y) for x, y in pins if x > t]
    if not before:
        return pins[0][1] + t - pins[0][0]
    if not after:
        return pins[-1][1] + t - pins[-1][0]
    a, b = before[-1]
    c, d = after[0]
    return int(Fraction((c-t)*b + (t-a)*d, c-a) + Fraction(1, 2))


def fixture(k):
    # Two independent sections, each with three observations and a gap.
    t = rng.randint(10000, 20000)
    times = []
    for i in range(48):
        if i == 24:
            t += 30000
        t += rng.randint(20000, 59000000 if k >= 8 else 40000)
        times.append((t, t + rng.randint(5, 6000)))
    pins, sections = [], []
    for j in (0, 24):
        pairs = []
        for i in (j+1, j+11, j+20):
            x = times[i][0]
            y = x + rng.randint(-9000, 9000)
            pins.append({"i": i, "t": y, "cut": False})
            pairs.append((x, y))
        sections.append(pairs)
    x = times[24][0]
    y = x - 8500
    pins.insert(3, {"i": 24, "t": y, "cut": True})
    sections[1].insert(0, (x, y))
    raw = "\n\n".join(
        f"{i+1}\n{timecode(a)} --> {timecode(b)}\nCaption {i+1}"
        for i, (a, b) in enumerate(times)
    )
    expected = [[point(v, sections[i//24]) for v in pair] for i, pair in enumerate(times)]
    return {"raw": raw, "state": {"points": pins, "omit": []}}, expected


def demux(body, fmt):
    with av.open(BytesIO(body.encode()), format=fmt) as media:
        for packet in media.demux(subtitles=0):
            if packet.pts is not None:
                t = packet.time_base * 1000
                yield [int(packet.pts * t), int((packet.pts + packet.duration) * t)]


def main():
    fixtures, expected = zip(*(fixture(i) for i in range(300)))
    js = """
    const T=require('./docs/sync/timing.js');
    const batch=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
    process.stdout.write(JSON.stringify(batch.map(({raw,state},k)=>{
       const doc=T.parse(raw), out=T.align(doc,state);
       if(out.errors)throw Error('invalid fixture '+k);
       const cues=out.rows.map(r=>[r.a,r.b]);
       return k<8?[cues,T.write(doc,out,'srt'),T.write(doc,out,'vtt')]:[cues];
    })));
    """
    out = subprocess.run(["node", "-e", js], check=True, cwd=ROOT, capture_output=True,
                         input=json.dumps(fixtures).encode())
    results = json.loads(out.stdout)
    assert len(results) == len(expected)
    codecs = 0
    for k, (rows, *files) in enumerate(results):
        assert rows == expected[k], k
        if av is not None:
            for fmt, data in zip(("srt", "webvtt"), files):
                assert list(demux(data, fmt)) == rows, (k, fmt)
                codecs += len(rows)
    print("Exact rational reference:", len(results), "projects,",
          2*sum(map(len, expected)), "cue boundaries")
    print("FFmpeg via PyAV:", codecs, "demuxed cues" if av else "(optional check skipped)")


if __name__ == "__main__":
    main()
