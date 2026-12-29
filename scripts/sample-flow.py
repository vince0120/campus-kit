"""Create pairs of fictional, visually identical one-page applications.

Run with reportlab and fonttools. Pass a pinned Noto Sans SC file as the
first argument, or omit it to download the verified font from Google Fonts.
The optional second argument is an output directory for inspecting the PDF files.
"""
from pathlib import Path
from io import BytesIO
from hashlib import sha256
import base64
import json
import sys
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as Face
from reportlab.lib.colors import HexColor

PIN="d50d12f162efc7bde4ce60f64b03949c56c9f317"
FONT=f"https://raw.githubusercontent.com/google/fonts/{PIN}/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf"
FINGERPRINT="a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da"
OUTPUT=Path(__file__).resolve().parents[1]/"docs/flow/demo.js"
W,H=580,730
INK="#203440"
GREEN="#076451"
TEAL="#126052"
GRAY="#415463"
WHITE="#ffffff"
LIME="#cef6be"


def lines(en):
    def t(zh,english):
        return english if en else zh
    header=[
        (38,58,31,WHITE,True,t("林芮","Rui Lin")),
        (39,89,16,LIME,False,t("数据分析实习生   /   明湖大学","Data analyst intern   /   Minghu College"))
    ]
    left=[
        (34,160,18,GREEN,True,t("联系","Contact")),
        (34,192,14,INK,False,"rui@example.test"),
        (34,218,14,INK,False,"lab.example.test"),
        (34,282,18,GREEN,True,t("技能","Skills")),
        (34,314,15,INK,False,"Python  /  SQL"),
        (34,340,15,INK,False,"Excel  /  Tableau"),
        (34,404,18,GREEN,True,t("课程","Coursework")),
        (34,436,15,INK,False,t("应用统计","Applied statistics")),
        (34,462,15,INK,False,t("数据可视化","Data visualization")),
        (34,526,18,GREEN,True,t("语言","Languages")),
        (34,558,15,INK,False,t("普通话","Mandarin")),
        (34,584,15,INK,False,t("英语","English")),
    ]
    right=[
        (226,160,18,TEAL,True,t("教育经历","Education")),
        (226,192,16,INK,True,t("明湖大学  ·  统计学本科","Minghu College  ·  BSc Statistics")),
        (226,218,14,GRAY,False,t("2024 年 9 月至 2028 年 6 月","Sep 2024  –  Jun 2028")),
        (226,282,18,TEAL,True,t("项目经历","Selected projects")),
        (226,314,16,INK,True,t("校车客流分析","Shuttle ridership")),
        (226,340,14,GRAY,False,t("整理 18 个站点的刷卡记录。","Cleaned boarding data at 18 stops.")),
        (226,366,14,GRAY,False,t("找出晚高峰排队最长的三个站点。","Identified the three busiest queues.")),
        (226,404,16,INK,True,t("图书馆座位调查","Library seat survey")),
        (226,436,14,GRAY,False,t("核对 320 份问卷中的重复提交。","Reviewed 320 responses for duplicates.")),
        (226,462,14,GRAY,False,t("按楼层绘制空座热力图。","Mapped free seats by floor.")),
        (226,526,18,TEAL,True,t("校园实践","Campus work")),
        (226,558,16,INK,True,t("数据社  ·  工作坊助教","Data Club  ·  Workshop tutor")),
        (226,584,14,GRAY,False,t("带新成员完成第一次数据清洗。","Helped peers clean their first dataset.")),
        (226,610,14,GRAY,False,t("编写 6 份课后练习和参考解答。","Wrote six exercises and solution notes.")),
    ]
    end=[
        (36,686,14,GRAY,False,t("课程项目可提供分析报告、数据字典和复现脚本。","Project reports, data dictionaries and scripts available on request."))
    ]
    return header,left,right,end

def register(data):
    if sha256(data).hexdigest()!=FINGERPRINT:
        raise ValueError("Unexpected font")
    used="".join(row[-1] for en in (False,True) for col in lines(en) for row in col)
    font=TTFont(BytesIO(data),recalcTimestamp=False)
    options=subset.Options()
    options.layout_features=[]
    reducer=subset.Subsetter(options=options)
    reducer.populate(text=used+"0123456789")
    reducer.subset(font)
    for name,weight in (("Book",400),("Heavy",670)):
        instance=instantiateVariableFont(font,{"wght":weight})
        instance["name"].setName("NotoSansSC-"+name,6,3,1,1033)
        instance["name"].setName("NotoSansSC-"+name,6,1,0,0)
        instance.recalcTimestamp=False
        file=BytesIO()
        instance.save(file)
        pdfmetrics.registerFont(Face(name,BytesIO(file.getvalue())))


def sample(en,mixed):
    buf=BytesIO()
    c=canvas.Canvas(buf,pagesize=(W,H),invariant=1,pageCompression=1)
    c.setTitle("Student application / CampusKit")
    c.setAuthor("CampusKit")
    def rect(x,y,w,h,col):
        c.setFillColor(HexColor(col))
        c.rect(x,H-h-y,w,h,fill=1,stroke=0)
    rect(0,0,W,118,"#104738")
    rect(0,118,194,528,"#edf5f1")
    rect(34,646,512,1,"#d9e7e2")
    for i,y in enumerate((131,253,375,497)):
        rect(206,y+17,5,13,"#459275" if i!=2 else "#eb9f60")
    for i,(y,l) in enumerate(((67,23),(51,39),(33,57),(45,45),(23,67))):
        rect(437+i*22,y,13,l,("#60ac88","#8ecfae","#c4f192","#89c8a8","#ffbd84")[i])
    header,left,right,end=lines(en)
    content=sorted(left+right,key=lambda row:row[1]) if mixed else left+right
    for x,y,size,color,bold,text in header+content+end:
        name="Heavy" if bold else "Book"
        width=pdfmetrics.stringWidth(text,name,size)
        assert x+width<=(187 if 118<y<646 and x<190 else 556),(text,width)
        c.setFont(name,size)
        c.setFillColor(HexColor(color))
        c.drawString(x,H-y,text)
    c.showPage()
    c.save()
    return buf.getvalue()


def main():
    source=Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else urllib.request.urlopen(FONT,timeout=120).read()
    register(source)
    out=Path(sys.argv[2]) if len(sys.argv)>2 else None
    if out:out.mkdir(exist_ok=True,parents=True)
    result={}
    for en in (False,True):
        lang="en" if en else "zh"
        for mixed in (True,False):
            key=lang+("A" if mixed else "B")
            pdf=sample(en,mixed)
            print(key,len(pdf),sha256(pdf).hexdigest()[:16])
            result[key]=base64.b64encode(pdf).decode("ascii")
            if out:(out/(key+".pdf")).write_bytes(pdf)
        if out:
            order=[row[-1] for col in lines(en) for row in col]
            (out/(lang+".json")).write_text(json.dumps(order,ensure_ascii=False),encoding="utf8")
    destination=out/"demo.js" if out else OUTPUT
    header="// Original fictional samples. See scripts/sample-flow.py for fonts and source.\n"
    destination.write_bytes((header+"const FlowExamples="+json.dumps(result,separators=(",",":"))+";\n").encode())


if __name__=="__main__":
    main()
