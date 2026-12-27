"""Validate Study Stops with an independent integer model, Python 3.11+ and OR-Tools.
Only generated examples. No browser, account, map or saved classroom data needed.
"""
from pathlib import Path
from random import Random
import json
import statistics
import subprocess
from ortools.sat.python import cp_model

RNG = Random(20270118)
AA = ["North", "South", "West", "Hall"]
ROOT = Path(__file__).resolve().parents[1]


def fmt(t):
    return f"{t//60:02d}:{t%60:02d}"


def clock(s):
    return int(s[:2])*60+int(s[-2:])


def part(start, end, count):
    out = []
    for _ in range(count):
        a = RNG.randint(start, end-12)
        b = RNG.randint(a+12, end)
        out.append(f"{fmt(a)}-{fmt(b)}")
    return ", ".join(out)


def case(i):
    start = RNG.randint(7*60, 14*60)
    end = start + RNG.randint(65, 260)
    access = f"{fmt(start-10)}-{fmt(end+20)}"
    rooms = []
    for j in range(RNG.randint(3, 11)):
        rooms.append(dict(name=f"R{j}", area=RNG.choice(AA),
                          open=access if RNG.random()<0.84 else part(start-5, end+4, 1),
                          free=part(start-16, end+30, RNG.choice([1, 1, 2, 3])),
                          busy=part(start, end, RNG.choice([0, 0, 0, 1])),
                          power=RNG.random()>0.3, skip=RNG.random()<0.08,
                          kind=RNG.choice(["quiet", "talk", "both"]), seen=""))
    if i % 9 == 0:
        rooms[0].update(free=f"{fmt(start-3)}-{fmt(start+36)}", open=access, busy="",
                        skip=False, kind="both", power=True)
    return {"rooms": rooms, "date": "2027-01-18", "start": fmt(start), "end": fmt(end),
            "from": RNG.choice(AA+[""]), "to": RNG.choice(AA+[""]), "min": RNG.randint(7, 32),
            "early": RNG.randrange(13), "reserve": RNG.randrange(5), "pack": RNG.randrange(7),
            "local": RNG.randrange(5), "walk": None if i % 11 == 0 else RNG.randint(5, 18),
            "kind": RNG.choice(["quiet", "either", "talk"]), "power": RNG.random()<0.25,
            "pin": "R0" if i % 9 == 0 else "", "times": "North|South|8\nSouth|West|x\nWest|Hall|11"}


def mask(txt):
    ans = set()
    if txt:
        for block in txt.split(", "):
            a, b = map(clock, block.split("-"))
            ans.update(range(a,b))
    return ans


def windows(p):
    out = []
    for i, r in enumerate(p["rooms"]):
        if r["skip"] or p["power"] and not r["power"]:
            continue
        if p["kind"]!="either" and r["kind"] not in ("both",p["kind"]):
            continue
        valid = mask(r["open"]) & mask(r["free"]) - mask(r["busy"])
        for t in sorted(valid):
            if t-1 in valid:
                continue
            e = t+1
            while e in valid:
                e += 1
            lo = max(t,clock(p["start"]))
            hi = min(e-p["pack"]-p["reserve"],clock(p["end"]))
            if hi-lo>=p["min"]:
                out.append([i, AA.index(r["area"]), lo, hi])
    return out


def distance(p, a, b):
    if not a or not b:
        return 0
    if a == b:
        return p["local"]
    for row in p["times"].splitlines():
        x,y,n = row.split("|")
        if {x,y} == {a,b}:
            return None if n=="x" else int(n)
    return p["walk"]


