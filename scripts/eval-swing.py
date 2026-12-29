"""Independent pendulum controls. Requires Python, NumPy, SciPy and Node.
Run from the repository root. Optionally pass the path to the two public
datasets described in research/swing-study.md. No network or device access.
"""
from pathlib import Path
import csv
import json
import subprocess
import sys

import numpy as np
from scipy.integrate import solve_ivp
from scipy.special import ellipk

HERE = Path(__file__).resolve().parent


def analytic(rng, family):
    T = rng.uniform(.72, 3.8)
    cycles = rng.uniform(14, 33)
    step = 1 / rng.uniform(42, 124)
    t = np.cumsum(step * rng.uniform(.68, 1.32, int(cycles*T/step)))
    if family == "gap":
        t = t[(t < .39*T*cycles) | (t > .51*T*cycles)]
    level = rng.uniform(.006, .04)
    phase = rng.uniform(-np.pi, np.pi)
    envelope = np.exp(-t*rng.uniform(.1, 1.6)/(T*cycles))
    x = envelope * np.sin(2*np.pi*t/T+phase)
    b = np.abs(x) + rng.normal(0, level, len(t))
    if family == "paired":
        b = envelope * np.cos(2*np.pi*t/T+phase) + rng.normal(0, level, len(t))
    if family == "drift":
        x = x + .32 * (t/t[-1]-.5) + rng.uniform(-4, 4)
    if family == "wobble":
        x += .18 * np.cos(2*np.pi*t*6.2/T)
    x += rng.normal(0, level, len(t))
    return T, {"cols": [t.tolist(), x.tolist(), b.tolist()]}


def nonlinear(rng, angle):
    # theta'' + (g / length) sin(theta) = 0. Compare the numerically integrated
    # motion to the finite-amplitude period from the complete elliptic integral.
    w2 = 9.81/rng.uniform(.18, 2.2)
    a = np.deg2rad(angle)
    T = 4*ellipk(np.sin(a/2)**2)/np.sqrt(w2)
    t = np.arange(0, 13*T, 1 / rng.uniform(31, 90))
    sol = solve_ivp(lambda t, y: (y[1], -w2*np.sin(y[0])), (0., float(t[-1])),
                    [a, 0.], t_eval=t, method="DOP853", rtol=1e-10, atol=1e-11)
    assert sol.success
    v = sol.y[1]
    return T, {"cols": [t.tolist(), v.tolist(), (v**2).tolist()]}


def negatives(rng, family):
    t = np.arange(1520) / 80
    if family == "noise":
        x = rng.normal(0, 1, len(t))
    elif family == "ramp":
        x = rng.uniform(-1, 1) + rng.uniform(-2, 2)*t
    elif family == "two":
        x = np.sin(4*np.pi*t/t[-1] + rng.uniform(0, 2*np.pi))
    elif family == "step":
        x = (t > rng.uniform(3, 16)).astype(float)
    else:
        x = np.zeros_like(t)
    return None, {"cols": [t.tolist(), x.tolist(), np.abs(x).tolist()]}


def bridge():
    return subprocess.Popen(["node",str(HERE/"eval-swing.cjs")],stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE,encoding="utf-8",text=True)


def query(proc, payload):
    proc.stdin.write(json.dumps(payload,allow_nan=False,ensure_ascii=True)+"\n")
    proc.stdin.flush()
    return json.loads(proc.stdout.readline())


def finish(proc):
    proc.stdin.close()
    if proc.wait(timeout=25):
        raise ValueError("Node runner failed")


