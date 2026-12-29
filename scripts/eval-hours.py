"""Compare the event-based office hours planner with a one-minute simulation.

No student records. Deterministic artificial snapshots only. The reference
does not jump to a desk's next available time or use the JS batch function.
Run from the source checkout with Python and Node.
"""
from collections import Counter
import json
from pathlib import Path
import random
import subprocess


def scenario(rng):
    now = 40
    pace = rng.randint(1, 14)
    rules = dict(pace=pace, slow=rng.randint(pace, 20), cap=rng.randint(1, 4),
                 end=now + rng.randint(0, 82), first=bool(rng.randrange(2)))
    people = []
    desks = []
    for n in range(1, rng.randint(1, 4) + 1):
        busy = None
        if rng.randrange(3) == 0:
            prior = rng.randint(1, 15)
            busy = dict(at=now - rng.randint(0, 25), ids=[n], pace=prior,
                        slow=rng.randint(prior, 25))
            people.append(dict(id=n, seq=n, status="talk", served=0))
        desks.append(dict(n=n, on=rng.random() > .18, busy=busy))
    size = rng.randrange(0, 32)
    queue = list(range(5, 5 + size))
    rng.shuffle(queue)
    for seq, number in enumerate(queue, 5):
        status = rng.choice(["ready"] * 5 + ["away"] * 2)
        eta = rng.choice([None, now, now - 5, now + rng.randint(1, 65),
                          now + rng.randint(1, 12)]) if status == "away" else None
        topic = rng.choice(["Q1", "Q1", "Q1", "Q2", "Q3", ""])
        people.append(dict(id=number, seq=seq, status=status, eta=eta,
                           served=rng.choice([0, 0, 1, 2]), topic=topic,
                           share=bool(topic) and rng.random() > .18))
    rng.shuffle(people)
    return dict(now=now, rules=rules, people=people, desks=desks)


def simulate(s, mode):
    cfg = s["rules"]
    pool = [p for p in s["people"] if p["status"] in ("ready", "away")]
    paused = {p["id"] for p in pool if p["status"] == "away"
              and (p["eta"] is None or p["eta"] <= s["now"])}
    line = [p for p in pool if p["id"] not in paused]
    free = {}
    for d in s["desks"]:
        if d["on"]:
            call = d["busy"]
            if call is None:
                free[d["n"]] = 0
            else:
                free[d["n"]] = max(1, call["at"] + call[mode] - s["now"])
    entries = []
    for minute in range(s["now"], cfg["end"]):
        if minute + cfg[mode] > cfg["end"]:
            break
        for desk, remaining in free.items():
            if remaining:
                free[desk] -= 1
                continue
            here = [p for p in line if p["status"] == "ready" or p["eta"] <= minute]
            if not here:
                continue
            here.sort(key=lambda p: p["seq"])
            if cfg["first"]:
                here = [p for p in here if p["served"] == 0] + [p for p in here if p["served"] > 0]
            group = [here[0]]
            for current in here[1:]:
                if len(group) >= cfg["cap"] or not all(p["share"] for p in [*group, current]):
                    break
                if cfg["first"] and bool(group[0]["served"]) != bool(current["served"]):
                    break
                if group[0]["topic"] != current["topic"]:
                    break
                group.append(current)
            for p in group:
                line.remove(p)
            entries.append(dict(start=minute, end=minute + cfg[mode], desk=desk, ids=[p["id"] for p in group]))
            free[desk] = cfg[mode] - 1
    return dict(entries=entries, unknown=sorted(paused),
                unplaced=sorted(p["id"] for p in line))


CHECK = """
const a=require('node:assert/strict'),L=require('./line.js');
const tests=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
for(const row of tests){
  const out=L.forecast(row.state,row.mode);
  const rank=(x,y)=>x-y;
  a.deepEqual(out.entries,row.entries);
  a.deepEqual(out.unknown.slice().sort(rank),row.unknown);
  a.deepEqual(out.unplaced.slice().sort(rank),row.unplaced);
  a.equal(out.served+out.unknown.length+out.unplaced.length,out.total);
  for(const item of out.entries)for(const id of item.ids)a.equal(out.byId.get(id),item);
  if(row.trial){
    const {id,rows}=row.trial;
    a.deepEqual(L.returns(row.state,id),rows);
  }
}
"""


def main():
    rng = random.Random(12029)
    base = Path(__file__).resolve().parents[1] / "docs" / "hours"
    totals = Counter()
    for batch in range(12):
        tests = []
        for _ in range(192):
            state = scenario(rng)
            totals["snapshots"] += 1
            for mode in ("pace", "slow"):
                truth = simulate(state, mode)
                tests.append(dict(state=state, mode=mode, **truth))
                # Give one waiting or away ticket every possible return in
                # the next hour and independently replay both durations.
                target = next((p for p in state["people"] if p["status"] != "talk"), None)
                if batch == 0 and mode == "pace" and target:
                    rows = []
                    for delay in range(1, 61):
                        trial = dict(target, status="away", eta=state["now"] + delay)
                        changes = [trial if p is target else p for p in state["people"]]
                        result = dict(delay=delay)
                        for pace in ("pace", "slow"):
                            plan = simulate(dict(state, people=changes), pace)
                            result[pace] = next((t["start"] for t in plan["entries"]
                                                 if target["id"] in t["ids"]), None)
                            totals["return_checks"] += 1
                            totals["return_fits"] += int(result[pace] is not None)
                        rows.append(result)
                    tests[-1]["trial"] = dict(id=target["id"], rows=rows)
                    totals["return_grids"] += 1
                totals["plans"] += 1
                totals["turns"] += len(truth["entries"])
                totals["group_turns"] += sum(len(t["ids"]) > 1 for t in truth["entries"])
                totals["seats"] += sum(len(t["ids"]) for t in truth["entries"])
                totals["unknown"] += len(truth["unknown"])
                totals["unplaced"] += len(truth["unplaced"])
        subprocess.run(["node", "-e", CHECK], cwd=base, check=True, text=True,
                       input=json.dumps(tests, separators=(",", ":")))
    print(dict(totals))


if __name__ == "__main__":
    main()
