"""Independent doubles oracle with the Python and Node standard libraries."""
import itertools
import json
import random
from pathlib import Path
import subprocess


def oracle(case):
    q, level, mates, opponents, mode, even = case
    limit = 4 if mode == "fifo" else min(6, len(q))
    picks = []
    for four in itertools.combinations(range(limit), 4):
        if set(four[:2]) != {0, 1}:
            continue
        # Test all permutations, breaking team, side and member symmetry.
        for line in itertools.permutations(four):
            i, j, k, m = line
            if i != four[0] or k > m:
                continue
            a, b, c, d = [q[x] for x in line]
            counts = [mates[a][b], mates[c][d]]
            face = [opponents[x][y] for x in (a, b) for y in (c, d)]
            gap = abs(level[a]+level[b]-level[c]-level[d])
            cost = (gap if even else 0, max(counts), sum(counts), sum(four)-6,
                    max(face), sum(face), four, j)
            picks.append((cost, [a, b, c, d]))
    return [ids for _, ids in sorted(picks)]


def main():
    g = random.Random(271828)
    def square(size):
        mat = [[0]*size for _ in range(size)]
        for i, j in itertools.combinations(range(size), 2):
            mat[i][j] = mat[j][i] = g.randrange(5)
        return mat

    cases = []
    for n, mode, even in itertools.product(range(4, 12), ("fifo", "mix"), (False, True)):
        for _ in range(128):
            cases.append([g.sample(range(n), n), [g.randint(1, 3) for i in range(n)],
                          square(n), square(n), mode, even])
    expected = [oracle(case) for case in cases]
    runner = """
const fs=require('node:fs'),A=require('../docs/rally/core');
const out=JSON.parse(fs.readFileSync(0,'utf8')).map(([queue,levels,partner,opponent,mode,even])=>{
 const players=levels.map(level=>({level,passed:false}));
 return A.choices({players,queue,partner,opponent,mode,even}).map(x=>x.ids);
});
process.stdout.write(JSON.stringify(out));
"""
    run = subprocess.run(["node", "-e", runner], input=json.dumps(cases), text=True,
                         capture_output=True, cwd=Path(__file__).resolve().parent, check=True)
    actual = json.loads(run.stdout)
    if actual != expected:
        raise ValueError("ranking discrepancy")
    print(len(cases), "cases,", sum(map(len, actual)), "ordered alternatives verified")


if __name__ == "__main__":
    main()
