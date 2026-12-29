"""Independent small layout check with all partitions and exact arithmetic.
Run python scripts/eval-lines-layout.py (Python 3.10+, Node).
"""
from fractions import Fraction
from itertools import product
from pathlib import Path
import subprocess,json


def exact(items,top,bottom,gap):
    order=sorted(range(len(items)),key=lambda j:items[j]['y'])
    start=[]
    used=0
    for i,j in enumerate(order):
        if i:used+=gap
        start.append(Fraction(2*used+items[j]['h'],2))
        used+=items[j]['h']
    desired=[items[j]['y']-start[i] for i,j in enumerate(order)]
    opt=None
    # A fitted block is a contiguous range of labels with all internal
    # spacings tight. Enumerate every possible choice of tight boundaries.
    for mask in range(1 << (len(items)-1)):
        cuts=[0]+[i for i in range(1,len(items)) if mask&(1<<(i-1))]+[len(items)]
        values=[]
        for lo,hi in zip(cuts,cuts[1:]):
            target=sum(desired[lo:hi])/(hi-lo)
            p=min(bottom-used,max(top,target))
            if values and p<values[-1]:break
            values.extend([p]*(hi-lo))
        if len(values)!=len(items):continue
        loss=sum((v-y)**2 for v,y in zip(values,desired))
        if opt is None or loss<opt[0]:opt=loss,[float(v+s) for v,s in zip(values,start)]
    return opt


def main():
    data=[]
    for n in range(1,6):
        for targets in product([0,3,8,15,19],repeat=n):
            items=[{'h':2+(i+y)%2,'y':y,'edge':True} for i,y in enumerate(targets)]
            data.append([items,0,19,1])
    cwd=Path(__file__).resolve().parent.parent
    code="""
const L=require('./docs/lines/layout'),fs=require('node:fs');
const cases=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(cases.map(xs=>{
 const rows=L.place(...xs),q=L.inspect(rows);
 return [q.loss,rows.map(r=>r.center),q.cross,q.overlap];
})));
"""
    result=json.loads(subprocess.check_output(['node','-e',code],input=json.dumps(data),cwd=cwd,text=True))
    assert len(result)==len(data)
    partitions=0
    for case,(loss,centers,cross,overlap) in zip(data,result):
        cost,expected=exact(*case)
        assert len(centers)==len(expected) and not cross and not overlap
        assert abs(float(cost)-loss)<1e-7
        assert max(abs(a-b) for a,b in zip(expected,centers))<1e-7
        partitions+=1<<(len(centers)-1)
    print(len(data),'cases',partitions,'partitions matched')


if __name__=='__main__':
    main()
