"""Build daily chart fixtures from the original twelve Beijing station files.

Use the UCI archive at https://doi.org/10.24432/C5RK5G, CC BY 4.0, Song Chen.
Read only station CSV members of the nested PRSA archive.
"""
from collections import defaultdict
from datetime import date
import csv
import io
import json
import hashlib
from pathlib import Path
import sys
import zipfile

SHA='b04da438b2f331ac0ffd45aebdfec0d20d2367feb5f6948c4b1f7ce1191e33c4'


def load(archive):
    data=Path(archive).read_bytes()
    assert hashlib.sha256(data).hexdigest()==SHA
    with zipfile.ZipFile(io.BytesIO(data)) as outer:
        source=outer.read('PRSA2017_Data_20130301-20170228.zip')
    days=defaultdict(dict)
    with zipfile.ZipFile(io.BytesIO(source)) as z:
        files=[name for name in z.namelist() if name.endswith('.csv')]
        assert len(files)==12
        for f in sorted(files):
            rows=csv.DictReader(io.StringIO(z.read(f).decode('utf-8-sig')))
            for r in rows:
                d=date(int(r['year']),int(r['month']),int(r['day'])).isoformat()
                column=days[d].setdefault(r['station'],[])
                assert int(r['hour'])==len(column)
                v=r['PM2.5']
                column.append(None if v=='NA' else float(v))
    assert len(days)==1461
    assert all(len(ds)==12 and all(len(x)==24 for x in ds.values()) for ds in days.values())
    return days


if __name__=='__main__':
    import subprocess
    db=load(sys.argv[1])
    script=Path(__file__).with_suffix('.cjs')
    subprocess.run(['node',str(script)],input=json.dumps(db),text=True,check=True)
    if '--browser' in sys.argv[2:]:
        chromium=script.with_name('check-lines-air.cjs')
        subprocess.run(['node',str(chromium)],input=json.dumps(db),text=True,check=True)
