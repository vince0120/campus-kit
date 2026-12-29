"""Read-order controls using independent PDF generation. No applicant files.

Install reportlab, pymupdf and pypdf. Install Playwright and Chromium for Node.
Run the script from the repo. On a system without the Playwright browser
set CHANNEL=chrome to use an installed Chrome.
"""
import json
from pathlib import Path
import random
import re
import subprocess
import tempfile
import unicodedata
from collections import Counter,defaultdict

import pymupdf
import pypdf
from reportlab.pdfgen.canvas import Canvas

HERE=Path(__file__).resolve().parent


def norm(s):
    return re.sub(r"[\s\u00ad\ufeff\u200b]","",unicodedata.normalize("NFKC",s)).lower()


def item(x,y,s,size=11):
    return (x,y,s,size)


def specimen(kind,i):
    rng=random.Random(927070+i*101+len(kind))
    width=595
    height=842
    L=36
    x=rng.randint(189,336)
    R=x+20
    base=rng.randint(115,166)
    stride=rng.randrange(18,26)
    pad=rng.choice([0,0,6,12])
    head=[item(L,45,"Applicant "+str(i+1),19),item(L,75,"One term project in typography and document handling for campus placements",13)]
    foot=[item(L,796,"Further work samples and a portfolio of annotated figures can be shared at the interview",11)]
    n=rng.randint(10,18)
    left,right=[],[]
    for k in range(n):
        y=base+k*stride
        left.append(item(L+(pad if k%4 else 0),y,"L%02d "%k+rng.choice(["Languages","Skills","Coursework","Workshops","Contact"]),rng.choice([10,11,12])))
        if kind=="stagger":
            y+=10
        right.append(item(R+(pad if k%3 else 0),y,"R%02d "%k+rng.choice(["Field experience","Project summary","Senior internship","Notes on methods"]),rng.choice([10,11,12])))
    dual=kind not in ("single","dates")
    if kind=="single":
        rows=[item(L+pad*(k%3),base+k*stride,"S%02d A short line of text for the school library"%k) for k in range(n)]
        body=rows[:]
    elif kind=="dates":
        body=[]
        for k in range(n):
            body.extend([item(L,base+k*stride,"Job %02d X Project Coordinator"%k),item(465,base+k*stride,"20%02d - 20%02d"%(k+1,k+2))])
    elif kind=="bar":
        m=n//2
        second=lambda a:[item(u,y+49,s,z) for u,y,s,z in a[m:]]
        bar=item(L,base+m*stride+10,"Project history from the previous term at the campus press office",14)
        body=left[:m]+right[:m]+[bar]+second(left)+second(right)
    elif kind=="unequal":
        body=left[:-5]+right
    else:
        body=left+right
    order=head+body+foot
    if i%3==0:
        drawing=sorted(order,key=lambda v:(v[1],v[0]))
    elif i%3==1:
        drawing=order[:]
    else:
        drawing=order[:]
        rng.shuffle(drawing)
    return (width,height),drawing,order,dict(x=round(100*x/width,1),top=11,bottom=91,dual=dual)


def generate(root):
    expected=[]
    kinds=["paired","stagger","bar","unequal","single","dates"]
    file=root/"controls.pdf"
    c=Canvas(str(file),invariant=1)
    for kind in kinds:
        for i in range(24):
            (w,h),draw,order,layout=specimen(kind,i)
            c.setPageSize((w,h))
            for x,y,s,size in draw:
                c.setFont("Helvetica",size)
                c.drawString(x,h-y,s)
            c.showPage()
            expected.append(dict(kind=kind,layout=layout,
                expected=norm("".join(t[2] for t in order)),draw=norm("".join(t[2] for t in draw))))
    c.save()
    return file,expected


def run(root):
    file,cases=generate(root)
    result=root/"results.json"
    payload=root/"geometry.json"
    payload.write_text(json.dumps([x["layout"] for x in cases]))
    subprocess.run(["node",str(HERE/"eval-flow.cjs"),str(file),str(payload),str(result)],check=True)
    read=json.loads(result.read_text(encoding="utf8"))
    counters=defaultdict(Counter)
    errors=[]
    pyp=pypdf.PdfReader(str(file))
    with pymupdf.open(file) as pdf:
        for i,(case,out,page,alt) in enumerate(zip(cases,read,pdf,pyp.pages,strict=True)):
            count=counters[case["kind"]]
            count["pages"]+=1
            goal=case["expected"]
            for key,s in (("auto",out["auto"]),("manual",out["manual"]),("file",out["file"]),
                          ("pypdf",alt.extract_text()),("mupdf",page.get_text()),("mupdf_xy",page.get_text(sort=True))):
                count[key]+=int(norm(s)==goal)
            count["drawing"]+=int(norm(out["file"])==case["draw"])
            count["dual"]+=int(out["layout"]["dual"])
            count["preserved"]+=int(Counter(norm(out["auto"]))==Counter(goal))
            if norm(out["auto"])!=goal:
                errors.append((i,case["kind"],out["layout"]))
            assert Counter(norm(out["manual"]))==Counter(goal)
    for key,value in counters.items():
        print(key,dict(value))
    print("Pages with a different automatic order",len(errors),errors[:4])
    print("Total",dict(sum(counters.values(),Counter())))


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as folder:
        run(Path(folder))
