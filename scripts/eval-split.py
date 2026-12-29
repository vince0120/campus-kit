"""Exhaustive cross-check of graph membership, fixed test and two priorities.

Run from the repository root with Node and Python 3. No dataset required.
"""
from collections import Counter
import csv
import io
import itertools
import json
from pathlib import Path
import random
import subprocess


def components(rows):
    # Direct pairwise equality on either nonempty grouping field.
    pending = set(range(len(rows)))
    out = []
    while pending:
        found = {pending.pop()}
        while True:
            more = {i for i in pending if any(
                any(rows[i][key] and rows[i][key] == rows[j][key] for key in ("person", "clip"))
                for j in found)}
            if not more:
                break
            pending -= more
            found.update(more)
        out.append(sorted(found))
    return sorted(out)


def enumerate_scores(rows, groups, target, pins):
    free = [g for g in groups if not any(rows[i]["split"] == "test" for i in g)]
    sample = [i for g in free for i in g]
    hist = Counter(rows[i]["label"] for i in sample)
    support = Counter(x for g in free for x in set(rows[i]["label"] for i in g))
    hold = len(rows) - len(sample) - sum(r["split"] == "test" for r in rows)
    scores = {"balance": None, "keep": None}
    count = 0
    options = [[pins[g[0]]] if g[0] in pins else ["train", "val"] for g in free]
    for choices in itertools.product(*options):
        count += 1
        dest = {i: part for g, part in zip(free, choices) for i in g}
        val = [i for i in sample if dest[i] == "val"]
        nv = Counter(rows[i]["label"] for i in val)
        train_missing = sum(nv[k] == hist[k] for k in hist)
        empty = int(len(val) in (0, len(sample)))
        val_missing = sum(support[k] >= 2 and nv[k] == 0 for k in hist)
        err = abs(100*len(val) - target*len(sample))
        err += sum(abs(100*nv[k] - target*hist[k]) for k in hist)
        moves = sum(dest[i] != rows[i]["split"] for i in sample)
        for mode, extra in [("balance", [val_missing, err, moves]), ("keep", [moves, val_missing, err])]:
            value = [train_missing, empty, *extra]
            if scores[mode] is None or value < scores[mode]:
                scores[mode] = value
    return scores, count, hold


def sample(rng):
    rows = []
    for person in range(rng.randint(1, 10)):
        for visit in range(rng.randint(1, 3)):
            shared = "link-" + str(rng.randrange(6)) if rng.random() < .19 else ""
            rows.append(dict(id=f"id-{len(rows):02d}", person=f"p{person}", clip=shared,
                             split=rng.choices(["train", "val", "test"], [6, 3, 1])[0],
                             label=rng.choice("AAABBCCDE")))
    groups = components(rows)
    pins = {g[0]: rng.choice(["train", "val"]) for g in groups if
            not any(rows[i]["split"] == "test" for i in g) and rng.random() < .21}
    target = rng.randint(1, 50)
    scores, count, hold = enumerate_scores(rows, groups, target, pins)
    text = io.StringIO()
    writer = csv.DictWriter(text, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
    return dict(csv=text.getvalue(), groups=groups, pins=pins, target=target,
                scores=scores, checked=count, hold=hold)


VERIFY = """
const a=require('node:assert/strict'),I=require('./input'),G=require('./graph'),P=require('./solve');
const rows=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
for(const row of rows){
 const t=I.read(row.csv),g=G.link(I.select(t,I.suggest(t)));
 a.equal(g.impact.hold,row.hold);
 a.deepEqual(g.components.map(c=>c.list.map(r=>r.i)),row.groups);
 const pins=new Map(Object.entries(row.pins).map(([i,part])=>[g.member[Number(i)],part]));
 for(const prefer of ['balance','keep']){
   const out=P.solve(g,{pins,prefer,target:row.target});
   a.ok(out.exact);a.deepEqual(out.score,row.scores[prefer]);a.equal(out.checks,row.checked);
   a.equal(out.ok,!out.score[0]&&!out.score[1]);
   for(const rs of row.groups){
     const locked=rs.some(i=>g.rows[i].side==='test');
     for(const i of rs){
       if(locked)a.equal(out.side[i],g.rows[i].side==='test'?'test':'hold');
       else a.equal(out.side[i],out.side[rs[0]]);
     }
   }
   for(const [i,part] of Object.entries(row.pins))a.equal(out.side[Number(i)],part);
 }
}
"""


def main():
    rng = random.Random(29067)
    base = Path(__file__).resolve().parents[1] / "docs" / "split"
    stats = Counter()
    for _ in range(10):
        cases = [sample(rng) for _ in range(180)]
        for c in cases:
            stats["samples"] += 1
            stats["rows"] += sum(map(len, c["groups"]))
            stats["assignments"] += c["checked"]
            stats["plans"] += 2
            stats["pins"] += len(c["pins"])
            stats["quarantined"] += c["hold"]
            stats["infeasible"] += int(any(c["scores"]["balance"][:2]))
        subprocess.run(["node", "-e", VERIFY], cwd=base, check=True, text=True,
                       input=json.dumps(cases, separators=(",", ":")))
    print(dict(stats))


if __name__ == "__main__":
    main()
