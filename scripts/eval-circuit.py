"""Independent, deterministic lab rotation checks.

Run with Python 3.11+, ortools 9.15 and Node.js. The reference has one
Boolean variable per (group, station, round), including past assignments.
Neither datasets nor network access are needed.
"""
from pathlib import Path
from random import Random
from collections import Counter
import json
import subprocess
from ortools.sat.python import cp_model

root = Path(__file__).resolve().parents[1]
node = """
const L=require('./docs/circuit/rotation.js');
const input=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const result=input.map(row=>L.solve(row.g,row.c,{prefix:row.prefix,baseline:row.base}));
process.stdout.write(JSON.stringify(result));
"""
rng = Random(451603)


def generate():
    rows = []
    for frozen in [False, True]:
        for i in range(240):
            stations = rng.randint(1, 5)
            rounds = rng.randint(stations if frozen else 1, 7)
            groups = rng.randint(1, 8)
            # Rotate simple hand-made routes, then forget their suffixes.
            prefix = []
            if frozen:
                count = rng.randint(1, rounds)
                order = list(range(rounds))
                rng.shuffle(order)
                for group in range(groups):
                    raw = [(group + r) % rounds for r in order[:count]]
                    prefix.append([s if s < stations else -1 for s in raw])
            baseline = [max(1, (groups+rounds-1)//rounds+rng.randint(0, 1)) for _ in range(stations)]
            cap = [[v if rng.random() > 0.4 else rng.randint(0, v) for _ in range(rounds)] for v in baseline]
            if frozen:
                for r in range(count):
                    for s in range(stations):
                        cap[s][r] = max(cap[s][r], sum(row[r] == s for row in prefix))
                if count < rounds and i % 2:
                    for s in range(stations):
                        cap[s][rng.randrange(count, rounds)] = 0
            rows.append(dict(g=groups, c=cap, base=baseline, prefix=prefix))
    return rows


def reference(row):
    g, cap, past = row['g'], row['c'], row['prefix']
    n, m = len(cap), len(cap[0])
    model = cp_model.CpModel()
    x = {(a, b, t): model.new_bool_var('') for a in range(g) for b in range(n) for t in range(m)}
    for a in range(g):
        for b in range(n):
            visits = sum(x[a, b, t] for t in range(m))
            if past:
                model.add(visits == 1)
            else:
                model.add(visits <= 1)
        for t in range(m):
            model.add_at_most_one(x[a, b, t] for b in range(n))
    for b in range(n):
        for t in range(m):
            model.add(sum(x[a, b, t] for a in range(g)) <= cap[b][t])
    for a, path in enumerate(past):
        for t, station in enumerate(path):
            for b in range(n):
                model.add(x[a, b, t] == int(station == b))
    if not past:
        # The two primary goals are visit count, then peak simultaneous teams.
        peak = model.new_int_var(0, g, 'peak')
        for t in range(m):
            model.add(sum(x[a, b, t] for a in range(g) for b in range(n)) <= peak)
        model.maximize((g+1)*sum(x.values())-peak)
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    solver.parameters.max_time_in_seconds = 4
    status = solver.solve(model)
    if past and status == cp_model.INFEASIBLE:
        return False, None, None
    if status != cp_model.OPTIMAL:
        raise RuntimeError((solver.status_name(status), row))
    seats = sum(solver.value(v) for v in x.values())
    return seats == g*n, g*n-seats, solver.value(peak) if not past else None


def verify(row, result):
    g, cap, past = row['g'], row['c'], row['prefix']
    ok, gap, peak = reference(row)
    assert result['status'] != 'limit', row
    assert ok == (result['status'] == 'ok'), (row, result)
    if not ok:
        if not past:
            assert gap == result['missing'], (row, result)
            a = result['advice']
            if a['edits'] is not None:
                edits = a['edits']
                assert sum(e['cap']-e['old'] for e in edits) == gap
                alt = [line.copy() for line in cap]
                for e in edits:
                    assert alt[e['s']][e['r']] == e['old']
                    alt[e['s']][e['r']] = e['cap']
                assert reference(dict(row, c=alt))[0]
        return
    table = result['table']
    assert len(table) == g
    for i, route in enumerate(table):
        assert len(route) == len(cap[0])
        assert sorted(s for s in route if s != -1) == list(range(len(cap)))
        if past:
            assert route[:len(past[i])] == past[i]
    actual = 0
    for r, col in enumerate(zip(*table)):
        actual = max(actual, g-col.count(-1))
        for s in range(len(cap)):
            assert col.count(s) <= cap[s][r]
    if not past:
        assert actual == peak == result['peak'], (peak, row, result)


def main():
    rows = generate()
    results = json.loads(subprocess.check_output(['node', '-e', node], cwd=root, input=json.dumps(rows).encode()))
    assert len(results) == len(rows)
    counts = Counter()
    for i, (row, answer) in enumerate(zip(rows, results)):
        verify(row, answer)
        counts[('frozen' if row['prefix'] else 'free', answer['status'])] += 1
        if answer.get('advice', {}).get('edits'):
            counts['repair verified'] += 1
    print(len(rows), 'rotations', dict(counts))


if __name__ == '__main__':
    main()
