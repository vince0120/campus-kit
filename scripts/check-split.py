"""Validate a CampusKit split plan against the original UTF-8 CSV/TSV.

    python scripts/check-split.py original.csv CampusKit-split.json

Reads metadata and the plan only. This does not move or overwrite any samples.
"""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import io
import json
from pathlib import Path
import unicodedata


def require(ok, message):
    if not ok:
        raise ValueError(message)


# Use the set of whitespace characters defined by JavaScript String.trim.
WS = "\t\n\v\f\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"


def normal(v):
    return unicodedata.normalize("NFKC", v).lower().strip(WS)


def partition(value):
    v = "".join(c for c in normal(value) if c not in WS + "_-")
    if v in {"train", "training", "训练", "训练集"}:
        return "train"
    if v in {"val", "valid", "validation", "dev", "验证集", "验证", "开发集"}:
        return "val"
    if v in {"test", "testing", "holdout", "测试", "测试集", "留出集"}:
        return "test"
    raise ValueError("Unrecognized source split")


def verify(text, plan):
    require(plan.get("format") == "campuskit-split/1", "Unrecognized plan format")
    actual = hashlib.sha256(text.encode("utf-8")).hexdigest()
    require(actual == plan["sha256"], "Source differs from the text used for this plan")
    sep = plan["delimiter"]
    require(sep in [",", ";", "\t"], "Unexpected delimiter")
    reader = csv.reader(io.StringIO(text), delimiter=sep)
    table = [r for r in reader if r and (len(r) > 1 or r[0].strip(WS))]
    require(len(table) > 1, "Empty table")
    cols = table.pop(0)
    require(len(table) == len(plan["rows"]), "Row count differs")
    cfg = plan["columns"]
    required = [cfg[k] for k in ("id", "side", "label") if cfg[k] != -1] + cfg["group"]
    require(1 <= len(cfg["group"]) <= 4 and len(set(required)) == len(required)
            and all(type(k) is int and 0 <= k < len(cols) for k in required), "Check column selection")
    require(type(cfg["fold"]) is bool, "Unexpected normalization rule")
    ids, train, usable = set(), set(), set()
    counts = Counter()
    by_key = defaultdict(list)
    membership = defaultdict(list)
    changes = 0
    keys = []
    for i, (row, out) in enumerate(zip(table, plan["rows"])):
        require(len(row) == len(cols), f"Malformed record {i + 1}")
        name = row[cfg["id"]] if cfg["id"] >= 0 else f"row-{i+1}"
        require(name.strip(WS) and name not in ids, f"Check ID at record {i+1}")
        ids.add(name)
        before = partition(row[cfg["side"]]) if cfg["side"] >= 0 else "train"
        require(out["row"] == i+1 and out["id"] == name and before == out["before"],
                f"Plan does not match record {i+1}")
        current = out["split"]
        require(current in {"train", "val", "test", "hold"}, "Unknown destination")
        require((before == "test") == (current == "test"), "Test membership changed")
        if current in {"train", "val"}:
            changes += int(before != current)
            if cfg["label"] >= 0:
                label = row[cfg["label"]].strip(WS)
                require(bool(label), "Missing class")
                usable.add(label)
                if current == "train":
                    train.add(label)
        reason = ("fixed-test" if current == "test" else "review-test-link" if current == "hold"
                  else "kept" if before == current else "regrouped")
        require(reason == out["reason"], "Incorrect change reason")
        counts[current] += 1
        membership[out["group"]].append(i)
        fields = []
        for k in cfg["group"]:
            value = row[k].strip(WS)
            if cfg["fold"]:
                value = normal(value)
            if value:
                fields.append((k, value))
                by_key[k, value].append(i)
        require(fields, f"Missing grouping key at record {i+1}")
        keys.append(fields)

    # Rebuild the connected components with an independent graph traversal.
    seen = set()
    parts = []
    for i in range(len(table)):
        if i in seen:
            continue
        found = {i}
        stack = [i]
        while stack:
            current = stack.pop()
            for key in keys[current]:
                for neighbor in by_key.pop(key, ()):
                    if neighbor not in found:
                        stack.append(neighbor)
                        found.add(neighbor)
        seen.update(found)
        parts.append(found)
    parts.sort(key=lambda part: min(plan["rows"][j]["id"].encode("utf-16be") for j in part))
    require(len(parts) == len(membership), "Incorrect group count")
    for n, part in enumerate(parts, 1):
        require(set(membership.get(f"G{n:02d}", [])) == part, "Incorrect group membership")
        splits = {plan["rows"][j]["split"] for j in part}
        require(splits in ({"train"}, {"val"}, {"test"}, {"test", "hold"}),
                "Shared sources across splits or unjustified hold")
    for lock in plan["policy"]["pinned"]:
        require(lock["group"] in membership and lock["split"] in {"train", "val"}, "Invalid pin")
        require(all(plan["rows"][j]["split"] == lock["split"] for j in membership[lock["group"]]),
                "Pinned group moved")
    require(counts["train"] and counts["val"], "Empty training or validation partition")
    require(train == usable, "Training is missing one or more available classes")
    require(changes == plan["changed"] and all(counts[k] == plan["counts"][k]
            for k in ("train", "val", "test", "hold")), "Counts differ")
    return {"groups": len(parts), "rows": len(table), **dict(counts), "moved": changes}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("plan", type=Path)
    args = parser.parse_args()
    require(args.manifest.stat().st_size <= 12*1024**2 and args.plan.stat().st_size <= 64*1024**2,
            "File too large")
    text = args.manifest.read_text(encoding="utf-8-sig")
    plan = json.loads(args.plan.read_text(encoding="utf-8-sig"))
    print("Verified", verify(text, plan))


if __name__ == "__main__":
    main()
