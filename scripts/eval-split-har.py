"""Inspect only the training partition of UCI HAR for the paired comparison.

Usage: python scripts/eval-split-har.py /path/to/human+activity+recognition+using+smartphones.zip
Archive and license: see research/split-study.md. No network calls or training on
official test windows. No local data files created unless requested.
"""
import argparse
import csv
import hashlib
import io
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from scipy.spatial.distance import cdist


def read_archive(filename):
    digest = hashlib.sha256(filename.read_bytes()).hexdigest()
    if digest != "c00b803081a5c797cd5e4b83700a9810b38d53d9d84e01917e090e1fdbc81031":
        raise ValueError("The expected UCI HAR archive differs. Check the download.")
    with ZipFile(filename) as outer:
        with ZipFile(io.BytesIO(outer.read("UCI HAR Dataset.zip"))) as inner:
            def read(key, dtype=int):
                path = "UCI HAR Dataset/train/" + key + "_train.txt"
                return np.loadtxt(io.BytesIO(inner.read(path)), dtype=dtype)
            return read("X", np.float64), read("subject"), read("y")


def predict(X, Y, train, probe):
    train = np.sort(train)
    hits = []
    for block in range(0, len(probe), 32):
        d = cdist(X[probe[block:block+32]], X[train], "sqeuclidean")
        hits.append(Y[train[d.argmin(axis=1)]])
    return np.concatenate(hits)


def compare(X, people, Y):
    """For each person, probe half the windows per class. Compare two 1-NN banks
    of identical size and class counts on the same probes. In B, replace some
    other-person examples with the remaining windows of this person.
    """
    rng = np.random.default_rng(1229)
    total = separate = shared = better = equal = flip_up = flip_down = 0
    classes = np.zeros((6, 5), dtype=int)
    for person in np.unique(people):
        probes, a, b = [], [], []
        for c in np.unique(Y):
            own = rng.permutation(np.flatnonzero((people == person) & (Y == c)))
            others = rng.permutation(np.flatnonzero((people != person) & (Y == c)))
            k = len(own) // 2
            probes.extend(own[:k])
            a.extend(others)
            b.extend(own[k:])
            b.extend(others[len(own)-k:])
        probes = np.array(probes)
        assert not np.intersect1d(probes, a + b).size
        assert np.array_equal(np.bincount(Y[a]), np.bincount(Y[b]))
        assert np.all(people[a] != person) and np.any(people[b] == person)
        ca = predict(X, Y, a, probes) == Y[probes]
        cb = predict(X, Y, b, probes) == Y[probes]
        for c in np.unique(Y):
            take = Y[probes] == c
            classes[c-1] += [take.sum(), ca[take].sum(), cb[take].sum(),
                             (~ca[take] & cb[take]).sum(), (ca[take] & ~cb[take]).sum()]
        total += len(probes)
        separate += int(ca.sum())
        shared += int(cb.sum())
        better += int(cb.sum() > ca.sum())
        equal += int(cb.sum() == ca.sum())
        flip_up += int((~ca & cb).sum())
        flip_down += int((ca & ~cb).sum())
    print("rows per activity, columns = probes, separate, shared, gained, lost")
    print(classes)
    print("probes, separate correct, shared correct, gained, lost", total, separate, shared, flip_up, flip_down)
    print("pooled accuracy, percent", 100*separate/total, 100*shared/total)
    print("subjects with higher, equal, lower counts", better, equal, len(np.unique(people))-better-equal)


def write_manifest(dest, people, Y):
    rng = np.random.default_rng(1229)
    held = set(rng.permutation(len(people))[:round(.2 * len(people))])
    overlap = set(people[list(held)]) & set(people[list(set(range(len(people))) - held)])
    print("artificial row holdout",len(held),"shared subjects",len(overlap))
    with dest.open("w", newline="", encoding="utf8") as f:
        rows = csv.writer(f)
        rows.writerow(["id","subject","label","split"])
        for i, (p, y) in enumerate(zip(people, Y)):
            rows.writerow([f"row-{i+1}",f"person-{p}",f"activity-{y}","val" if i in held else "train"])


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("archive", type=Path)
    p.add_argument("--csv", type=Path, help="Optional local CSV of a row-level exercise")
    args = p.parse_args()
    X, people, Y = read_archive(args.archive)
    print(X.shape, "unique people",len(np.unique(people)), "counts", np.bincount(Y))
    assert X.shape == (7352,561) and Y.shape == (7352,) and np.isfinite(X).all()
    if args.csv:
        write_manifest(args.csv, people, Y)
    compare(X, people, Y)


if __name__ == "__main__":
    main()
