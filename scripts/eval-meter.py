"""Evaluate synthetic dorm power bills using an independent Fraction reference.

Run from the checkout with Python 3 and Node.js. Nothing leaves this computer.
"""
import json
import random
import subprocess
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

NODE = """
const P=require('./docs/meter/account');
const r=require('readline').createInterface({input:process.stdin});
r.on('line',line=>{
 const item=JSON.parse(line);
 if(item.rate){console.log(JSON.stringify(P.convert(item.kwh,item.rate)));return;}
 const s=P.evaluate(item),meters=s.reports.map(m=>({
    shares:m.segments.map(seg=>seg.shares),reserve:m.reserve
 }));
 let closing=s;
 while(closing.transfers.length)closing=P.evaluate(P.record(closing,closing.transfers[0]));
 const end=P.when(s.book.start,s.book.days+7);
 const next=P.next(closing.book,end);
 console.log(JSON.stringify({
   ready:s.ready,meters,net:s.rows.map(x=>x.net),transfers:s.transfers,
   after:closing.rows.map(x=>x.net),open:next.meters.map(m=>m.open)
 }));
});
"""


def split(total, weights, first):
    if not total:
        return [0]*len(weights)
    exact = [Fraction(total)*x/sum(weights) for x in weights]
    rounded = [int(x) for x in exact]
    for _ in range(total-sum(rounded)):
        i = max(range(len(weights)), key=lambda j: (exact[j]-rounded[j], -((j-first)%len(weights))))
        rounded[i] += 1
    return rounded


def min_count(net):
    # Exhaustively merge the first nonzero debt with every opposite sign.
    @lru_cache(None)
    def minimum(state):
        if not state:
            return 0
        first, *rest = state
        results = []
        for i, value in enumerate(rest):
            if value*first < 0:
                rem=rest.copy()
                rem[i]+=first
                results.append(1+minimum(tuple(sorted(v for v in rem if v))))
        return min(results)
    return minimum(tuple(sorted(v for v in net if v)))


def sample(rng, i):
    n=2+i%7
    days=rng.randint(2,32)
    bits=[['0']*days for _ in range(n)]
    for d in range(days):
        for j in rng.sample(range(n),rng.randint(1,n)):
            bits[j][d]='1'
    meters=[]
    for k in range(1+(i//2)%2):
        opening=[rng.randint(0,1200) for _ in range(n)]
        deposits=[dict(day=rng.randrange(days),by=rng.randrange(n),amount=rng.randint(1,9900)) for _ in range(rng.randint(1,9))]
        end=sum(opening)
        points=[]
        cuts=sorted(rng.sample(range(1,days),rng.randint(0,min(days-1,4))))
        for d in range(days):
            end+=sum(p['amount'] for p in deposits if p['day']==d)
            end-=rng.randint(0,min(end,530))
            if d+1 in cuts:
                points.append(dict(day=d+1,amount=end))
        mode='refund' if (i+k)%5==0 else 'carry'
        owners=rng.sample(range(n),1 if mode=='refund' else rng.randint(1,n))
        meters.append(dict(name='Meter '+str(k),open=opening,close=end,use=mode,
                           owners=owners,topups=deposits,points=points))
    paid=[]
    for _ in range(i%4):
        src,dst=rng.sample(range(n),2)
        paid.append({'from':src,'to':dst,'amount':rng.randint(1,2500)})
    return dict(format='CampusKit/meter/1',start='2024-02-18',days=days,
                people=['R'+str(i) for i in range(n)],stayed=[''.join(r) for r in bits],
                rule=['daily','nights'][i%2],meters=meters,paid=paid)


def verify(s,r,check_min):
    n=len(s['people'])
    net=[0]*n
    assert r['ready']
    intervals=0
    for k,m in enumerate(s['meters']):
        report=r['meters'][k]
        opening=sum(m['open'])
        for i,c in enumerate(m['open']):
            net[i]+=c
        for t in m['topups']:
            net[t['by']]+=t['amount']
        start=0
        cuts=m['points']+[dict(day=s['days'],amount=m['close'])]
        assert len(report['shares'])==len(cuts)
        for j,p in enumerate(cuts):
            stop=p['day']
            paid=sum(t['amount'] for t in m['topups'] if start<=t['day']<stop)
            spent=opening+paid-p['amount']
            nights=[row[start:stop] for row in s['stayed']]
            if s['rule']=='daily':
                w=[Fraction(0) for _ in range(n)]
                for row in zip(*nights):
                    for i,on in enumerate(row):
                        if on=='1':
                            w[i]+=Fraction(1,row.count('1'))
            else:
                w=[row.count('1') for row in nights]
            spent_by=split(spent,w,k+j)
            assert spent_by==report['shares'][j]
            assert sum(spent_by)==spent
            for i,c in enumerate(spent_by):
                net[i]-=c
            intervals+=1
            start,opening=stop,p['amount']
        reserve=split(m['close'],[int(i in m['owners']) for i in range(n)],k)
        assert reserve==report['reserve']
        assert r['open'][k]==(reserve if m['use']=='carry' else [0]*n)
        for i,c in enumerate(reserve):
            net[i]-=c
    for row in s['paid']:
        net[row['from']]+=row['amount']
        net[row['to']]-=row['amount']
    assert net==r['net'] and sum(net)==0
    if check_min:
        assert min_count(net)==len(r['transfers'])
    for t in r['transfers']:
        assert 0<t['amount']<=min(-net[t['from']],net[t['to']])
        net[t['from']]+=t['amount']
        net[t['to']]-=t['amount']
    assert r['after']==net==[0]*n
    return intervals


def main():
    proc=subprocess.Popen(['node','-e',NODE],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE,
                          text=True,encoding='utf-8')
    def run(s):
        proc.stdin.write(json.dumps(s)+'\n')
        proc.stdin.flush()
        return json.loads(proc.stdout.readline())
    try:
        rng=random.Random(29122026)
        cases,comparisons=2240,420
        intervals=0
        for i in range(cases):
            book=sample(rng,i)
            intervals+=verify(book,run(book),i<comparisons)
        print(cases,'bills',intervals,'intervals',comparisons,'minimum-transfer checks')
        for i in range(1000):
            kwh=str(Decimal(rng.randint(0,10000000))/10000)
            rate=str(Decimal(rng.randint(1,4000000))/1000000)
            expected=int((Decimal(kwh)*Decimal(rate)*100).quantize(Decimal(1),rounding=ROUND_HALF_UP))
            assert run(dict(kwh=kwh,rate=rate))==expected
        print('1000 decimal conversions matched')
    finally:
        proc.stdin.close()
        if proc.wait(timeout=20):
            raise RuntimeError('Node comparison failed')


if __name__=='__main__':
    main()
