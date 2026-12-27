"""Cross-check CampusKit's teaching dates against independent calendar software.

Needs Python 3.11+, icalendar and recurring-ical-events, plus Node.js 22+.
Uses only deterministic synthetic calendars in memory. No calendar is uploaded.
"""
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from random import Random
from zoneinfo import ZoneInfo
import json
import subprocess

from icalendar import Calendar, Event
import recurring_ical_events

ROOT = Path(__file__).resolve().parents[1]
TZ = ZoneInfo("Asia/Shanghai")
FIRST = datetime(2027, 3, 1, tzinfo=TZ)
STOP = FIRST + timedelta(weeks=18)
RNG = Random(348797)
DAYS = "MO TU WE TH FR SA SU".split()


def node(program, payload):
    result = subprocess.run(["node", "-e", """
const fs=require('node:fs'),x=JSON.parse(fs.readFileSync(0,'utf8'));
const A=require('./docs/audit/compare.js'),R=require('./docs/audit/rules.js');
const C=require('./docs/shared/calendar.js'),S=require('./docs/audit/sheet.js');
const X=require('./docs/changes/workbook.js');
const settings={start:'2027-03-01',weeks:18,bells:'',moves:''};
const out=body=>process.stdout.write(JSON.stringify(body));
""" + program], cwd=ROOT, input=json.dumps(payload).encode(), capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr.decode("utf-8", errors="replace")[:1300])
    return json.loads(result.stdout)


def local(t):
    if not t.tzinfo:
        t = t.replace(tzinfo=TZ)
    return int(t.timestamp() * 1000)


def records(data):
    return Counter((local(e.start), local(e.end), str(e.get("SUMMARY")), str(e.get("LOCATION")))
                   for e in data if local(FIRST) <= local(e.start) < local(STOP))


def imported(data):
    return Counter((e["start"], e["end"], e["title"], e["location"]) for e in data)


def recurring():
    calendar = Calendar()
    calendar.add("version", "2.0")
    calendar.add("prodid", "-//CK//Scheduling check//EN")
    for i in range(360):
        t = FIRST + timedelta(days=RNG.randrange(6), hours=RNG.randrange(6, 20), minutes=RNG.choice([0, 15, 30]))
        if i % 3 == 0:
            t = t.astimezone(timezone.utc)
        if i % 3 == 1:
            t = t.replace(tzinfo=None)
        days = sorted({t.weekday(), *RNG.sample(range(7), RNG.randint(0, 2))})
        rule = dict(freq="weekly", interval=RNG.choice([1, 2, 3]), byday=[DAYS[w] for w in days],
                    wkst=RNG.choice(["MO", "SU"]), count=RNG.randint(3, 12))
        item = Event()
        item.add("uid", f"example-{i}@calendar.invalid")
        item.add("dtstamp", FIRST.astimezone(timezone.utc))
        item.add("dtstart", t)
        item.add("dtend", t + timedelta(minutes=RNG.choice([40, 90, 100])))
        item.add("summary", f"Sample #{i}, 代数；实验 " + "课" * (i % 24))
        item.add("location", f"A, {i % 31}; Test")
        item.add("rrule", rule)
        if i % 4 == 0:
            item.add("exdate", t)
        if i % 5 == 0:
            item.add("rdate", t + timedelta(days=9, minutes=20))
        if i % 9 == 0:
            item.add("transp", "TRANSPARENT")
        calendar.add_component(item)
    buf = calendar.to_ical()
    # Expand a wider window because some UTC recurrences start on Sunday.
    expected = records(recurring_ical_events.of(Calendar.from_ical(buf)).between(
        FIRST - timedelta(days=2), STOP + timedelta(days=2)))
    hit = node("""
const raw=A.calendar(x,R.term(settings));out({raw,text:C.calendar(raw.events)});
""", buf.decode())
    result = imported(hit["raw"]["events"])
    assert not hit["raw"]["skipped"] and not hit["raw"]["excluded"]
    assert expected == result, (sum(expected.values()), sum(result.values()),
                                (expected-result).most_common(3), (result-expected).most_common(3))
    again = records(Calendar.from_ical(hit["text"]).walk("VEVENT"))
    assert expected == again
    print("360 recurring series, read and written", sum(again.values()))


def timetables():
    tables, expected = [], []
    for i in range(120):
        source = ["课程名称\t上课星期\t上课周次\t上课时间\t地点"]
        instances = Counter()
        for j in range(12):
            weekday = (i + j) % 7
            t = FIRST + timedelta(days=weekday, hours=8 if j < 7 else 14)
            # Disjoint intervals, each with its own parity. The final week
            # is a separate occurrence, unrestricted by either interval.
            start = RNG.randint(1, 3)
            parity = RNG.randint(0, 1)
            token = ["双", "单"][parity]
            other = ["单", "双"][parity]
            last = RNG.randint(15, 18)
            week = f"{start}-6（{token}周）,8-13{other}周,{last}"
            course, room = f"课 {i}-{j}", f"LAB {i+20}"
            source.append(f"{course}\t{weekday+1}\t{week}\t{t.hour}:00-{t.hour+1}:30\t{room}")
            for w in range(1, 19):
                if start <= w <= 6 and w % 2 == parity or 8 <= w <= 13 and w % 2 != parity or w == last:
                    d = t + timedelta(weeks=w-1)
                    instances[(local(d), local(d + timedelta(minutes=90)), course, room)] += 1
        tables.append("\n".join(source))
        expected.append(instances)
    output = node("""
out(x.map(text=>{
 const src=S.records(X.delimited(text),0);
 const d=A.analyze(src,null,settings);
 return A.exportICS(d);
}));
""", tables)
    for want, text in zip(expected, output, strict=True):
        got = records(Calendar.from_ical(text).walk("VEVENT"))
        assert want == got
    print(len(output), "tables with mixed parity, exported", sum(sum(e.values()) for e in expected))


if __name__ == "__main__":
    timetables()
    recurring()
