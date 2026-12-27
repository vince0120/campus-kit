"""Independent XLSX round trip. Requires openpyxl, Node, Playwright and a local browser.
Run node scripts/offline.cjs and then python scripts/eval-changes.py from the repo root.
"""
import datetime as dt
import json
import random
import subprocess
import tempfile
from pathlib import Path

from openpyxl import Workbook
from openpyxl.utils.datetime import CALENDAR_MAC_1904

ROOT = Path(__file__).resolve().parents[1]
rng = random.Random(291228)
runner = r"""
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const page=await browser.newPage({timezoneId:'Pacific/Honolulu'});
   await page.context().setOffline(true);
   await page.goto(pathToFileURL(path.resolve('dist/CampusKit-changes.html')).href);
   await page.click('#old');
   // Keep the fixture for a second read after the import control resets.
   await page.evaluate(()=>{
     document.getElementById('file').addEventListener('change',event=>{window.qaFile=event.target.files[0];},true);
   });
   const tests=JSON.parse(fs.readFileSync(0,'utf8'));
   for(const fixture of tests){
     const actual=[];
     for(const file of fixture.files){
       await page.setInputFiles('#file',file);
       await page.waitForSelector('#use:enabled');
       await page.selectOption('#sheet','1');
       await page.waitForSelector('#use:enabled');
       actual.push(await page.evaluate(async()=>{
         const f=await ExamSheet.workbook(window.qaFile);
         const raw=await f.read(1),table=ExamSheet.layout(raw,ChangeSet.header(raw));
         window.qaTables=(window.qaTables||[]).concat(table);
         return table.rows.map(r=>[r.line,...r.values]);
       }));
     }
     assert.deepEqual(actual,fixture.rows);
     const changes=await page.evaluate(()=>{
       const [x,y]=window.qaTables;window.qaTables=[];
       const result=ChangeSet.diff(x,y,ChangeSet.suggest(x,y));
       return result.entries.filter(e=>e.kind!=='same').map(e=>[e.kind,e.x[0]?.line||0,e.y[0]?.line||0,e.changed.map(f=>f.x)]);
     });
     assert.deepEqual(changes,fixture.changed);
   }
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message.slice(0,720));process.exitCode=1;});
"""
def make_file(folder, trial, revised, data, order):
    book = Workbook()
    if bool(trial % 2) != revised:
        book.epoch = CALENDAR_MAC_1904
    book.active.title = "Notice"
    book.active.append(["Example", "Text"])
    book.active.append(["Version", 1])
    sheet = book.create_sheet("期末试验")
    sheet.append(["Title"])
    sheet.merge_cells("A1:E1")
    names = ["课程编码", "班级", "考试日期", "考试时间", "地点"]
    sheet.append([names[i] for i in order])
    sheet.column_dimensions["B"].hidden = True
    course_ids = sorted(set(k[0] for k in data))
    rng.shuffle(course_ids)
    rows, loc = [], {}
    for course in course_ids:
        keys = [k for k in data if k[0] == course]
        rng.shuffle(keys)
        start = len(rows) + 3
        for key in keys:
            line = len(rows) + 3
            loc[key] = line
            day, time, room = data[key]
            values = [*key, day, time, room]
            sheet.append([values[i] for i in order])
            sheet.cell(line, order.index(1) + 1).number_format = "000"
            sheet.cell(line, order.index(2) + 1).number_format = "yyyy-mm-dd"
            sheet.cell(line, order.index(3) + 1).number_format = "hh:mm:ss"
            if line % 11 == 0:
                sheet.row_dimensions[line].hidden = True
            text = [course, f"{key[1]:03}", day.isoformat(), time.isoformat(timespec="seconds" if time.second else "minutes"), room]
            rows.append([line] + [text[i] for i in order])
        if len(keys) > 1:
            col = order.index(0) + 1
            sheet.merge_cells(start_column=col, end_column=col, start_row=start, end_row=line)
    output = Path(folder) / f"synthetic-{trial}-{int(revised)}.xlsx"
    book.save(output)
    return str(output), rows, loc


def sample(folder, trial):
    a, b = {}, {}
    for i in range(72):
        for j in range(1, 6):
            key = (f"C{i:03}", j)
            date = dt.date(2027, 1, 1) + dt.timedelta(days=rng.randrange(80))
            time = dt.time(rng.randrange(8, 19), rng.randrange(60), rng.choice([0, 0, 7, 50]))
            room = f"A{rng.randrange(100, 350)}"
            a[key] = (date, time, room)
            if rng.randrange(15):
                if not rng.randrange(5):
                    date += dt.timedelta(days=1)
                if not rng.randrange(6):
                    time = dt.time(7, 45)
                if not rng.randrange(4):
                    room = "北区 B303"
                b[key] = (date, time, room)
    b[("新课", 3)] = (dt.date(2028, 2, 29), dt.time(14), "西楼 202")
    f1, old, x = make_file(folder, trial, False, a, list(range(5)))
    f2, new, y = make_file(folder, trial, True, b, rng.sample(range(5), 5))
    changed, gone = [], []
    for k, line in x.items():
        if k not in b:
            gone.append(["removed", line, 0, []])
        elif a[k] != b[k]:
            cols = [j + 2 for j in range(3) if a[k][j] != b[k][j]]
            changed.append(["changed", line, y[k], cols])
    added = [["added", 0, y[k], []] for k in y if k not in x]
    return dict(files=[f1, f2], rows=[old, new], changed=changed + added + gone)


with tempfile.TemporaryDirectory() as folder:
    fixtures = [sample(folder, n) for n in range(12)]
    subprocess.run(["node", "-e", runner], cwd=ROOT, input=json.dumps(fixtures).encode(), check=True)
    count = sum(len(rows) for item in fixtures for rows in item["rows"])
    differences = sum(len(item["changed"]) for item in fixtures)
    print(f"{2*len(fixtures)} XLSX files, {count} rows, {count * 5} field values, {differences} updates matched")
