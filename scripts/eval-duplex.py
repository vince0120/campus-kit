"""Cross-check every ordered placement on stacks of 1 to 7 physical sheets.

Each slot is unused, a reserved blank, a movable scan or a fixed scan.
Generate the correct placements first, then group by what the user knows.
The reference has no counting formulas or dynamic programming.
"""
import json
import subprocess
from itertools import product
from pathlib import Path


def reference(n):
    groups = {}
    for row in product('_.xp', repeat=n):
        blank = tuple(k for k, c in enumerate(row, 1) if c == '.')
        scans = tuple(k for k, c in enumerate(row, 1) if c in 'xp')
        locked = tuple((i, k) for i, k in enumerate(scans, 1) if row[k-1] == 'p')
        key = len(scans), blank, locked
        groups.setdefault(key, []).append(scans)
    for (m, blank, pins), matches in groups.items():
        holes = [any(k not in seq and k not in blank for seq in matches) for k in range(1, n+1)]
        positions = [sorted(set(seq[i] for seq in matches)) for i in range(m)]
        yield dict(n=n, m=m, reserved=blank, pins=pins, ways=len(matches), holes=holes, positions=positions)


CHECK = """
const {solve}=require('./pair.js'),a=require('node:assert/strict');
const cases=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
let total=0,slots=0;
for(const x of cases){
 const ids=Array.from({length:x.m},(_,i)=>'A'+(i+1));
 const marks=Object.fromEntries(x.reserved.map(k=>[k,'blank']));
 const pins=Object.fromEntries(x.pins.map(([i,k])=>[ids[i-1],k]));
 const got=solve(x.n,ids,pins,marks);
 a.equal(got.ways,BigInt(x.ways));
 a.deepEqual(ids.map(k=>got.page[k]),x.positions);
 a.deepEqual(got.slots.map(s=>!s.mark&&s.empty),x.holes);
 for(const s of got.slots){
   const allowed=ids.filter((code,i)=>x.positions[i].includes(s.sheet));
   a.deepEqual(s.ids,allowed);
 }
 total+=x.ways;slots+=x.n;
}
console.log(cases.length,'distinct inputs,',total,'ordered placements,',slots,'positions checked');
"""


def main():
    cases = [case for n in range(1, 8) for case in reference(n)]
    base = Path(__file__).resolve().parents[1]/'docs'/'duplex'
    subprocess.run(['node', '-e', CHECK], cwd=base, check=True,
                   text=True, input=json.dumps(cases))


if __name__ == '__main__':
    main()
