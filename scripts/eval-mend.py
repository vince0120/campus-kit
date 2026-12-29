"""Synthetic recorder pairs built from the OpenSLR 12 test-clean speeches.

python scripts/eval-mend.py path/to/test-clean.tar.gz [--holdout]
Python 3.11+, PyAV, NumPy and Node. Archive is read in place.
Only generated level arrays and timing metadata enter the temporary folder.
"""
from collections import defaultdict
from pathlib import Path
import argparse
import hashlib
import io
import json
import re
import subprocess
import tarfile
import tempfile

import av
import numpy as np

DEV = {61, 908, 1320, 2830, 4077, 5105, 6930, 8224}
SHA = '39fde525e59672dc6d1551919b1478f724438a95aa55f874b576be21967e6c23'
RATE = 16000
SECONDS = 100


def read_speech(blob):
    with av.open(io.BytesIO(blob), format='flac') as audio:
        chunks = []
        for frame in audio.decode(audio=0):
            part = frame.to_ndarray()
            assert frame.sample_rate == RATE and part.shape[0] == 1 and part.dtype == np.int16
            chunks.append(part[0])
        return np.concatenate(chunks)


def sources(path, holdout):
    with path.open('rb') as f:
        assert hashlib.file_digest(f, 'sha256').hexdigest() == SHA
    per_speaker = defaultdict(list)
    total = defaultdict(int)
    with tarfile.open(path, 'r|gz') as tar:
        for f in tar:
            if not f.isfile() or not f.name.endswith('.flac'):
                continue
            m = re.fullmatch(r'LibriSpeech/test-clean/(\d+)/(\d+)/[0-9-]+\.flac', f.name)
            assert m and f.size < 2_000_000
            sid = int(m[1])
            if (sid in DEV) == holdout or total[sid] >= SECONDS * RATE:
                continue
            pcm = read_speech(tar.extractfile(f).read())
            total[sid] += len(pcm)
            per_speaker[sid].append(pcm)
    assert len(per_speaker) == (32 if holdout else 8)
    for sid in sorted(per_speaker):
        data = np.concatenate(per_speaker[sid])[:SECONDS * RATE].astype(float)
        assert len(data) == SECONDS * RATE
        yield sid, data * (.065 / np.sqrt(np.mean(data**2)))


def levels(pcm):
    v = np.rint(pcm * 32768).clip(-32768, 32767) / 32768
    assert len(v) % 160 == 0
    db = 10 * np.log10(np.maximum(1e-12, np.mean(v.reshape(-1, 160)**2, axis=1)))
    return db.astype('<f4')


def pair(sid, data, mode):
    # B can start late, start early or end early. A keeps a different clock.
    offset, ppm, b_seconds, db, echo = {
        'early': (4733, 650, 108, -48, .07),
        'late': (-12871, -1600, 81, -38, .15),
        'room': (9135, 2100, 104, -33, .25),
        'splice': (3077, -900, 104, -43, .09),
    }[mode]
    speed = 1 + ppm * 1e-6
    rng = np.random.default_rng(sid + b_seconds * 100000)
    a = data + rng.normal(0, .00065, len(data))
    t = (np.arange(RATE * b_seconds) - offset * 16) / speed
    if mode == 'splice':
        # Introduce an unmodelled jump, never declare a single correct line.
        t[t >= RATE * 50] += RATE * 1.7
    src = np.interp(t, np.arange(len(data)), data, left=0, right=0)
    src[624:] += echo * src[:-624].copy()
    b = .75*src + rng.normal(0, 10**(db/20), len(src))
    # Two true dropouts in A, plus an interval absent on both tracks.
    truth = []
    for center in (24000, 47000, 76000):
        # Choose a voiced center near each nominal time without seeing B.
        region = data[(center-1000)*16:(center+1000)*16]
        m = center - 1000 + 100 * np.argmax(np.mean(region.reshape(-1, 1600)**2, axis=1)) + 50
        start, end = int(m-900), int(m+900)
        a[start*16:end*16] = 0
        if center == 47000:
            b[(t >= (start-200)*16) & (t < (end+200)*16)] = 0
            blank = [start, end]
        else:
            truth.append([start, end])
    return levels(a), levels(b), dict(sid=sid, mode=mode, offset=offset, ppm=ppm,
                                      truth=truth, blank=blank)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('archive', type=Path)
    ap.add_argument('--holdout', action='store_true')
    args = ap.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        cases = []
        for sid, data in sources(args.archive, args.holdout):
            for mode in ('early', 'late', 'room', 'splice'):
                a, b, case = pair(sid, data, mode)
                for key, values in [('a', a), ('b', b)]:
                    case[key] = str(len(cases)) + key + '.f32'
                    values.tofile(Path(folder) / case[key])
                cases.append(case)
        (Path(folder) / 'cases.json').write_text(json.dumps(cases), encoding='utf-8')
        subprocess.run(['node', str(Path(__file__).with_name('eval-mend.cjs')), folder], check=True)


if __name__ == '__main__':
    main()
