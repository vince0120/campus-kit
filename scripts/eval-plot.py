"""Independent geometric checks for Plot Reader. Run with Python + NumPy and Node."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np


def homography(corners):
    # General eight-equation solve, independent of the browser's closed form.
    rows, target = [], []
    for (u, v), (a, b) in zip([(0, 0), (1, 0), (1, 1), (0, 1)], corners):
        rows += [[u, v, 1, 0, 0, 0, -a*u, -a*v], [0, 0, 0, u, v, 1, -b*u, -b*v]]
        target += [a, b]
    return np.r_[np.linalg.solve(rows, target), 1.].reshape(3, 3)


def transform(m, points):
    xy = np.atleast_2d(points)
    v = np.c_[xy, np.ones(len(xy))] @ m.T
    return v[:, :2] / v[:, 2, None]


def expected(axis, u):
    a, b, kind = axis
    return a * (b/a)**u if kind == 'log' else a + (b-a)*u


NODE = """
const P=require('./docs/plot/engine.js');
const rows=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const out=rows.map(({w,h,cal,p,up,down})=>{
  const m=P.calibrate(cal,w,h),r=m.measure({p,up,down});
  return [[r.x,r.y,r.up.value,r.down.value],r.offset,m.sensitivity(p)];
});
process.stdout.write(JSON.stringify(out));
"""


def main(seed, count):
    assert 1 <= count <= 20000
    rng = np.random.default_rng(seed)
    payload, truth, offsets, probes = [], [], [], []
    for i in range(count):
        w, h = map(int, rng.integers([390, 270], [3800, 2400]))
        dims = np.array([w, h])
        quad = np.array([[0., 0.], [1., 0.], [1., 1.], [0., 1.]])
        quad += (1-2*quad)*rng.uniform(.03, .26, (4, 2))
        m = homography(quad)
        # All 16 combinations of scale type and orientation.
        x, y = [([.03, 1500., 'log'] if i & bit else [-40., 130., 'linear']) for bit in (1, 2)]
        for axis, flip in [(x, 4), (y, 8)]:
            if i & flip:
                axis[:2] = axis[:2][::-1]
        u, v = rng.uniform([.09, .26], [.91, .74])
        top = v - rng.uniform(.01, .23)
        bottom = v + rng.uniform(.01, .23)
        p, up, down = transform(m, [[u, v], [u, top], [u, bottom]])
        normal = ((down-up)*dims)[::-1]*[1, -1]
        normal /= np.linalg.norm(normal)
        du, dd = rng.uniform(-8, 8, 2)
        up += du*normal/dims
        down += dd*normal/dims
        payload.append(dict(w=w, h=h, cal=dict(quad=quad.tolist(), x=x, y=y),
                            p=p.tolist(), up=up.tolist(), down=down.tolist()))
        truth.append([expected(x, u), expected(y, 1-v), expected(y, 1-top), expected(y, 1-bottom)])
        offsets.append(max(abs(du), abs(dd)))
        around = p + rng.uniform(-1, 1, (64, 2))/dims
        a, b = transform(np.linalg.inv(m), around).T
        probes.append(np.c_[expected(x, a), expected(y, 1-b)])

    run = subprocess.run(['node', '-e', NODE], input=json.dumps(payload), text=True, capture_output=True,
                         cwd=Path(__file__).resolve().parents[1], check=True)
    results = json.loads(run.stdout)
    picks, snaps, ranges = [np.asarray(a) for a in zip(*results)]
    error = np.abs(picks-truth) / np.maximum(1, np.abs(truth))
    snap = np.max(np.abs(snaps-offsets))
    inside = ((probes >= ranges[:, None, :, 0]-1e-9) & (probes <= ranges[:, None, :, 1]+1e-9)).all(axis=2)
    print(f'seed={seed}, charts={count}, readings={error.size}, max scaled error={error.max():.3g}')
    print(f'max snap error={snap:.3g} px, enclosed probes={inside.sum()}/{inside.size}')
    if error.max() > 1e-10 or snap > 1e-8 or not inside.all():
        raise RuntimeError('check failed')


if __name__ == '__main__':
    main(int(sys.argv[1]) if len(sys.argv)>1 else 281232,
         int(sys.argv[2]) if len(sys.argv)>2 else 1600)
