"""Independent calibration checks. Python 3.11+, NumPy, SciPy, statsmodels, Node 22+.
Run from the repository root with python scripts/eval-calibrate.py.
Synthetic displacement sensor experiments only. No files or network needed.
"""
import json
import subprocess
from pathlib import Path

import numpy as np
import scipy
import statsmodels
import statsmodels.api as sm
from scipy import optimize, special, stats


def javascript(program, data):
    command = "const C=require('./docs/calibrate/math.js'),rows=JSON.parse(require('fs').readFileSync(0,'utf8'));\n"
    command += "process.stdout.write(JSON.stringify(rows.map(row=>{" + program + "})));"
    result = subprocess.run(["node", "-e", command], input=json.dumps(data), capture_output=True, text=True,
                            encoding="utf-8", check=True, cwd=Path(__file__).resolve().parents[1])
    return json.loads(result.stdout)


def check_distributions(rng):
    dfs = [1, 2, 3, 4, 9, 12, 20, 35, 100, 199, 999, 2999, 9999, 11998]
    args = [[d, k, f] for d in dfs for k in dfs for f in [0, 1e-8, .3, .95, 1, 1.02, 3, 12, 1e6]]
    for _ in range(800):
        d, k = rng.integers(1, 6000, 2).tolist()
        args.append([d, k, stats.f.isf(rng.uniform(.001, .999), d, k)])
    actual = javascript("return C.fTail(row[2],row[0],row[1]);", args)
    # stats.f.sf loses a few digits for F=1e-8, df1=1, df2=9999.
    # Compute from the smaller beta argument and keep a separate SF check.
    d, k, f = np.asarray(args).T
    expect = np.where(d*f < k, 1-special.betainc(d/2, k/2, d*f/(k+d*f)),
                      special.betainc(k/2, d/2, k/(k+d*f)))
    assert np.max(np.abs(np.array(actual) - stats.f.sf(f, d, k))) < 1e-8
    delta = np.max(np.abs(np.array(actual) - expect))
    assert delta < 2e-9, delta
    quantiles = javascript("return C.critical(row);", dfs)
    tdiff = np.max(np.abs(quantiles - stats.t.ppf(.975, dfs)))
    assert tdiff < 1e-8, tdiff
    print("Distribution errors (absolute max)", len(args), "F tails", f"{delta:.3g}", len(dfs), "t", f"{tdiff:.3g}")


def check_models(rng):
    jobs = []
    refs = []
    changes = 0
    for i in range(360):
        k = rng.integers(3, 16)
        levels = np.sort(rng.choice(np.arange(-20., 41.), k, replace=False))
        repeats = rng.integers(1, 6, size=k)
        repeats[0] = 3
        x = np.repeat(levels, repeats)
        beta = rng.uniform(1, 60) * (-1 if i % 2 else 1)
        alpha = rng.uniform(-50, 1200)
        true_x = rng.uniform(*np.quantile(levels, [.2, .8]))
        noise = abs(beta)*.07
        curve = (x-x.mean())**2 * .1 if i % 4 == 1 else 0
        y = alpha+beta*x+curve+rng.normal(size=len(x))*noise
        readings = alpha+beta*true_x+rng.normal(size=rng.integers(1, 10))*noise
        jobs.append([x.tolist(), y.tolist(), readings.tolist()])
        model = sm.OLS(y, sm.add_constant(x)).fit()
        design = (x[:, None] == levels[None, :]).astype(float)
        unrestricted = sm.OLS(y, design).fit()
        f, p, _ = unrestricted.compare_f_test(model)
        def diff(x0):
            h = np.array([1, x0])
            se = np.sqrt(model.mse_resid / len(readings) + h @ model.cov_params() @ h)
            return abs(readings.mean()-model.predict(h)[0]) - stats.t.ppf(.975, model.df_resid)*se
        point = (readings.mean()-model.params[0])/model.params[1]
        ref = [*model.params, model.rsquared, f, p, point]
        if p >= .05 and levels[0] <= point <= levels[-1]:
            ref.extend(optimize.brentq(diff, *sorted([point, point+side*100])) for side in [-1, 1])
        else:
            changes += 1
        refs.append(ref)
    results = javascript("""
    const [xx,yy,v]=row, fit=C.fit(xx.map((x,i)=>({x,y:yy[i]}))), inv=C.inverse(fit,v);
    return [fit.a,fit.b,fit.r2,fit.test.F,fit.test.p,inv.point,...(inv.interval||[])];
    """, jobs)
    worst = 0
    for ref, actual in zip(refs, results):
        np.testing.assert_allclose(actual, ref, atol=1e-8, rtol=1e-8)
        if len(ref)==8:
            worst = max(worst,*np.abs(np.array(actual[6:])-ref[6:]))
    print(len(jobs), "fits incl negative slopes;", changes, "intervals withheld;",
          len(jobs)-changes, "inversions vs Brent max abs", f"{worst:.3g}")


def coverage(rng):
    # Distinct standards, no pre-test for lack of fit. Strong linear signal.
    # The target varies continuously within the interior. Each trial uses
    # independent standards, readings and noise. Report censoring separately.
    jobs = []
    for m in [1, 3, 9]:
        for _ in range(4000):
            xstar = rng.uniform(3, 8)
            valid = 25 + np.arange(12)*42 + rng.normal(0, 4, 12)
            ys = rng.normal(25 + 42*xstar, 4, m)
            jobs.append([float(xstar), valid.tolist(), ys.tolist()])
    results = javascript("""
    const [target,y,readings]=row;
    const model=C.fit(y.map((val,x)=>({x,y:val})));
    const inv=C.inverse(model,readings,target);
    return [inv.m,inv.contains,inv.interval?inv.interval[1]-inv.interval[0]:null];
    """, jobs)
    for m in [1,3,9]:
        group = [r for r in results if r[0]==m]
        finite = [r for r in group if r[1] is not None]
        covered = sum(r[1] for r in finite)
        assert len(finite)==len(group) and .93<=covered/len(group)<=.97
        print("m", m, "contains true x", covered, "/", len(group), "withheld", len(group)-len(finite),
              "median width", round(np.median([r[2] for r in finite]), 5))


if __name__ == "__main__":
    print(np.__version__, scipy.__version__, statsmodels.__version__)
    seed = np.random.default_rng(632187)
    check_distributions(seed)
    check_models(seed)
    coverage(seed)
