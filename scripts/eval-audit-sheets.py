"""Generate real XLSX files in memory, then check the browser's schedule expansion.
Needs openpyxl, Playwright for Node and Chromium. Select CHANNEL=chrome if desired.
"""
import base64
from datetime import datetime, time, timedelta, timezone
import io
import json
from pathlib import Path
import random
import subprocess

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
RNG = random.Random(45688)
MONDAY = datetime(2027, 3, 1, tzinfo=timezone(timedelta(hours=8)))
BELLS = [(8, 0), (8, 55), (10, 0), (10, 55), (14, 0), (14, 55), (16, 0), (16, 55)]
DAYS = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"]


def sample(i):
    wb = openpyxl.Workbook()
    table = wb.active
    table.title = "Timetable"
    wb.create_sheet("Instructions")
    table["A1"] = "Synthetic data"
    table.merge_cells("A1:D1")
    if i % 2:
        names = ["课程名称", "上课星期", "开始时间", "结束时间", "上课周次", "教室"]
        RNG.shuffle(names)
        table.append(names)
        table.row_dimensions[4].hidden = True
    else:
        names = DAYS.copy()
        RNG.shuffle(names)
        table.append(["节次", *names])
        for n in range(1, 9):
            table.append([f"第{n}节"])
    expected = []
    for d in range(7):
        for f in range(0, 8, 2):
            title = f"Course {i}-{d}-{f}"
            room = f"F{d+1}-{f+101}"
            a, b = BELLS[f], BELLS[f+1]
            start = MONDAY + timedelta(days=d, hours=a[0], minutes=a[1])
            end = MONDAY + timedelta(days=d, hours=b[0], minutes=b[1]+45)
            odd = RNG.choice([True, False])
            last = RNG.choice([15, 16, 18])
            marker = "单" if odd else "双"
            weeks = f"1-13（{marker}周）,{last}"
            if i % 2:
                entry = dict(课程名称=title, 上课星期=DAYS[d], 开始时间=time(*a),
                             结束时间=end.time(), 上课周次=weeks, 教室=room)
                table.append([entry[name] for name in names])
            else:
                col, row = names.index(DAYS[d])+2, f+3
                table.cell(row, col, f"{title}|{weeks}|{room}")
                table.merge_cells(start_row=row, start_column=col, end_row=row+1, end_column=col)
            for w in [*range(1 if odd else 2, 14, 2), last]:
                delta = timedelta(weeks=w-1)
                expected.append((int((start+delta).timestamp())*1000,
                                 int((end+delta).timestamp())*1000, title, room))
    buf = io.BytesIO()
    wb.save(buf)
    return base64.b64encode(buf.getvalue()).decode(), sorted(expected)


RUN = r"""
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage({timezoneId:'America/Los_Angeles'});
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/audit/index.html')).href);
   const result=[];
   for(const bytes of JSON.parse(fs.readFileSync(0,'utf8'))){
     const rows=await p.evaluate(async b64=>{
       const blob=new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]);
       const workbook=await ExamSheet.workbook(blob),table=await workbook.read(0);
       const sheet=AuditSheet.records(table,AuditSheet.headers(table)[0].index);
       const cfg=AuditRules.term({start:'2027-03-01',weeks:18,bells:AuditSample.bells,moves:''});
       const all=AuditSheet.compile(sheet,new Map(),cfg);
       if(all.pending)throw Error(JSON.stringify(all.list.filter(x=>x.problem)[0]));
       return all.events.map(e=>[e.start,e.end,e.title,e.location]);
     },bytes);
     result.push(rows);
   }
   process.stdout.write(JSON.stringify(result));
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""


if __name__ == "__main__":
    books, expected = zip(*(sample(i) for i in range(64)))
    actual = json.loads(subprocess.check_output(["node", "-e", RUN], cwd=ROOT, input=json.dumps(books).encode()))
    for i, (want, got) in enumerate(zip(expected, actual, strict=True)):
        assert want == sorted(map(tuple, got)), i
    print(len(actual), "XLSX workbooks, 896 merged cells and 896 clock ranges,", sum(map(len, actual)), "matched")
