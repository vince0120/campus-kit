"""Compare pause edits with LibriSpeech test-clean and an independent MFA alignment.

Usage: python scripts/eval-gap.py test-clean.tar.gz librispeech_aligned [--holdout]
Needs NumPy, PyAV, Python 3.11+ and Node. Input data and alignment text are
never written to the repository. A temporary directory passes PCM and
synthetic timing metadata to the local Node process.
"""
from collections import defaultdict
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile

import av
import numpy as np

# Splits fixed before looking at detection results. Every fifth speaker by
# numeric identifier for development. The other 32 speakers are held out.
DEV = {61, 908, 1320, 2830, 4077, 5105, 6930, 8224}
SHA = '39fde525e59672dc6d1551919b1478f724438a95aa55f874b576be21967e6c23'
GAPS = [400, 1400, 2400, 4800]
SCENES = ['clean', 'quiet', 'room']
LEVELS = {'quiet': (-60, -24), 'room': (-40, -12)}


def words(folder, sid, item):
    data = (folder / str(sid) / (item + '.TextGrid')).read_text(encoding='utf8')
    tier = data.split('name = "words"', 1)[1].split('item [2]', 1)[0]
    intervals = re.findall(r'intervals \[\d+\]:\s*xmin = ([\d.]+)\s*xmax = ([\d.]+)\s*text = "(.*)"', tier)
    times = [(round(1000*float(a)), round(1000*float(b)))
             for a, b, t in intervals if t.strip() and t.lower() not in ('sil', 'sp', '<eps>')]
    assert times and all(a < b for a, b in times), item
    return times


def audio(body):
    with av.open(io.BytesIO(body), format='flac') as src:
        frames = []
        for f in src.decode(audio=0):
            pcm = f.to_ndarray()
            assert f.sample_rate == 16000 and pcm.dtype == np.int16 and pcm.shape[0] == 1
            frames.append(pcm[0])
    return np.concatenate(frames)


def corpus(archive, alignment, holdout):
    with archive.open('rb') as src:
        assert hashlib.file_digest(src, 'sha256').hexdigest() == SHA
    # Stream members, never extract archive paths or follow links.
    seen = set()
    with tarfile.open(archive, 'r|gz') as tar:
        for f in tar:
            if not f.isfile() or not f.name.endswith('.flac'):
                continue
            m = re.fullmatch(r'LibriSpeech/test-clean/(\d+)/(\d+)/(\d+-\d+-\d+)\.flac', f.name)
            assert m and f.size < 2_000_000
            sid, item = int(m[1]), m[3]
            assert item not in seen
            seen.add(item)
            if (sid in DEV) == holdout:
                continue
            samples = audio(tar.extractfile(f).read())
            spans = words(alignment, sid, item)
            assert spans[-1][1] <= len(samples)/16 + 12, item
            yield sid, item, samples, spans
    assert len(seen) == 2620


def build(sid, clips, scene):
    clips.sort(key=lambda x: x[0])
    rng = np.random.default_rng(20261229 + sid)
    audio_parts, padding, aligned, cues, markers = [], [], [], [], []
    t = 0
    for i, (name, raw, spans) in enumerate(clips):
        if i:
            ms = GAPS[(i-1) % len(GAPS)]
            padding.append((t,t+ms))
            if i % 17 == 0:
                markers.append(t + ms//2)
            audio_parts.append(np.zeros(16*ms, np.float32))
            t += ms
        block = raw.astype(np.float32)/32768
        if scene != 'clean' and i % 5 == 2:
            block *= 10**(LEVELS[scene][1]/20)
        block = np.pad(block, (0, -len(block) % 160))
        end = t + len(block)//16
        # Simulated source-side captions span the complete utterance.
        cues.append([t,end])
        aligned.extend([[t+a,min(end,t+b)] for a,b in spans])
        audio_parts.append(block)
        t = end
    x = np.concatenate(audio_parts)
    if scene != 'clean':
        x += rng.standard_normal(len(x), dtype=np.float32)*10**(LEVELS[scene][0]/20)
    pcm = np.clip(np.rint(x*32768),-32768,32767).astype('<i2')
    return pcm, dict(id=sid, scene=scene, ms=t, gaps=padding, words=aligned,
                     cues=cues, markers=markers, clips=len(clips))

def overlap(xs, cuts):
    # Count how many annotation intervals touch edits. Sum the actual
    # intersection lengths, not all time between the first and last word.
    shift = 0
    affected = total = 0
    for a, b in xs:
        while shift < len(cuts) and cuts[shift][1] <= a:
            shift += 1
        i, millis = shift, 0
        while i < len(cuts) and cuts[i][0] < b:
            millis += max(0, min(b, cuts[i][1])-max(a, cuts[i][0]))
            i += 1
        affected += int(millis > 0)
        total += millis
    return affected, total


def report(s, scenario, run):
    cuts = run["edits"]
    assert all(0 < a < b < s["ms"] for a,b in cuts)
    assert all(a[1]<b[0] for a,b in zip(cuts,cuts[1:]))
    saved = sum(b-a for a,b in cuts)
    assert s["ms"] - saved == run["review"]
    affected, missing = overlap(s['words'], cuts)
    _, extra = overlap(s['gaps'], cuts)
    if scenario == 'subtitles':
        assert overlap(s['cues'], cuts)[1] == 0
        assert overlap([(m,m+1) for m in s['markers']], cuts)[1] == 0
        assert missing == 0
        assert len(run['labels']) == len(s['cues']) + len(s['markers'])
        for orig, new, reverse in run['labels']:
            assert orig == reverse
            assert orig - sum(max(0,min(b,orig)-a) for a,b in cuts) == new
    return dict(ms=s["ms"], edits=len(cuts), saved=saved, gap=extra, words=len(s['words']),
                affected=affected, overlap=missing, risk=run.get('risk',0),
                checks=len(run.get('labels',[])), clips=s['clips'],
                injected=sum(b-a for a,b in s['gaps']))


def run(archive, alignment, holdout):
    tests = defaultdict(dict)
    speakers = defaultdict(list)
    for sid, item, samples, aligned in corpus(archive, alignment, holdout):
        speakers[sid].append((item, samples, aligned))
    assert len(speakers) == (32 if holdout else 8)
    print('holdout' if holdout else 'development', len(speakers), 'speakers')
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for sid, clips in sorted(speakers.items()):
            for scene in SCENES:
                pcm, s = build(sid, clips, scene)
                pcm.tofile(folder/'lecture.pcm')
                (folder/'info.json').write_text(json.dumps({k:s[k] for k in ['ms','cues','markers']}),encoding='utf8')
                script = Path(__file__).with_suffix('.cjs')
                data = json.loads(subprocess.check_output(['node', str(script), str(folder)]))
                for name, result in data.items():
                    record = report(s,name,result)
                    tests[scene+'/'+name][sid] = record
    for name, vals in sorted(tests.items()):
        sums = {k:sum(item[k] for item in vals.values()) for k in next(iter(vals.values()))}
        print(name, json.dumps(sums, separators=(',',':')))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('archive', type=Path)
    p.add_argument('alignment', type=Path)
    p.add_argument('--holdout',action='store_true')
    args=p.parse_args()
    run(args.archive,args.alignment,args.holdout)