def synthetic(seed):
    rng = np.random.default_rng(seed)
    proc = bridge()
    print("Seed", seed)
    for k in ("paired","folded","gap","drift","wobble","nonlinear","noise","ramp","two","step","constant"):
        n = 32 if k=="nonlinear" else 24
        errors_a,errors_b=[],[]
        relation=shown=0
        for i in range(n):
            if k=="nonlinear":
                T,q=nonlinear(rng,[5,20,45,75][i%4])
            elif k in ("noise","ramp","two","step","constant"):
                T,q=negatives(rng,k)
            else:
                T,q=analytic(rng,k)
            q["direction"]=1 if i%2==0 else -1
            out=query(proc,q)
            a,b=out["a"],out["b"]
            shown+=int(a["ok"])
            if k=="gap":
                assert a["groups"]==2 and b["groups"]==2
            if T is None:
                continue
            if a["ok"]:
                errors_a.append(100*abs(a["span"]/T-1))
            if b["ok"]:
                errors_b.append(100*abs(b["span"]/(T if k=="paired" else T/2)-1))
            relation+=int(out["kind"]==("equal" if k=="paired" else "double"))
        def tail(x):
            return "none" if not x else "median %.4f%% max %.4f%%"%(np.median(x),max(x))
        if T is None:
            print(k,n,"reported A",shown)
        else:
            print(k,n,"A",len(errors_a),tail(errors_a),"B",len(errors_b),tail(errors_b),"ratio",relation)
    finish(proc)

def report(name, pairs):
    usable = [(row,ref) for row,ref in pairs if row.get("a",{}).get("ok")]
    if not usable:
        print(name,"none usable")
        return
    errors = np.array([abs(row["a"]["span"]/ref-1)*100 for row,ref in usable])
    mean_errors = np.array([abs(row["a"]["mean"]/ref-1)*100 for row,ref in usable])
    ratio = {key:sum(row.get("kind")==key for row,_ in usable)
             for key in ["equal","double","half","different","unknown","coverage"]}
    print(name,len(usable),"/",len(pairs),"A median absolute relative difference %.4f%% max %.4f%%"%
          (np.median(errors),errors.max()),"using the mean %.4f%% max %.4f%%"%
          (np.median(mean_errors),mean_errors.max()),"ratios",ratio)


def public(root):
    proc=bridge()
    cleaned,raw,velocity=[],[],[]
    for f in sorted((root/"xu/cleaned_data").glob("len*_cond*_*.csv")):
        t,angle,_,peak=np.loadtxt(f,delimiter=",",skiprows=1).T
        high=t[(peak==1)&(angle>0)]
        low=t[(peak==1)&(angle<0)]
        reference=float(np.median(np.concatenate([np.diff(high),np.diff(low)])))
        cleaned.append((query(proc,{"file":str(f)}),reference))
        velocity.append((query(proc,{"file":str(f),"fields":{"a":2,"b":1}}),reference))
        raw.append((query(proc,{"file":str(root/"xu/raw_data"/f.name)}),reference))
    assert len(cleaned)==45
    for name,pairs in [("cleaned angle",cleaned),("cleaned velocity",velocity),("raw angle",raw)]:
        report(name,pairs)
    whole,selected,proposed=[],[],[]
    with (root/"phone/results/trial_results.csv").open(encoding="utf-8-sig",newline="") as f:
        for trial in csv.DictReader(f):
            filename=root/"phone/data/csv"/(trial["trial"]+".csv")
            ref=float(trial["T_exp_s"])
            q={"file":str(filename)}
            base=query(proc,q)
            assert base["guess"]["a"]==2 and base["guess"]["b"]==4
            whole.append((base,ref))
            proposed.append((query(proc,{**q,"steady":True}),ref))
            a,b=float(trial["analysis_start_s"]),float(trial["analysis_end_s"])
            selected.append((query(proc,{**q,"from":a,"to":b}),ref))
    assert len(whole)==15
    for name,pairs in [("phone full",whole),("phone selected upstream",selected),("phone suggested",proposed)]:
        report(name,pairs)
    finish(proc)


if __name__=="__main__":
    for key in (1117,67204):
        synthetic(key)
    if len(sys.argv)>1:
        public(Path(sys.argv[1]).resolve())
