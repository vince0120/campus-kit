"""Reproduce the eight Glasgow instances with an independent CP-SAT model.

Data credit: David Manlove and PrefLib 00038, Project Bidding Data.
Kwanashie, Irving, Manlove & Sng, Profile-based optimal matchings in the
Student/Project Allocation problem, IWOCA 2014. See research/rank-study.md.
"""
import argparse
from collections import Counter
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import urllib.request

import ortools
from ortools.sat.python import cp_model as cp

COMMIT = '03f5a88df70668ea0ab30062562fd57bf721d360'
FINGERPRINT = '2674eddaceaf45815ca17290eec1d518f7b017cd9bcbe36286babd45eae17cd5'
PREFIX = ('https://raw.githubusercontent.com/PrefLib/PrefLib-Data/' +
          COMMIT + '/datasets/00038%20-%20project/')


def source(folder, download):
    files, combined = {}, hashlib.sha256()
    for n in range(1, 9):
        for ext in ('dat', 'soi'):
            name = f'00038-{n:08}.{ext}'
            path = folder/name
            if not path.exists() and download:
                folder.mkdir(exist_ok=True, parents=True)
                with urllib.request.urlopen(PREFIX+name, timeout=40) as stream:
                    buf = stream.read(16385)
                assert len(buf) <= 16384
                with path.open('xb') as stream:
                    stream.write(buf)
            packet = path.read_bytes()
            combined.update(packet)
            files[n, ext] = packet.decode('utf-8-sig')
    assert combined.hexdigest() == FINGERPRINT, 'Expected the pinned 16 source files'
    return files


def read(files, n, depth=None):
    # Preference identifiers start at 1 in these files. Supervisor
    # capacities reference project names starting at 0. Read the mapping.
    name, votes = {}, []
    for line in files[n, 'soi'].splitlines():
        m = re.fullmatch(r'# ALTERNATIVE NAME (\d+): Project (\d+)', line)
        if m:
            name[int(m[1])] = 'T'+m[2].zfill(3)
        elif line.startswith('# NUMBER VOTERS:'):
            size = int(line.split(':')[1])
        elif line.startswith('# NUMBER ALTERNATIVES:'):
            alternatives = int(line.split(':')[1])
        elif line.strip() and not line.startswith('#'):
            times, choices = line.split(':')
            prefs = [name[int(t)] for t in choices.split(',')]
            assert len(set(prefs)) == len(prefs)
            votes.extend([prefs[:depth] for _ in range(int(times))])
    assert len(votes) == size and len(name) == alternatives
    topics, pools = {}, {}
    for row in csv.DictReader(io.StringIO(files[n, 'dat'])):
        gid = 'G'+row['Supervisor'].split()[-1].zfill(3)
        assert gid not in pools
        pools[gid] = int(row['Capacity'])
        for project in row['Projects'].split():
            key = 'T'+project.zfill(3)
            assert key not in topics
            topics[key] = gid
    assert set(name.values()) == set(topics)
    if n <= 2:
        # PrefLib explicitly says 2007-08 and 2008-09 had no supervisor
        # caps. A one-to-one unit placeholder would incorrectly block the
        # experiment that raises just one project's capacity to two.
        assert len(set(topics.values())) == len(topics) == len(pools)
        assert set(pools.values()) == {1}
        topics = dict.fromkeys(topics, '')
        pools = {}
    return dict(people=[dict(id=f'S{i+1:03}', choices=row) for i, row in enumerate(votes)],
                topics=[dict(id=t, cap=1, pool=pool) for t, pool in sorted(topics.items())],
                pools=[dict(id=gid, cap=cap) for gid, cap in sorted(pools.items())],
                seed=2026)


