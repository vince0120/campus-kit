"""Independent half-centimetre grid reference for Dorm Layout. NumPy and SciPy."""
from pathlib import Path
import copy
import json
import random
import subprocess
import numpy as np
from scipy import ndimage
from scipy.sparse import coo_matrix, csgraph

def browser(cases):
    js = Path(__file__).with_suffix('.cjs')
    result = subprocess.run(['node', str(js)],input=json.dumps(cases),text=True,
                            capture_output=True,check=True,encoding='utf8')
    return json.loads(result.stdout)

def reference(r):
    # Move every test to a south-facing door by reflections/transposition.
    # This gives just one boundary condition for the lattice oracle.
    w,d=r['w'],r['d']
    b,door=r['bag'],r['door']
    side=door['side']
    across=side in 'EW'
    bw,bd,x,y=b['w'],b['d'],b['x'],b['y']
    R=[(a['x'],a['y'],a['w'],a['d']) for a in r['items']]
    if across:
        w,d=d,w
        bw,bd,x,y=bd,bw,y,x
        R=[(j,i,l,k)for i,j,k,l in R]
    if side in 'NW':
        y=d-y
        R=[(i,d-j-l,k,l) for i,j,k,l in R]
    left=door['offset']
    size=door['size']
    if door['hinge']=='end':
        x=w-x
        left=w-size-left
        R=[(w-i-k,j,k,l) for i,j,k,l in R]
    if door['opens']=='in' and door['thick']:
        R.append((left,d-size,door['thick'],size))

    def solve(width,full=False):
        # The point (i,j) is the top-left of the padded footprint. A
        # source is flush with the wall and fits between both door posts.
        a=width+2*b['pad']
        e=bd+2*b['pad']
        W,H=2*(w-a)+1,2*(d-e)+1
        goal=(2*y-e,2*x-a)
        if a>size or not (0<=goal[1]<W and 0<=goal[0]<H):
            return None
        allowed=np.ones((H,W),dtype=bool)
        for i,j,k,l in R:
            allowed[max(0,(j-e)*2+1):(j+l)*2,max(0,(i-a)*2+1):(i+k)*2]=False
        if not allowed[goal]:
            return None
        label,_=ndimage.label(allowed)
        hit=label[goal]
        xs=np.arange(2*left,2*(left+size-a)+1)
        starts=xs[label[-1,xs]==hit]
        if not len(starts):
            return None
        if not full:
            return 1
        # No expanded rectangles, breakpoint grid or heading state.
        # Every orthogonal half-centimetre move costs one.
        ys1,xs1=np.where(allowed[:,:-1]&allowed[:,1:])
        ys2,xs2=np.where(allowed[:-1,:]&allowed[1:,:])
        horizontal=ys1*W+xs1
        vertical=ys2*W+xs2
        origin=np.r_[horizontal,vertical]
        dest=np.r_[horizontal+1,vertical+W]
        edges=coo_matrix((np.ones(len(origin)),(origin,dest)),shape=(H*W,H*W)).tocsr()
        distances=csgraph.dijkstra(edges,directed=False,unweighted=True,min_only=True,indices=(H-1)*W+starts)
        return (e+distances[goal[0]*W+goal[1]])/2

    distance=solve(bw,True)
    low,high=0,size
    while low<high:
        mid=(high+low+1)//2
        if solve(mid) is not None:
            low=mid
        else:
            high=mid-1
    return distance,low

def clear(r):
    # Independent check of room geometry for our random layouts.
    door=r['door']
    s=door['side']
    length=door['size']
    pos=door['offset']+length*(door['hinge']=='end')
    for i,a in enumerate(r['items']):
        for b in r['items'][:i]:
            if max(a['x'],b['x'])<min(a['x']+a['w'],b['x']+b['w']) and max(a['y'],b['y'])<min(a['y']+a['d'],b['y']+b['d']):
                return False
        if door['opens']=='out':
            continue
        distances={'N':a['y'],'S':r['d']-a['y']-a['d'],'W':a['x'],'E':r['w']-a['x']-a['w']}
        lo,extent=(a['x'],a['w']) if s in 'NS' else (a['y'],a['d'])
        if door['hinge']=='end':
            lo=pos-lo-extent
        else:
            lo-=pos
        if lo+extent<=0:
            continue
        y=distances[s]
        if max(lo,0)**2+y*y<length*length or (y<length and lo<door['thick'] and door['thick']>0):
            return False
    return True

