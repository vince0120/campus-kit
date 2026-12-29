"""Compare the positions of PDF.js ink and MuPDF ink from independent rasterizations."""
from collections import Counter
from pathlib import Path
import json
import math
import sys

import numpy as np
import pymupdf as mupdf

mm = 72/25.4
keys = ['l','t','r','b']


def raster(p, density=6):
    canvas = p.get_pixmap(matrix=mupdf.Matrix(density/mm,density/mm),
                          colorspace=mupdf.csRGB, alpha=False, annots=False)
    a = np.frombuffer(canvas.samples_mv, dtype=np.uint8).reshape(canvas.height, canvas.width, 3)
    mask = np.minimum(np.minimum(a[:,:,0],a[:,:,1]),a[:,:,2]) <= 247
    if not np.any(mask):
        return None, 0
    y = np.flatnonzero(np.any(mask, axis=1))
    x = np.flatnonzero(np.any(mask, axis=0))
    # Pixel centres lie in the half-open rectangle plus half a pixel.
    return [x[0]/density,y[0]/density,(x[-1]+1)/density,(y[-1]+1)/density],int(mask.sum())


def error(ink, actual):
    if actual is None or ink is None:
        return 0 if actual is ink else math.inf
    return max(abs(ink[s]-v) for s,v in zip(keys,actual,strict=True))


def clean(text):
    return ''.join(text.split())


def colored_points(p, row, i):
    # Derive four fiducial positions from the fixture definition and rotate
    # their centres in top-left coordinates one quarter turn at a time.
    w,h = [(210,297),(279.4,215.9),(148,210),(392,198)][i//24]
    flip = i%2
    n = i+1
    l,r = (3,36) if flip else (31,5)
    b,t = 4+n%19,5+n%17
    colors = [(l+1.5,b+.9,(.1,.2,.3)),(w-r-1.5,h-t-1,(.21,.64,.74)),
              (l+11,h-t-2,(.05,.44,.31)),(w-r-3,b+4.5,(.94,.55,.22))]
    density = 6
    canvas = p.get_pixmap(matrix=mupdf.Matrix(density/mm,density/mm),
                          colorspace=mupdf.csRGB, alpha=False, annots=False)
    a = np.frombuffer(canvas.samples_mv, dtype=np.uint8).reshape(canvas.height, canvas.width, 3)
    assert not np.any((a[:,:,0]>245)&(a[:,:,1]<30)&(a[:,:,2]>245)), 'Mark outside CropBox appeared'
    turns = (i//2)%4
    if (h>w if turns%2 else w>h):
        turns=(turns-1)%4
    for x,y,color in colors:
        y=h-y
        W,H=w,h
        for _ in range(turns):
            x,y,W,H=H-y,x,H,W
        X=int((row['x']+x*row['s'])*density)
        Y=int((row['y']+y*row['s'])*density)
        assert 0<X<canvas.width and 0<Y<canvas.height
        assert np.max(np.abs(a[Y,X,:]-np.array(color)*255))<12, (n,X,Y,color)
    return len(colors)


def one(folder,k):
    d=json.loads((folder/(k+'.json')).read_text(encoding='utf8'))
    src=mupdf.open((folder if k=='marks' else folder.parent)/(k+'.pdf'))
    assert len(src)==len(d['pages'])
    item=Counter(cases=1,pages=len(src),empty=len(d['empty']),risk=len(d['risk']))
    inp=[]
    counts=[]
    for rec,p in zip(d['pages'],src,strict=True):
        box,count = raster(p)
        inp.append(error(rec['ink'],box))
        counts.append(count)
    item['input_diff']=sum(e>1 for e in inp)
    item['input_blank_diff']=sum(math.isinf(e)for e in inp)
    audits={}
    for mode in ['smart','frame']:
        obj=d[mode]
        out=mupdf.open(folder/(k+'-'+mode+'.pdf'))
        o=Counter(pages=len(out),browser_review=len(obj['review']))
        assert len(out)==len(obj['rows'])
        assert [r['n']for r in obj['rows']if r]==list(range(1,len(src)+1))
        diffs=[]
        pattern=0
        for idx,(row,p) in enumerate(zip(obj['rows'],out,strict=True)):
            assert abs(p.rect.width/mm-210)<.03 and abs(p.rect.height/mm-297)<.03
            assert not list(p.annots()) and not p.get_links() and not list(p.widgets())
            box,count = raster(p)
            if row is None:
                assert not count
                o['inserted']+=1
                continue
            n=row['n']
            assert (idx%2==0)==row['front']
            delta=error(row['box'],box)
            if k=='marks' and counts[n-1]:
                o['color_marks']+=colored_points(p,row,pattern)
                pattern+=1
            diffs.append(delta)
            o['bbox_gt1']+=int(delta>1)
            o['not_visible']+=int(not count and counts[n-1]>0)
            orig=clean(src[n-1].get_text());copy=clean(p.get_text())
            o['text_pages']+=int(bool(orig))
            o['text_diff']+=int(copy!=orig)
            o['char_diff']+=int(Counter(copy)!=Counter(orig))
            o['changed']+=int(row['changed'])
            o['shrank']+=int(row['down'])
            o['clip']+=int(row['clip'])
            o['initial']+=int(bool(row['initial']))
            if box is not None:
                l,t,r,b=box
                m=row['e']
                lack=max(m['left']-l,m['top']-t,r+m['right']-210,b+m['bottom']-297)
                o['margin_short_by_over_05mm']+=int(lack>.5)
                o['margin_short_by_over_01mm']+=int(lack>.1)
                if lack>.5 or delta>1 or Counter(copy)!=Counter(orig):
                    print('review', k, mode,n,round(delta,3),round(lack,3),len(orig),len(copy),flush=True)
        print(k,mode,'p95',round(float(np.quantile(diffs,.95)),3),'max',round(float(max(diffs)),3),'diff',o['bbox_gt1'],'text',o['text_diff'])
        assert not o['not_visible'] and not o['margin_short_by_over_05mm']
        assert not o['bbox_gt1'] and not o['text_diff'] and not o['browser_review']
        if k=='marks':
            assert pattern==96 and o['color_marks']==384
        audits[mode]=o
    return item,inp,audits


def main():
    folder=Path(sys.argv[1])
    manifest = json.loads((folder/'manifest.json').read_text(encoding='utf8'))
    wanted = set(sys.argv[2:])
    available = {t['key'] for t in manifest}
    if wanted=={'public'}:
        wanted = available-{'marks'}
        assert wanted
    assert wanted.issubset(available)
    names = [t['key'] for t in manifest if not wanted or t['key'] in wanted]
    counter=Counter()
    diffs=[]
    result={k:Counter()for k in ['smart','frame']}
    for name in names:
        item,inp,measured=one(folder,name)
        counter.update(item)
        diffs.extend(inp)
        for mode,v in measured.items():
            result[mode].update(v)
    print({k:int(v) for k,v in counter.items()}, 'p50/p95/max mm', np.quantile(diffs,[.5,.95,1]))
    for mode,r in result.items():
        print(mode,dict(r))


if __name__=='__main__':
    main()