def optimize(d, actual, full=False):
    # Boolean variables, not flow paths. The empty option is explicit.
    model = cp.CpModel()
    options = {}
    used = {t['id']: [] for t in d['topics']}
    owner = {t['id']: t['pool'] for t in d['topics']}
    shared = {g['id']: [] for g in d['pools']}
    cost, waits = [], []
    highest = model.new_int_var(0, max(len(r['choices']) for r in d['people']), 'highest')
    for p in d['people']:
        voter = p['id']
        wait = model.new_bool_var(voter+'_wait')
        options[voter] = {'': wait}
        waits.append(wait)
        for rank, t in enumerate(p['choices'], 1):
            x = model.new_bool_var(voter+'_'+t)
            used[t].append(x)
            if owner[t]:
                shared[owner[t]].append(x)
            options[voter][t] = x
            cost.append(x*rank)
            model.add(highest >= x*rank)
        model.add_exactly_one(list(options[voter].values()))
    original = model.clone()
    for t in d['topics']:
        model.add(sum(used[t['id']]) <= t['cap'])
    for g in d['pools']:
        model.add(sum(shared[g['id']]) <= g['cap'])
    s = cp.CpSolver()
    s.parameters.num_workers = 1
    s.parameters.linearization_level = 2
    s.parameters.max_time_in_seconds = 25.0

    def minimum(m, obj):
        m.minimize(obj)
        assert s.solve(m) == cp.OPTIMAL
        return int(s.value(obj))

    missing = minimum(model, sum(waits))
    model.add(sum(waits) == missing)
    checks = 0
    record = [len(waits), len(d['topics']), sum(len(r['choices']) for r in d['people']), missing]
    for strategy in ('sum', 'worst'):
        sub = model.clone()
        opt = actual[strategy]
        metrics = opt['metrics']
        if strategy == 'worst':
            ceiling = minimum(sub, highest)
            assert metrics['worst'] == ceiling
            sub.add(highest <= ceiling)
        total = minimum(sub, sum(cost))
        assert metrics['total'] == total
        assert metrics['waiting'] == missing and metrics['count'] == len(waits)-missing
        sub.add(sum(cost) == total)
        sub.clear_objective()
        record += [total, metrics['worst'], metrics['first']]
        # Verify the selected vector directly before asking about alternatives.
        chosen = Counter(r['topic'] for r in opt['rows'] if r['topic'])
        groups = Counter(owner[r['topic']] for r in opt['rows'] if r['topic'])
        assert all(chosen[t['id']] <= t['cap'] for t in d['topics'])
        assert all(groups[g['id']] <= g['cap'] for g in d['pools'])
        assert len(opt['rows']) == len(d['people'])
        assert sum(r['rank'] for r in opt['rows']) == total
        assert sum(not r['topic'] for r in opt['rows']) == missing
        for p, got in zip(d['people'], opt['rows'], strict=True):
            assert p['id'] == got['id']
            assert got['rank'] == (p['choices'].index(got['topic'])+1 if got['topic'] else 0)
            if not full:
                continue
            supported = set(got['options'])
            if got['canWait']:
                supported.add('')
            for t, x in options[p['id']].items():
                sub.clear_assumptions()
                sub.add_assumption(x)
                status = s.solve(sub)
                assert status in (cp.OPTIMAL, cp.INFEASIBLE)
                assert (status == cp.OPTIMAL) == (t in supported), (p['id'], t, strategy)
                checks += 1
    seat_checks = 0
    fixes = {row[0] for row in actual['fixes'] if len(row) == 1}
    if full and missing:
        # One and only one quota may rise by a single seat. Force each of
        # those choices in isolation and check for one fewer waiting.
        alternatives = {}
        for kind, things, load in [('topic', d['topics'], used), ('pool', d['pools'], shared)]:
            for t in things:
                tag = kind+'/'+t['id']
                x = original.new_bool_var(tag)
                alternatives[tag] = x
                original.add(sum(load[t['id']]) <= t['cap']+x)
        original.add_exactly_one(list(alternatives.values()))
        original.add(sum(waits) == missing-1)
        for tag, x in alternatives.items():
            original.clear_assumptions()
            original.add_assumption(x)
            status = s.solve(original)
            assert status in (cp.OPTIMAL, cp.INFEASIBLE)
            assert (status == cp.OPTIMAL) == (tag in fixes), tag
            seat_checks += 1
    return record+[actual['examples'], checks, seat_checks, len(fixes)]

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    parser.add_argument('--fetch', action='store_true', help='Get the 16 pinned PrefLib files')
    parser.add_argument('--full', action='store_true', help='Verify each possible choice and wait status separately')
    args = parser.parse_args()
    data = source(args.folder, args.fetch)
    samples = [(n, k, read(data, n, k)) for k in (None, 2, 1) for n in range(1, 9)]
    actual = json.loads(subprocess.run(['node', str(Path(__file__).with_suffix('.cjs'))],
                                        input=json.dumps([d for _, _, d in samples]).encode('utf8'),
                                        stdout=subprocess.PIPE, check=True).stdout)
    print('OR-Tools', ortools.__version__)
    print('case depth voters topics preferences wait sum/last/first (average, then worst) witnesses checks limits useful')
    for (n, depth, d), got in zip(samples, actual, strict=True):
        row = optimize(d, got, args.full)
        print(n, depth or 'all', *row, flush=True)


if __name__ == '__main__':
    main()