def cases():
    rng=random.Random(1754)
    pick=rng.randint
    for k in range(640):
        w,d=pick(100,155),pick(100,170)
        side='NSEW'[k%4]
        length=pick(26,54)
        slot=pick(0,(w if side in 'NS' else d)-length)
        x,y=pick(10,w-10),pick(10,d-10)
        b=dict(w=pick(8,35),d=pick(9,39),x=x,y=y,pad=pick(0,3))
        door=dict(side=side,offset=slot,size=length,thick=pick(0,5),opens=['in','out'][k//4%2],hinge=['start','end'][k//8%2])
        room=dict(w=w,d=d,bag=b,door=door,items=[])
        for _ in range(pick(2,14)):
            width,depth=pick(6,48),pick(6,42)
            piece=dict(kind='trunk',x=pick(0,w-width),y=pick(0,d-depth),w=width,d=depth,
                       name='',lock=False,facing='N',reserve=0)
            room['items'].append(piece)
            if not clear(room):
                room['items'].pop()
        yield room

def verify_segments(r,out):
    route=out['path']
    if not route:
        return
    door=r['door']
    b=r['bag']
    assert route[-1]=={'x':b['x'],'y':b['y']}
    hx,hy=b['w']/2+b['pad'],b['d']/2+b['pad']
    along='x' if door['side'] in 'NS' else 'y'
    inward='y' if along=='x' else 'x'
    margin=hx if along=='x' else hy
    offset=door['offset']
    assert offset+margin<=route[0][along]<=offset+door['size']-margin
    assert route[0][inward]==dict(N=0,W=0,E=r['w'],S=r['d'])[door['side']]
    assert route[0][along]==route[1][along]
    total=0
    for j,(p,q) in enumerate(zip(route, route[1:])):
        assert (p['x']==q['x']) != (p['y']==q['y'])
        total+=abs(q['x']-p['x'])+abs(q['y']-p['y'])
        assert hx<=q['x']<=r['w']-hx and hy<=q['y']<=r['d']-hy
        x0=min(p['x'],q['x'])-hx
        x1=max(p['x'],q['x'])+hx
        y0=min(p['y'],q['y'])-hy
        y1=max(p['y'],q['y'])+hy
        rects=[(a['x'],a['x']+a['w'],a['y'],a['y']+a['d'])for a in r['items']]
        if door['opens']=='in' and door['thick']:
            t=door['thick']
            a=offset if door['hinge']=='start' else offset+door['size']-t
            l=door['size']
            rects.append(dict(N=(a,a+t,0,l),S=(a,a+t,r['d']-l,r['d']),E=(r['w']-l,r['w'],a,a+t),W=(0,l,a,a+t))[door['side']])
        for u,v,c,e in rects:
            assert x1<=u or x0>=v or y1<=c or y0>=e
    assert total==out['distance']
    assert len(route)-2==out['bends']

def main():
    out=browser([])
    r=out['demo']
    assert out['choices']==[dict(i=8,dx=-8,dy=0,n=8)]
    fixtures=list(cases())+[r]
    for shift in range(1,11):
        trial=copy.deepcopy(r)
        trial['items'][8]['x']-=shift
        fixtures.append(trial)
    rotated=copy.deepcopy(r)
    rotated['bag']['w'],rotated['bag']['d']=r['bag']['d'],r['bag']['w']
    fixtures.append(rotated)
    actual=browser(fixtures)['results']
    assert len(actual)==len(fixtures)
    passed=distance_count=segments=0
    for i,(case,answer) in enumerate(zip(fixtures,actual,strict=True)):
        assert 'issues' not in answer, (i,case,answer)
        distance,width=reference(case)
        assert width==answer['limit'] and distance==answer['distance'],(i,case,answer,distance,width)
        passed+=1
        if distance is not None:
            verify_segments(case,answer)
            distance_count+=1
            segments+=len(answer['path'])-1
    print(dict(checked=passed,reachable=distance_count,blocked=passed-distance_count,segments=segments))
    print('Demo, shifts 1–10 and rotated',[(a['limit'],a['distance'])for a in actual[-12:]])

if __name__=='__main__':
    main()
