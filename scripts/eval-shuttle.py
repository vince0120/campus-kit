"""Compare earliest arrival and latest feasible start to integer scheduling.
Only generated data. Run with Python 3.11+, OR-Tools 9.15 and Node 22+.
"""
from datetime import date, timedelta
import json
from pathlib import Path
from random import Random
import subprocess
from ortools.sat.python import cp_model

rng = Random(20270308)
root = Path(__file__).resolve().parents[1]


def text(t):
    return f"{(t // 60) % 24:02}:{t % 60:02}"


def make(i):
    overnight = i % 4 == 0
    day = date(2027, 3, 1) + timedelta(days=rng.randrange(15))
    lo = rng.randint(21*60, 23*60) if overnight else rng.randint(6*60, 18*60)
    hi = rng.randint(1441, 1560) if overnight else lo + rng.randint(30, 160)
    q = dict(date=day.isoformat(), to="E", after=text(lo), before=text(hi),
             tomorrow=overnight, direct=(i % 9 == 4), walk=rng.randrange(11),
             queue=rng.randrange(7), change=rng.randrange(12), early=rng.randrange(10),
             last=rng.randrange(13), delay=rng.randint(0, 27))
    q["from"] = "W"
    rows = []
    for j in range(rng.randint(10, 28)):
        a, b = [("W", "S"), ("S", "E"), ("W", "N"), ("N", "E"),
                ("W", "E"), ("N", "S"), ("E", "W")][j % 7]
        d = rng.choice(["12345", "67", "1234567", "1234", "147", "25"])
        note = (day + timedelta(days=rng.randrange(1 + int(overnight)))).isoformat()
        alt = rng.choice(["add", "skip"] + [""] * 6)
        when = sorted(set(text(rng.randint(lo-60, hi+55)) for _ in range(rng.randint(1, 3))))
        r = dict(tag=f"T{j}", to=b, times=" ".join(when), ride=rng.randint(4, 65),
                 days=d, omit=note if alt == "skip" else "", add=note if alt == "add" else "")
        r["from"] = a
        rows.append(r)
    return dict(q=q, rows=rows)


def minutes(s):
    hh, mm = map(int, s.split(":"))
    return hh*60+mm


def solve(case, lag, latest):
    """Pick one initial and at most one connecting service. Constrain clocks
    separately from path selection. The objective also breaks arrival ties."""
    q = case["q"]
    model = cp_model.CpModel()
    options, connections = [], []
    for offset in range(1 + int(q["tomorrow"])):
        d = date.fromisoformat(q["date"]) + timedelta(days=offset)
        for r in case["rows"]:
            if r["omit"] == str(d):
                continue
            if str(d.isoweekday()) not in r["days"] and r["add"] != str(d):
                continue
            for time in r["times"].split():
                dep = minutes(time) + 1440*offset
                if r["from"] == "W" and (r["to"] == "E" or not q["direct"]):
                    options.append((model.new_bool_var(""), dep, dep + r["ride"], r["to"]))
                if r["to"] == "E" and r["from"] in ("S", "N") and not q["direct"]:
                    connections.append((model.new_bool_var(""), dep, dep + r["ride"], r["from"]))
    model.add_exactly_one([b for b, *_ in options])
    door = model.new_int_var(minutes(q["after"]), 2880, "door")
    arr = model.new_int_var(0, 4000, "arr")
    at_hub = model.new_int_var(0, 4000, "hub")
    for hub in ("S", "N"):
        model.add(sum(b for b, *_, k in options if k == hub) ==
                  sum(b for b, *_, k in connections if k == hub))
    for b, dep, ends, stop in options:
        model.add(door == dep-q["walk"]-q["queue"]).only_enforce_if(b)
        if stop == "E":
            model.add(arr == ends + lag + q["last"]).only_enforce_if(b)
        else:
            model.add(at_hub == ends + lag).only_enforce_if(b)
    for b, dep, ends, _ in connections:
        model.add(at_hub + q["change"] + q["queue"] <= dep).only_enforce_if(b)
        model.add(arr == ends+q["last"]).only_enforce_if(b)
    if latest:
        model.add(arr + q["early"] <= minutes(q["before"]) + 1440*q["tomorrow"])
        model.maximize(5000*door-arr)
    else:
        model.minimize(5000*arr-door)
    solver = cp_model.CpSolver()
    solver.parameters.num_search_workers = 1
    status = solver.solve(model)
    if status == cp_model.INFEASIBLE:
        return None
    assert status == cp_model.OPTIMAL
    return [solver.value(door), solver.value(arr)]


cases = [make(i) for i in range(300)]
batch = """
const R=require('./docs/shuttle/routes.js'),rows=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const view=p=>p?[p.leave,p.arrive]:null;
console.log(JSON.stringify(rows.map(c=>{
 const {baseline:b,stress:s}=R.plan(R.table(c.rows),c.q);
 return [b.first,b.last,s.first,s.last].map(view);
})));
"""
got = json.loads(subprocess.run(["node", "-e", batch], input=json.dumps(cases),
                                cwd=root, capture_output=True, text=True, check=True).stdout)
empty = 0
for i, case in enumerate(cases):
    expected = [solve(case, lag, latest) for lag in (0, case["q"]["delay"]) for latest in (False, True)]
    empty += expected.count(None)
    assert got[i] == expected, (i, case, got[i], expected)
print(f"{len(cases)} schedules · {len(cases)*4} optima/feasibility results matched · {empty} infeasible")
