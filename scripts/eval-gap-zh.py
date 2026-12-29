"""Mandarin narratives. Use original Multi-CAST v2311 WAV pieces and CSV.

Usage: python scripts/eval-gap-zh.py path/to/cldf path/to/silero_vad.onnx
This only checks a frozen detector. No model is included in the product.
"""
from pathlib import Path
import argparse
import csv
import hashlib
import json
import subprocess
import tempfile

import numpy as np
import onnxruntime as ort
from scipy.io import wavfile
from scipy.signal import resample_poly


# Original WAVs are split into binary parts. Hash their concatenation.
AUDIO = {
    'hml': '16c81f7a11df619c89b55f87ae9510860c5e838d77e9e678fa444d6b20d541bf',
    'jgz': '63c1740607093ee4603f9594c48db2d6383ce64470dc56612439a177c021cc57',
    'lzh': 'fa78fb8a8f6f8063a1091bd185c4e836aba2740e639d141a6d5c4c8c54287c1d',
}
UTTERANCES = 'eaa5679eeb7957c2df2f2c3c1243ba35f33718bdaa7cffbcf82bd1736a520af6'
SILERO = '1a153a22f4509e292a94e67d6f9b85e8deb25b4988682b7e174c65279d8788e3'


def scores(model, wav):
    sr, raw = wavfile.read(wav, mmap=True)
    assert sr == 44100 and raw.shape[1] == 2 and raw.dtype == np.int16
    # Score the two channels separately as a batch. Do not assume
    # downmixing preserves quiet speech. No segmentation or smoothing.
    data = resample_poly(raw.astype(np.float32)/32768, 160, 441, axis=0)
    assert len(data) == (len(raw)*160+440)//441
    del raw
    block = np.zeros((2, 576), dtype=np.float32)
    state = np.zeros((2, 2, 128), dtype=np.float32)
    rate = np.array(16000, dtype=np.int64)
    peak = []
    for off in range(0, len(data), 512):
        audio = data[off:off+512]
        block[:, :64] = block[:, -64:]
        block[:, 64:] = 0
        block[:, 64:64+len(audio)] = audio.T
        y, state = model.run(None, dict(input=block, state=state, sr=rate))
        assert y.shape == (2, 1)
        peak.append(float(y.max()))
    return peak


def intersection(spans, cuts):
    count = total = start = 0
    for a, b in spans:
        while start < len(cuts) and cuts[start][1] <= a:
            start += 1
        i = start
        width = 0
        while i < len(cuts) and cuts[i][0] < b:
            width += max(0, min(b, cuts[i][1])-max(a, cuts[i][0]))
            i += 1
        total += width
        count += int(width > 0)
    return count, total


def measure(folder, model, root):
    assert hashlib.sha256(model.read_bytes()).hexdigest() == SILERO
    opt = ort.SessionOptions()
    opt.intra_op_num_threads = opt.inter_op_num_threads = 1
    vad = ort.InferenceSession(str(model), opt, providers=['CPUExecutionProvider'])
    f = folder/'utterances.csv'
    assert hashlib.sha256(f.read_bytes()).hexdigest() == UTTERANCES
    with f.open(encoding='utf-8-sig', newline='') as file:
        rows = list(csv.DictReader(file))
    assert len(rows) == 851
    media = folder/'media' if (folder/'media').is_dir() else folder
    for name, digest in AUDIO.items():
        times = [(int(x['Audio_Start']), int(x['Audio_End'])) for x in rows if x['Text_ID'] == name]
        assert times and all(0 <= a < b for a, b in times)
        assert all(a[1] <= b[0] for a, b in zip(times, times[1:]))
        wav = root/'input.wav'
        h = hashlib.sha256()
        with wav.open('wb') as out:
            for part in sorted(media.glob('mc_mandarin_'+name+'.wav.??')):
                data = part.read_bytes()
                h.update(data)
                out.write(data)
        assert h.hexdigest() == digest, 'Expected the original WAV pieces from the Git tag'
        (root/'times.json').write_text(json.dumps(times), encoding='utf8')
        script = Path(__file__).with_suffix('.cjs')
        result = json.loads(subprocess.check_output(['node', str(script), str(root)]))
        length = result['duration']
        assert length == (result['frames']*1000+44099)//44100
        prob = scores(vad, wav)
        assert len(prob) == (length+31)//32
        active = {t: [(i*32, min(length, (i+1)*32)) for i, y in enumerate(prob) if y >= t]
                  for t in (0.35, 0.50, 0.80)}
        print(name, 'ms', length, 'cues', len(times), 'frames', len(prob),
              'flagged', [len(x) for x in active.values()], result['stats'], flush=True)
        for mode in ('fixed', 'auto', 'protected'):
            run = result[mode]
            cuts = run['cuts']
            assert sum(b-a for a, b in cuts) == run['ms']
            count, overlap = intersection(times, cuts)
            if mode == 'protected':
                assert overlap == 0
                assert [[x-sum(max(0, min(x, b)-a) for a, b in cuts) for x in pair]
                        for pair in times] == run['shifted']
            print(mode, 'gate', run['gate'], 'edges', run['edges'], 'cuts', len(cuts),
                  'held', run['held'], 'saved', run['ms'], 'labels', (count, overlap),
                  'voice', [intersection(spans, cuts) for spans in active.values()], flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('cldf', type=Path)
    parser.add_argument('model', type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        measure(args.cldf, args.model, Path(tmp))
