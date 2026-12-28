"""Cross-check Section Swap on real meeting times with generated participants.
Use OR-Tools 9.15.6755 and Node >=20. Pass a folder with the five public
module JSON files noted in research/swap-study.md. No user data is needed.
"""
from collections import Counter, defaultdict
from itertools import product
from pathlib import Path
from random import Random
import hashlib
import json
import subprocess
import sys
from ortools.sat.python import cp_model

CODES = ["MA1521", "CS1010S", "CS2030S", "ST2334", "MA2001"]
WEEKDAYS = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split()


def read(base):
    pool = {}
    for c in CODES:
        raw = (base / (c + ".json")).read_bytes()
        data = json.loads(raw)
        assert data["moduleCode"] == c
        rows = next(s["timetable"] for s in data["semesterData"] if s["semester"] == 1)
        kind = "Laboratory" if c == "CS2030S" else "Tutorial"
        sections = {}
        for row in rows:
            if row["lessonType"] != kind:
                continue
            name = row["classNo"]
            assert name not in sections and isinstance(row["weeks"], list)
            sections[name] = (WEEKDAYS.index(row["day"]) + 1, row["startTime"],
                              row["endTime"], tuple(row["weeks"]))
        print(c, len(sections), hashlib.sha256(raw).hexdigest(), flush=True)
        pool[c] = sections
    return pool


def generate(rng, pool, case):
    selected = rng.sample(CODES, 1 + case % 4)
    times, slots, sections = [], {}, []
    for c in selected:
        choices = rng.sample(sorted(pool[c]), rng.randint(3, 5))
        sections.append(choices)
        for name in choices:
            day, a, b, weeks = pool[c][name]
            times.append(f"{c},{name},{day},{a[:2]}:{a[2:]},{b[:2]}:{b[2:]}," + " ".join(map(str, weeks)))
            # Independent half-hour occupancy sets for these whole-hour rows.
            assert a.endswith("00") and b.endswith("00")
            slots[c, name] = {(d, day, h) for d in weeks for h in range(int(a[:2]), int(b[:2]))}

    def conflicts(combination):
        occupied = set()
        for pair in zip(selected, combination):
            if occupied & slots[pair]:
                return True
            occupied.update(slots[pair])
        return False

    combos = list(product(*sections))
    good = [v for v in combos if not conflicts(v)]
    if len(good) < 2:
        return generate(rng, pool, case)
    lines, requests, bad = [], [], []
    n = rng.choice([12, 18, 25, 32, 40, 52])
    for i in range(n):
        start = rng.choice(good)
        opts = rng.sample([v for v in combos if v != start], min(len(combos) - 1, rng.randint(1, 4)))
        requests.append([start] + opts)
        lines.append("Q%03d," % i + ",".join("/".join(v) for v in requests[-1]))
        bad.extend([i, j] for j, v in enumerate(requests[-1]) if conflicts(v))
    excluded = [rng.randrange(n)] if case % 5 == 2 else []
    src = dict(subjects=",".join(selected), requests="\n".join(lines), times="\n".join(times), blocks="")
    return dict(src=src, excluded=excluded), requests, bad

def compare(requests, bad, excluded, pair, result):
    original, chosen, movement = Counter(), Counter(), Counter()
    for i, (opts, j) in enumerate(zip(requests, result["picks"])):
        assert (i not in excluded or j == 0) and [i, j] not in bad
        original.update(enumerate(opts[0]))
        chosen.update(enumerate(opts[j]))
        for k, (a, b) in enumerate(zip(opts[0], opts[j])):
            if a != b:
                movement[k, a, b] += 1
    assert original == chosen
    if pair:
        assert all(n == movement[k, b, a] for (k, a, b), n in movement.items())
    model = cp_model.CpModel()
    classes, changes, values = defaultdict(list), defaultdict(list), []
    b = len(requests) + 1
    weight = [0, b**3 + b**2, b**3 + b, b**3 + 1, b**3]
    for i, opts in enumerate(requests):
        flags = []
        for j, v in enumerate(opts):
            if [i, j] in bad or (j and i in excluded):
                continue
            flag = model.new_bool_var(f"seat_{i}_{j}")
            flags.append(flag)
            values.append(flag * weight[j])
            for k, section in enumerate(v):
                classes[k, section].append(flag)
                if pair and opts[0][k] != section:
                    changes[k, opts[0][k], section].append(flag)
        model.add_exactly_one(flags)
    for key, flags in classes.items():
        model.add(sum(flags) == original[key])
    for (k, a, dest), flags in changes.items():
        model.add(sum(flags) == sum(changes.get((k, dest, a), [])))
    model.maximize(sum(values))
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    solver.parameters.max_time_in_seconds = 6
    solver.parameters.random_seed = 41
    status = solver.solve(model)
    value = sum(weight[j] for j in result["picks"])
    if result["exact"]:
        assert solver.objective_value <= value
    if status == cp_model.OPTIMAL:
        assert value <= solver.objective_value
        if result["exact"]:
            assert value == solver.objective_value
        return "equal" if value == solver.objective_value else "below"
    return "unproven"


def main():
    pool = read(Path(sys.argv[1]))
    rng = Random(70453)
    cases = [generate(rng, pool, i) for i in range(100)]
    batch = [c[0] for c in cases]
    script = Path(__file__).with_name("eval-swap.cjs")
    response = subprocess.run(["node", str(script)], input=json.dumps(batch),
                              stdout=subprocess.PIPE, text=True, check=True)
    out = json.loads(response.stdout)
    print("HiGHS", out["highs"])
    assert len(out["outputs"]) == len(cases)
    totals, times = Counter(), []
    for i, ((case, req, bad), got) in enumerate(zip(cases, out["outputs"])):
        assert got["conflict"] == bad
        totals.update(dict(people=len(req), choices=sum(len(x) - 1 for x in req),
                           clashes=len(bad), withdrawn=len(case["excluded"])))
        for mode in ["cycle", "pair"]:
            result = got[mode]
            status = compare(req, bad, case["excluded"], mode == "pair", result)
            times.append(result["millis"])
            if not result["exact"] or status != "equal":
                print(i, mode, status, result["exact"], result["counts"], flush=True)
            totals[mode + "_" + status] += 1
            totals[mode + "_mip"] += result["mip"]
            totals[mode + "_proven"] += result["exact"]
            totals[mode + "_moves"] += len(req) - result["counts"][0]
            totals[mode + "_first"] += result["counts"][1]
            totals[mode + "_groups"] += result["groups"]
        delta = got["pair"]["counts"][0] - got["cycle"]["counts"][0]
        totals["cycle_more"] += delta > 0
        totals["cycle_less"] += delta < 0
    print(totals, "time ms", sorted(times)[99], sorted(times)[189], max(times))


if __name__ == "__main__":
    main()
