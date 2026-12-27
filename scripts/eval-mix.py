"""Independent oracle for Group Rotation. Run python scripts/eval-mix.py (stdlib + Node)."""
import collections
import itertools as it
import json
from pathlib import Path
import random
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
rng = random.Random(814622)


def js(src, data):
    script = "const M=require('./docs/mix/scheduler'),data=JSON.parse(require('fs').readFileSync(0,'utf8'));" + src
    raw = subprocess.check_output(["node", "-e", script], cwd=ROOT, input=json.dumps(data).encode())
    return json.loads(raw)


def all_rows(spec, t, constraints=True):
    """Unlabeled partitions by lowest remaining member and variable block length."""
    present = set(range(spec['n'])) - set(spec['absent'][t])
    forbidden = {tuple(sorted(k)) for k in spec['apart']} if constraints else set()
    g = min(spec['groups'], len(present)//2)
    q, r = divmod(len(present), g)
    lengths = [q+1]*r + [q]*(g-r)

    def take(members, sizes):
        if not sizes:
            yield []
            return
        first = min(members)
        for length in sorted(set(sizes)):
            other_sizes = sizes.copy()
            other_sizes.remove(length)
            for partners in it.combinations(sorted(members - {first}), length-1):
                team = [first, *partners]
                if any(pair in forbidden for pair in it.combinations(team, 2)):
                    continue
                for tail in take(members - set(team), other_sizes):
                    yield [team] + tail
    return list(take(present, lengths))


def rank(n, rows):
    count = collections.Counter()
    exposure = [0]*n
    expected = [0.0]*n
    for row in rows:
        avg = sum(len(g)*(len(g)-1) for g in row)/sum(map(len, row))
        for g in row:
            count.update(it.combinations(sorted(g), 2))
            for i in g:
                exposure[i] += len(g)-1
                expected[i] += avg
    extra = [0]*n
    for (i, j), k in count.items():
        extra[i] += k-1
        extra[j] += k-1
    return (sum(count.values())-len(count),
            sum(k*(k-1)//2 for k in count.values()),
            sum(v*v for v in extra),
            round(sum((x-y)**2 for x, y in zip(exposure, expected)), 8))


def valid(spec, rows):
    assert len(rows) == spec['rounds']
    for t, row in enumerate(rows):
        people = set(range(spec['n'])) - set(spec['absent'][t])
        assert sorted(it.chain.from_iterable(row)) == sorted(people)
        assert len(row) == min(spec['groups'], len(people)//2)
        assert max(map(len, row))-min(map(len, row)) <= 1
        assert not any({i, j} <= set(team) for i, j in spec['apart'] for team in row)


def moves(before, after):
    old = {i: k for k, group in enumerate(before) for i in group}
    return sum(old[i] != k for k, group in enumerate(after) for i in group if i in old)


def repairs(before, spec, t, player, result):
    new = json.loads(json.dumps(spec))
    a = new['absent'][t]
    if player in a:
        a.remove(player)
    else:
        a.append(player)
        a.sort()
    rows = all_rows(new, t)
    if not rows:
        assert result.get('error') in ('attendance', 'impossible', 'isolated'), result
        return 'infeasible'
    minimum = min(moves(before[t], order) for row in all_rows(new, t, False) for order in it.permutations(row))
    ranks = []
    for row in rows:
        if any(moves(before[t], order) == minimum for order in it.permutations(row)):
            ranks.append(rank(new['n'], before[:t]+[row]+before[t+1:]))
    assert result['spec'] == new
    table = result['table']
    valid(new, table)
    assert table[:t] + table[t+1:] == before[:t] + before[t+1:]
    assert result['minimal'] == bool(ranks)
    assert len(result['changes']) == moves(before[t], table[t])
    if ranks:
        assert moves(before[t], table[t]) == minimum
        assert rank(new['n'], table) == min(ranks)
        return 'minimum'
    return 'redraw'


tasks, truth = [], []
plans = 0
while len(tasks) < 270:
    n = rng.randint(4, 8)
    rounds = rng.randint(1, 4)
    groups = rng.randint(2, n//2)
    pairs = list(it.combinations(range(n), 2))
    spec = dict(n=n, rounds=rounds, groups=groups, seed=rng.randrange(2**32),
                absent=[sorted(rng.sample(range(n), rng.randint(0, min(4, n-2)))) for _ in range(rounds)],
                apart=rng.sample([list(p) for p in pairs], rng.randint(0, n-1)))
    options = [all_rows(spec, t) for t in range(rounds)]
    fixed = rng.randrange(rounds)
    if any(not r for r in options[:fixed]):
        continue
    locked = [rng.choice(r) for r in options[:fixed]]
    suffix = options[fixed:]
    total = 1
    for r in suffix:
        total *= len(r)
    if total > 12000:
        continue
    plans += total
    truth.append(min((rank(n, locked+list(z)) for z in it.product(*suffix)), default=None))
    tasks.append([spec, locked])

answers = js("""
console.log(JSON.stringify(data.map(([s,l])=>{
 try {
   const a=M.solve(s,l);
   const stats=M.analyze(s,a.table,l.length);
   const checks=Array.from({length:s.n},(_,i)=>{
     if(s.n-s.absent[l.length].length===2&&!s.absent[l.length].includes(i))return null;
     try{return M.attend(s,a.table,l.length,l.length,i,true);}
     catch(e){return {error:e.message};}
   });
   return {table:a.table,score:a.score,bound:stats.lower.minimum,checks};
 } catch(e){return {error:e.message};}
})));
""", tasks)

out = collections.Counter()
for (s, prefix), expected, answer in zip(tasks, truth, answers):
    if expected is None:
        assert answer.get('error') in ('isolated', 'impossible'), (s, prefix, answer)
        out['infeasibleSchedules'] += 1
        continue
    table = answer['table']
    valid(s, table)
    assert table[:len(prefix)] == prefix
    assert rank(s['n'], table) == expected, (s, prefix, answer['score'], expected)
    assert all(abs(x-y) < 1e-7 for x, y in zip(expected, answer['score']))
    assert answer['bound'] <= expected[0]
    out['exactOptima'] += 1
    out['boundTight'] += answer['bound'] == expected[0]
    for p, result in enumerate(answer['checks']):
        if result is not None:
            out[repairs(table, s, len(prefix), p, result)] += 1
print('reference combinations', plans, dict(out))

layouts = js("console.log(JSON.stringify(require('./docs/mix/designs')));", None)
rounds = pairs = 0
for key, table in layouts.items():
    n, g = map(int, key.split('-'))
    valid(dict(n=n, groups=g, rounds=len(table), absent=[[]]*len(table), apart=[]), table)
    assert rank(n, table)[0] == 0
    rounds += len(table)
    pairs += sum(len(team)*(len(team)-1)//2 for row in table for team in row)
print('designs', len(layouts), 'rounds', rounds, 'encounters', pairs)


def shuffle_plan(s):
    """Independent per-round shuffle, conditioning on valid separation."""
    rows = []
    for t in range(s['rounds']):
        present = sorted(set(range(s['n'])) - set(s['absent'][t]))
        while True:
            rng.shuffle(present)
            row = [present[k::s['groups']] for k in range(s['groups'])]
            if not any({i, j} <= set(team) for i, j in s['apart'] for team in row):
                break
        rows.append(row)
    return rows


# Compare with a simple shuffle on 48 held-out synthetic rosters. Match
# first-round groups exactly, not just attendance and forbidden pairs.
rng.seed(12973)
for n, groups, r in [(16, 4, 5), (23, 6, 5), (32, 8, 10), (41, 9, 8), (72, 12, 8), (120, 26, 8)]:
    batch = []
    for seed in range(8):
        s = dict(n=n, rounds=r, groups=groups, seed=seed,
                 absent=[sorted(rng.sample(range(n), rng.randrange(4))) for _ in range(r)],
                 apart=[[0, 1], [2, 3], [4, 5]])
        batch.append([s, shuffle_plan(s)])
    results = js("""
console.log(JSON.stringify(data.map(([s,baseline])=>{
 const a=M.solve(s,baseline.slice(0,1));
 return {t:a.table,lower:M.analyze(s,a.table,1).lower.minimum};
})));
""", batch)
    trial = []
    for (s, baseline), result in zip(batch, results):
        valid(s, baseline)
        valid(s, result['t'])
        assert baseline[0] == result['t'][0]
        trial.append([rank(n, baseline)[0], rank(n, result['t'])[0], result['lower']])
        assert trial[-1][2] <= trial[-1][1]
    print('students / groups / rounds', (n, groups, r), 'repeats (shuffle, search, lower), totals',
          list(map(sum, zip(*trial))), 'by run', trial)


def slips():
    """Optional check of group numbers in rendered A4 route slips."""
    import pymupdf
    from tempfile import TemporaryDirectory
    script = """
const R=require('./docs/mix/records');
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage();
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/mix/index.html')).href);
   const s=R.example(120,60,16);
   s.names=Array.from({length:120},(_,i)=>['大','W','🎓','D'][i%4].repeat(21)+String(i+1).padStart(3,'0'));
   await p.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(R.save(s))});
   await p.click('#apply');
   await p.evaluate(()=>window.print=()=>{});
   await p.click('#exports');await p.click('#tickets');
   await p.emulateMedia({media:'print'});
   const bad=await p.locator('.ticket').evaluateAll(nodes=>nodes.filter(x=>x.scrollHeight>x.clientHeight+1||x.scrollWidth>x.clientWidth+1).length);
   if(bad)throw Error('Ticket overflow');
   await p.pdf({path:process.argv[1],preferCSSPageSize:true,printBackground:true});
   console.log(JSON.stringify(s.table));
 }finally{await b.close();}
})();
"""
    with TemporaryDirectory() as folder:
        proof = Path(folder)/"sample.pdf"
        data = json.loads(subprocess.check_output(['node', '-e', script, str(proof)], cwd=ROOT))
        with pymupdf.open(proof) as pdf:
            assert len(pdf) == 12
            for page_no, page in enumerate(pdf):
                for k in range(10):
                    x, y = (k % 2)*95+10, k//2*55+10
                    area = pymupdf.Rect(*(a*72/25.4 for a in [x, y, x+95, y+55]))
                    words = page.get_text('words', clip=area)
                    alias = k + page_no*10
                    rounds = [int(v[4][1:]) for v in words if v[4].startswith('轮')]
                    groups = [int(v[4]) for v in words if v[4].isdigit() and len(v[4]) <= 2]
                    assert rounds == list(range(1, 17))
                    expected = [next(i+1 for i, g in enumerate(row) if alias in g) for row in data]
                    assert groups == expected
                    assert any(t[4].endswith('%03d' % (alias+1)) for t in words)
    print('All 120 alias suffixes and 1920 group assignments match across 12 pages.')


if '--slips' in sys.argv:
    slips()
