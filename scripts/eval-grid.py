"""Compare real Timetable Lens downloads with icalendar and Python zoneinfo.

Python 3.10+, icalendar and tzdata (or a system time-zone database), Node.js.
The source timetables are synthetic. No private files or network required.
"""
import json
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
import subprocess
from zoneinfo import ZoneInfo

from icalendar import Calendar

ZONES = ("Asia/Shanghai", "Asia/Kathmandu", "America/New_York", "America/Los_Angeles",
         "Australia/Sydney", "Australia/Lord_Howe", "Europe/London", "Europe/Paris",
         "Pacific/Auckland", "Asia/Tokyo", "America/St_Johns", "Africa/Nairobi")
JS = """
const M=require('./docs/grid/model.js');
const batch=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const result=batch.map(({zone,start})=>{
 const settings={start,zone,weeks:26,mode:'term',even:false,confirmed:true,
   bells:'08:15-09:00\\n09:10-09:55\\n14:20-15:05',moves:''};
 const cards=Array.from({length:7},(_,i)=>({
   title:'实验, Laboratory '+i,room:'Building; '+i,id:'test-'+i,checked:true,day:i+1,
   first:i%2?3:1,last:i%2?3:2,fixed:i===5,when:'22:15-23:45',
   weeks:['1-26','1-26(odd)','1-26(even)','1-5,9,21-23','2,3,5,7','1-26','1-26'][i]
 }));
 return M.calendar(M.schedule(cards,settings),settings,{now:1800000000000,reminder:15});
});
process.stdout.write(JSON.stringify(result));
"""


def expected(zone, start):
    values = Counter()
    first = datetime.fromisoformat(start)
    for week in range(1, 27):
        active = (True, week % 2 == 1, week % 2 == 0,
                  week in (1, 2, 3, 4, 5, 9, 21, 22, 23), week in (2, 3, 5, 7), True, True)
        for day, include in enumerate(active):
            if not include:
                continue
            midnight = first + timedelta(days=(week-1)*7+day)
            clocks = (1335, 1425) if day == 5 else (860, 905) if day % 2 else (495, 595)
            a, b = [(midnight+timedelta(minutes=v)).replace(tzinfo=zone).astimezone(timezone.utc)
                    for v in clocks]
            values[(a, b, f"实验, Laboratory {day}", f"Building; {day}")] += 1
    return values


def inspect(text):
    events = Counter()
    seen = set()
    for line in text.split("\r\n"):
        assert len(line.encode("utf8")) <= 75
    for ev in Calendar.from_ical(text).walk('VEVENT'):
        uid = str(ev["UID"])
        assert uid not in seen
        seen.add(uid)
        alarms = ev.walk("VALARM")
        assert len(alarms) == 1 and alarms[0].decoded("TRIGGER") == timedelta(minutes=-15)
        events[(ev.decoded("DTSTART"), ev.decoded("DTEND"),
                str(ev["SUMMARY"]), str(ev["LOCATION"]))] += 1
    return events


def main():
    jobs = [dict(zone=z, start=s) for z in ZONES for s in ('2026-12-28', '2027-06-28')]
    raw = subprocess.run(["node", "-e", JS], input=json.dumps(jobs).encode(),
                         cwd=Path(__file__).resolve().parents[1], check=True, capture_output=True)
    total = 0
    for item, content in zip(jobs, json.loads(raw.stdout), strict=True):
        found = inspect(content)
        reference = expected(ZoneInfo(item["zone"]), item["start"])
        assert found == reference, (item, list((found-reference).items())[:2])
        total += found.total()
    print(len(ZONES), 'zones,', len(jobs), 'calendars,', total, 'events verified')


if __name__ == '__main__':
    main()
