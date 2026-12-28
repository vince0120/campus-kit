"""End-to-end check using only our built-in micro-lesson and temporary data.

Requires anki==26.11, Node, Playwright and a Chromium browser as in tests.
There is no access to existing profiles, files or credentials.
"""
import json
from html import unescape
from importlib.metadata import version
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from anki.collection import Collection
from anki import import_export_pb2 as pkg

ROOT = Path(__file__).resolve().parents[1]
GENERATE = r"""
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),a=require('node:assert/strict');
const dir=process.argv[1];
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage();
   await p.context().setOffline(true);
   const open=(slug,language)=>p.goto(pathToFileURL(path.resolve('docs',slug,'index.html')).href+'?lang='+language);
   async function save(id,suffix){
     const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
     const location=path.join(dir,suffix);await d.saveAs(location);return location;
   }
   for(const [lang,k] of [['zh','A'],['en','B']]){
     await open('duo',lang);
     const expected=await p.evaluate(k=>{
       const d=ParallelExample(),r=Parallel.compute(d,Parallel.initialize(d)).analysis;
       return r.rows.filter(r=>r.A&&r.B).map(r=>[r[k].text,r[k==='A'?'B':'A'].text]);
     },k);
     a.equal(expected.length,10);fs.writeFileSync(path.join(dir,k+'.json'),JSON.stringify(expected));
     await p.click('#output');await p.selectOption('#first',k);
     const tsv=await save('#tsv',k+'.tsv');
     await open('stack',lang);await p.waitForSelector('#work[aria-busy=false]');
     await p.click('#fromTable');await p.setInputFiles('#file',tsv);
     await p.click('#read');await p.waitForSelector('#cols:not([hidden])');
     await p.click('#apply');await p.waitForSelector('#modal',{state:'hidden'});
     await p.fill('#name','Tree height');
     await save('#pack',k+'.apkg');
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
"""


def main():
    print("Anki", version("anki"))
    with TemporaryDirectory(prefix="campuskit-duo-") as tmp:
        root = Path(tmp)
        run(["node", "-e", GENERATE, str(root)], cwd=ROOT, check=True)
        col = Collection(str(root / "study.anki2"))
        try:
            expected = []
            for mark in ["A", "B", "B"]:
                col.import_anki_package(pkg.ImportAnkiPackageRequest(
                    package_path=str(root / f"{mark}.apkg"),
                    options=pkg.ImportAnkiPackageOptions(update_notes=0),
                ))
                if len(expected) < 20:
                    expected.extend(json.loads((root / f"{mark}.json").read_text(encoding="utf8")))
                notes = [col.get_note(n) for n in col.find_notes('deck:"Tree height"')]
                pairs = [[unescape(n["Prompt"]), unescape(n["Solution"])] for n in notes]
                assert sorted(pairs) == sorted(expected)
                assert all("Parallel" in n.tags for n in notes)
                assert len(notes) == col.note_count() == col.card_count() == len(expected)
                print(mark, "first", len(notes), "note pairs verified")
        finally:
            col.close()


if __name__ == "__main__":
    main()
