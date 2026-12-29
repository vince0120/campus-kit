"""Independent exhaustive 21-subject check of the validation proposal.

Prepare har.csv with eval-split-har.py and export the 20% balanced plan
from Split Check as har.json (no manual pins). Only metadata is used.
"""
import csv
import json
import numpy as np
from pathlib import Path
import sys

def main():
    csv_path, json_path = map(Path, sys.argv[1:])
    data = list(csv.DictReader(csv_path.read_text(encoding="utf-8-sig").splitlines()))
    plan = json.loads(json_path.read_text(encoding="utf-8-sig"))
    assert len(data) == len(plan["rows"]) == 7352
    unique = sorted(set(row["subject"] for row in data))
    labels = sorted(set(row["label"] for row in data))
    assert len(unique) == 21 and len(labels) == 6
    counts = np.zeros((21, 6), dtype=np.int32)
    old = np.zeros(21, dtype=np.int32)
    chosen = set()
    for r, result in zip(data, plan["rows"]):
        assert r["id"] == result["id"]
        i = unique.index(r["subject"])
        counts[i, labels.index(r["label"])] += 1
        old[i] += int(r["split"] == "val")
        if result["split"] == "val":
            chosen.add(i)
    assert (counts > 0).all() and len(chosen) < 21
    mask = sum(1 << i for i in chosen)
    goal = 20 * counts.sum(axis=0)
    best, winners = None, []
    for start in range(0, 1 << 21, 16384):
        ids = np.arange(start, start+16384, dtype=np.int32)
        ids = ids[(ids > 0) & (ids < (1 << 21) - 1)]
        bits = ((ids[:, None] >> np.arange(21, dtype=np.int32)) & 1)
        delta = 100 * (bits @ counts) - goal
        err = np.abs(delta).sum(axis=1) + np.abs(delta.sum(axis=1))
        moved = old.sum() + bits @ (counts.sum(axis=1) - 2*old)
        cost = err*10000 + moved
        local = int(cost.min())
        if best is None or local < best:
            best, winners = local, []
        if best == local:
            winners.extend(ids[cost == local].tolist())
    print("nonempty divisions, objective, moves, optima, matches", (1<<21)-2,
          best//10000, best%10000, len(winners), mask in winners)
    assert mask in winners

if __name__ == "__main__":
    main()
