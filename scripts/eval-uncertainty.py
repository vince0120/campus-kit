"""Independent covariance check for Uncertainty Lab. Run from the project root with NumPy."""
import json
import subprocess

import numpy as np


def oracle(v):
    a, b, t, p = v
    return np.array([(b - a) / t, b / a * np.cos(p), np.sqrt(a * b) * np.exp(0.1 * p)])


def sample(random, i):
    n = int(random.integers(3, 19))
    data = random.normal(0, [0.8, 1.4, 0.03, 0.05], (n, 4)) + random.uniform(
        [10, 70, 1.5, 0.1], [18, 85, 3.0, 1.5]
    )
    data[:, 1] += 0.5 * (data[:, 0] - data[:, 0].mean())
    paired = i % 3
    independent = random.uniform(0.01, 1, 4) * [0.1, 0.3, 0.01, 0.02]
    effects = random.normal(0, 1, (2, 4)) * [0.2, 0.2, 0.01, 0.02]
    scale = np.array([1.0, 1e-3, 1.0, 1.0])
    s = np.cov(data.T) / n
    if paired == 0:
        s = np.diag(np.diag(s))
    elif paired == 1:
        s[2:, :2] = 0
        s[:2, 2:] = 0
    cov = s + np.diag(independent**2) + effects.T @ effects
    m = data.mean(axis=0)
    jac = np.stack([oracle(m + 1j * 1e-20 * row).imag / 1e-20 for row in np.eye(4)], axis=1)
    result = jac @ cov @ jac.T
    r = np.sqrt(np.diag(result))
    reference = np.concatenate(
        [oracle(m), r, np.sqrt(jac**2 @ np.diag(cov)), (result / np.outer(r, r)).ravel()]
    )
    inputs = []
    for j, (name, unit) in enumerate(zip('abtp', ['mm', 'm', 's', 'rad'])):
        group = ['', 'AABB', 'AAAA'][paired]
        inputs.append(dict(name=name, unit=unit, data=' '.join(map(str, data[:, j] * scale[j])),
                           group=group[j] if group else '', type='standard', amount=independent[j] * scale[j]))
    project = dict(schema='CampusKit.Uncertainty.v1', k=2, inputs=inputs,
                   common=[dict(name='S' + str(k), effects=list(row * scale)) for k, row in enumerate(effects)],
                   outputs=[dict(name='v', formula='(b-a)/t', unit='mm/s'),
                            dict(name='r', formula='b/a*cos(p)', unit='1'),
                            dict(name='d', formula='sqrt(a*b)*exp(0.1*p)', unit='mm')])
    return project, reference


def main():
    random = np.random.default_rng(20261228)
    projects, refs = zip(*(sample(random, i) for i in range(600)))
    script = """
const U=require('./docs/uncertainty/model.js');
const data=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(data.map(p=>{
  const {results:r,outCorrelation:rho}=U.model(p);
  return [...r.map(y=>y.value),...r.map(y=>y.u),...r.map(y=>y.independent),...rho.flat()];
})));
"""
    result = subprocess.run(['node', '-e', script], input=json.dumps(projects).encode(),
                            stdout=subprocess.PIPE, check=True)
    got = np.array(json.loads(result.stdout))
    np.testing.assert_allclose(got, np.array(refs), rtol=1e-11, atol=1e-12)
    print(f"{len(got)} projects, {got.size} values. Max absolute deviation {np.max(abs(got - refs)):.3g}")


if __name__ == '__main__':
    main()
