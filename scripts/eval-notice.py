"""Rebuild the local Notice Diff fixture pairs from fixed public course revisions.

Requires Python 3.10+ and Node. No student files, tokens or repository clones.
The download flag contacts raw.githubusercontent.com for the listed MD files.
"""
from pathlib import Path
from collections import Counter
from unicodedata import normalize
import hashlib
import sys
import subprocess
import json
import urllib.request
import time
from concurrent.futures import ThreadPoolExecutor

HERE=Path(__file__).resolve().parent
CASES=json.loads((HERE/'notice-cases.json').read_text(encoding='utf8'))
DIR=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
if not DIR:
    raise SystemExit('Pass an output directory. Add --download to fetch 30 pinned files on the first run.')


def fetch(item):
    case,side=item
    sha=case[side]
    url='https://raw.githubusercontent.com/'+case['repo']+'/'+sha+'/'+case['path']
    assert len(sha)==40 and all(c in '0123456789abcdef' for c in sha)
    target=DIR/(sha+'-'+Path(case['path']).name)
    if not target.exists() and '--download' in sys.argv:
        for attempt in range(3):
            try:
                req=urllib.request.Request(url,headers={'User-Agent':'CampusKit/notice-diff-fixtures'})
                with urllib.request.urlopen(req,timeout=35) as stream:
                    raw=stream.read(1000000)
                assert 1<len(raw)<1000000
                assert hashlib.sha256(raw).hexdigest()==case['hash'][side]
                with target.open('xb') as f:
                    f.write(raw)
                break
            except OSError as exc:
                if attempt==2:raise
                time.sleep(2+2*attempt)
    raw=target.read_bytes()
    digest=hashlib.sha256(raw).hexdigest()
    assert digest==case['hash'][side],sha
    return digest


if __name__=='__main__':
    DIR.mkdir(parents=True,exist_ok=True)
    pairs=[(case,side) for case in CASES for side in ['base','head']]
    with ThreadPoolExecutor(max_workers=3) as pool:
        values=list(pool.map(fetch,pairs))
    assert len(set(values))==30
    inputs=[]
    for case in CASES:
        files=[DIR/(case[k]+'-'+Path(case['path']).name) for k in ['base','head']]
        inputs.append([p.read_text(encoding='utf-8-sig') for p in files])
    result=json.loads(subprocess.check_output(['node',str(HERE/'eval-notice.cjs')],
                                            input=json.dumps(inputs),text=True))
    assert len(result)==len(CASES)==15
    total=Counter()
    for pair,row,case in zip(inputs,result,CASES):
        old,now=({i:normalize('NFC',s.strip()) for i,s in enumerate(value.splitlines(),1) if s.strip()}
                 for value in pair)
        assert sorted(row['old'])==list(old)
        assert sorted(row['now'])==list(now)
        a,b=Counter(old.values()),Counter(now.values())
        removed=row['deleted']+[i for i,j in row['changed']]
        added=row['inserted']+[j for i,j in row['changed']]
        assert Counter(old[i] for i in removed)==a-b
        assert Counter(now[j] for j in added)==b-a
        assert sorted(row['changed'])==sorted(case['links'])
        total.update(earlier=len(old),later=len(now),old_only=len(removed),new_only=len(added),
                     edited=len(row['changed']),removed=len(row['deleted']),added=len(row['inserted']),
                     moved=len(row['order']),with_time_cue=row['dates'])
        print(case['repo'],case['head'][:7],len(removed),len(added),len(row['changed']))
    print(dict(total))
