"""Cross-check the four priorities with separate SciPy MILP solves.
Run python scripts/eval-slots.py from a checkout with Node, SciPy and NumPy.
"""
from pathlib import Path
import json
import random
import subprocess

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import csr_matrix

root = Path(__file__).resolve().parents[1]
rng = random.Random(301228)
js = r"""
const M=require('./docs/slots/match.js');
const tests=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(tests.map(({data,prior})=>{
 const r=M.solve(data,prior);
 return [r.bookings.length,r.retained,r.preferred,r.spread];
})));
"""


def sample():
    slots = [dict(id=f"S{i}", room=f"R{i}", date="2027-04-17", start="19:00", end="19:25",
                  cap=rng.randrange(6)) for i in range(rng.randrange(3, 12))]
    prior, people, locks = [], [], []
    left = {s["id"]: s["cap"] for s in slots}
    for j in range(rng.randrange(10, 41)):
        name = f"U{j}"
        ids = list(left)
        rng.shuffle(ids)
        pick = ids[:rng.randrange(len(ids) + 1)]
        mid = rng.randrange(len(pick) + 1)
        people.append(dict(id=name, first=pick[:mid], also=pick[mid:]))
        if rng.random() < .7:
            prior.append(dict(id=name, slot=rng.choice(ids)))
        if pick and rng.random() < .22 and left[pick[0]]:
            locks.append(dict(id=name, slot=pick[0]))
            left[pick[0]] -= 1
    return dict(data=dict(people=people, locks=locks, slots=slots), prior=prior)


def independently(data, prior):
    people, slots = data["people"], data["slots"]
    n, m = len(people), len(slots)
    locks = {(r["id"], r["slot"]) for r in data["locks"]}
    old = {(r["id"], r["slot"]) for r in prior}
    # One binary variable per person/slot pair. A continuous variable per slot
    # bounds its squared load by the upper envelope of consecutive secants.
    width = n*m + m
    bounds = np.zeros((2, width))
    bounds[1, n*m:] = np.inf
    integral = np.zeros(width)
    integral[:n*m] = 1
    goals = np.zeros((4, width))
    goals[3, n*m:] = 1
    lhs, rhs = [], []
    for i, person in enumerate(people):
        possible = person["first"] + person["also"]
        row = np.zeros(width)
        for j, slot in enumerate(slots):
            k = i*m+j
            pair = person["id"], slot["id"]
            row[k] = 1
            bounds[:, k] = [int(pair in locks), int(slot["id"] in possible)]
            goals[:3, k] = [-1, -int(pair in old), -int(slot["id"] in person["first"])]
        lhs.append(row)
        rhs.append(1)
    for j, slot in enumerate(slots):
        load = np.zeros(width)
        load[j:n*m:m] = 1
        lhs.append(load)
        rhs.append(slot["cap"])
        for level in range(slot["cap"]):
            row = load * (2*level+1)
            row[n*m+j] = -1
            lhs.append(row)
            rhs.append(level*(level+1))
    constraints = [LinearConstraint(csr_matrix(lhs), -np.inf, rhs)]
    score = []
    for index, c in enumerate(goals):
        res = milp(c, integrality=integral, bounds=Bounds(*bounds), constraints=constraints,
                   options={"mip_rel_gap": 0})
        if not res.success:
            raise RuntimeError(res.message)
        value = round(res.fun)
        constraints.append(LinearConstraint(c, value, value))
        score.append(value if index == 3 else -value)
    return score


tests = [sample() for _ in range(160)]
out = subprocess.run(["node", "-e", js], cwd=root, check=True, input=json.dumps(tests),
                     capture_output=True, text=True)
answers = json.loads(out.stdout)
assert len(answers) == len(tests)
for i, item in enumerate(tests):
    oracle = independently(**item)
    assert oracle == answers[i], (i, oracle, answers[i])
print(f"{len(tests)} schedules matched {4 * len(tests)} independent MILP objectives.")