def solve(p, available, steps):
    if not available:
        return None
    a, b = clock(p["start"]), clock(p["end"])
    model = cp_model.CpModel()
    def var(name, lo=a, hi=b):
        return model.new_int_var(lo,hi,name)
    legs = [(i,j,distance(p,x,y)) for i,x in enumerate(AA) for j,y in enumerate(AA) if distance(p,x,y) is not None]
    travel, spans = [], []
    last_area, last_end = None, None
    for s in range(steps):
        room, z = var(f"room{s}",0,len(p["rooms"])-1), var(f"z{s}",0,3)
        lo,hi,start,end = [var(t+str(s)) for t in ["lo","hi","a","b"]]
        model.add_allowed_assignments([room,z,lo,hi],available)
        model.add(start>=lo)
        model.add(end<=hi)
        model.add(end-start>=p["min"])
        spans.append(end-start)
        walk = var(f"walk{s}",0,240)
        if s:
            model.add_allowed_assignments([last_area,z,walk],legs)
            model.add(start>=last_end+p["pack"]+walk)
        elif p["pin"]:
            model.add(room==0)
            model.add(start==a)
            model.add(walk==0)
        else:
            table = [(i,distance(p,p["from"],x)) for i,x in enumerate(AA) if distance(p,p["from"],x) is not None]
            model.add_allowed_assignments([z,walk],table)
            model.add(start>=a+walk)
        travel.append(walk)
        last_area, last_end = z,end
    out = var("exit",0,240)
    travel.append(out)
    table = [(i,distance(p,x,p["to"])) for i,x in enumerate(AA) if distance(p,x,p["to"]) is not None]
    model.add_allowed_assignments([last_area,out],table)
    arrival = last_end+p["pack"]+out
    model.add(arrival+p["early"]<=b)
    # At most 1,440 minutes in one day. This is lexicographic for fixed steps.
    model.maximize((sum(spans)*2000-sum(travel))*2000-arrival)
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    status = solver.solve(model)
    if status==cp_model.INFEASIBLE:
        return None
    assert status==cp_model.OPTIMAL
    return (solver.value(sum(spans)),1-steps,-solver.value(sum(travel)),-solver.value(arrival))


def replay(p, plan, options):
    position, t = p["from"], clock(p["start"])
    study, travel, waiting = 0, 0, 0
    for k,q in enumerate(plan["stops"]):
        i = q["index"]
        room = p["rooms"][i]
        assert room["name"] == q["name"] and room["area"] == q["area"]
        assert any(j==i and lo<=q["start"]<q["end"]<=hi for j,z,lo,hi in options)
        if k==0 and p["pin"]:
            assert q["name"]==p["pin"] and q["start"]==t
            leg = 0
        else:
            leg = distance(p,position,q["area"])
        assert q["depart"]==t and leg is not None and leg==q["leg"]
        assert q["start"]-t-leg==q["wait"]>=0
        assert q["end"]-q["start"]==q["minutes"]>=p["min"]
        assert q["leave"]==q["end"]+p["pack"]<=q["close"]-p["reserve"]
        travel += leg
        study += q["minutes"]
        waiting += q["wait"]
        position, t = q["area"], q["leave"]
    final = distance(p,position,p["to"])
    assert final is not None and final==plan["finalLeg"] and t+final==plan["arrival"]
    assert plan["slack"]==clock(p["end"])-t-final>=p["early"]
    assert study==plan["minutes"] and travel+final==plan["walk"] and waiting==plan["wait"]
    assert plan["packing"]==len(plan["stops"])*p["pack"]
    assert sum(plan[key] for key in ("minutes","walk","wait","packing","slack"))==clock(p["end"])-clock(p["start"])


if __name__ == "__main__":
    cases = [case(i) for i in range(160)]
    runner = """
const S=require('./docs/rooms/routes.js'),fs=require('node:fs');
const data=JSON.parse(fs.readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(data.map(t=>S.solve(S.prepare(t)))));
"""
    results = json.loads(subprocess.check_output(["node","-e",runner],cwd=ROOT,input=json.dumps(cases).encode()))
    missing = 0
    gains = []
    for i,(p,solutions) in enumerate(zip(cases,results,strict=True)):
        options = windows(p)
        best = None
        for steps,plan in enumerate(solutions,1):
            value = solve(p,options,steps)
            if value and (not best or value>best):
                best = value
            if plan:
                got = (plan["minutes"],1-len(plan["stops"]),-plan["walk"],-plan["arrival"])
                assert got==best, (i,steps,got,best)
                replay(p,plan,options)
            else:
                assert best is None, (i,steps,best)
                missing += 1
        if solutions[0]:
            gains.append(solutions[-1]["minutes"]-solutions[0]["minutes"])
    print("Validated",len(cases)*4,"budget choices including",missing,"infeasible")
    improved = [v for v in gains if v>0]
    print(len(gains),"single-room feasible,",len(improved),"improved, median positive gain",statistics.median(improved))
