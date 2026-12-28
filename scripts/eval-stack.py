"""Exercise the real Anki importer and scheduler in two temporary collections.

Run with Node 22+ and an isolated Python environment with anki==26.11.
The script does not locate or open existing profiles.
"""
from html import unescape
from importlib.metadata import version
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from anki.collection import Collection
from anki import import_export_pb2 as pkg

ROOT = Path(__file__).resolve().parents[1]
GENERATE = r"""
const fs=require('node:fs'),path=require('node:path'),init=require('./docs/stack/vendor/sql.js');
const Cards=require('./docs/stack/package.js');
(async()=>{
 const sqlite=await init(),media=new Map();
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAUAAAAECAIAAADJUWIXAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEElEQVQImWOQSPRERgwk8gHhew8pLuJQEwAAAABJRU5ErkJggg==','base64');
 const file=await Cards.mediaName(image,'png');
 media.set(file,new Blob([image]));
 const now=Date.now()-50000;
 for(let i=0;i<5;i++){
   const name=i===4?'Second deck':'物理 Lab';
   const rows=[
     {id:'p1',front:i?'Changed prompt':'物理',back:i?'New solution':'Old solution',tags:['课本::物理','Lab'],source:'Notes',frontImage:file},
     {id:'p2',front:'速率?',back:'s / t',tags:[],source:'p 13',backImage:file},
     {id:'',front:'<x> & [sound:bad.mp3]',back:'[latex]value[/latex]',tags:[],source:'a\nb'}
   ];
   if(i===2)rows.push({id:'p3',front:'Plus',back:'Extra',tags:[],source:''});
   if(i===3)rows.splice(1,2);
   if(i)rows.reverse();
   const blob=await Cards.archive({sqlite,namespace:name,name,rows,media,now:now+i*5000});
   fs.writeFileSync(path.join(process.argv[1],i+'.apkg'),new Uint8Array(await blob.arrayBuffer()));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
"""


def load(col, root, number, condition=0):
    return col.import_anki_package(pkg.ImportAnkiPackageRequest(
        package_path=str(root / f"{number}.apkg"),
        options=pkg.ImportAnkiPackageOptions(update_notes=condition),
    ))


def identities(col):
    return dict(col.db.all("select notes.guid, cards.id from cards join notes on cards.nid=notes.id"))


def records(col):
    return col.db.all("select * from revlog order by id")


def schedule(col):
    return col.db.all("select id, type, queue, due, ivl, factor, reps, lapses, left, data from cards where reps > 0 order by id")


def verify(col, root):
    load(col, root, 0)
    original = identities(col)
    assert len(original) == col.note_count() == col.card_count() == 3
    notes = [col.get_note(n) for n in col.find_notes('deck:"物理 Lab"')]
    assert len(notes) == 3
    first = next(n for n in notes if "物理" in n["Prompt"])
    assert "课本::物理" in first.tags and "Lab" in first.tags
    literal = next(n for n in notes if "bad.mp3" in n["Prompt"]).cards()[0]
    assert not literal.question_av_tags() and not literal.answer_av_tags()
    assert "<x> & [sound:bad.mp3]" in unescape(literal.question())
    assert "[latex]value[/latex]" in unescape(literal.answer())
    assert "<x>" not in literal.question()
    col.decks.select(first.cards()[0].did)
    answered = set()
    for rating in [3, 4, 3]:
        card = col.sched.getCard()
        assert card is not None
        answered.add(card.id)
        col.sched.answerCard(card, rating)
    history, saved = records(col), schedule(col)
    assert len(history) == len(answered) == len(saved) == 3
    counts = [3]
    for n, count in [(0, 3), (1, 3), (2, 4), (3, 4), (4, 7)]:
        load(col, root, n)
        ids = identities(col)
        assert original.items() <= ids.items()
        assert len(ids) == col.note_count() == col.card_count() == count
        counts.append(count)
        assert records(col) == history
        assert schedule(col) == saved
        current = col.get_note(first.id)
        assert current["Solution"] == ("New solution" if n else "Old solution")
        if n:
            assert current["Prompt"].startswith("Changed prompt")
        check = col.media.check()
        assert not check.missing and not check.unused, check.report
    assert len(list((root / "study.media").glob("ck_*.png"))) == 1
    print("Notes and cards", counts, "review records", len(history),
          "missing media", len(check.missing), "unused media", len(check.unused))


def main():
    print("Anki", version("anki"))
    with TemporaryDirectory(prefix="campuskit-stack-") as tmp:
        root = Path(tmp)
        run(["node", "-e", GENERATE, str(root)], cwd=ROOT, check=True)
        col = Collection(str(root / "study.anki2"))
        try:
            verify(col, root)
        finally:
            col.close()
        col = Collection(str(root / "options.anki2"))
        try:
            load(col, root, 0)
            load(col, root, 1, 2)
            assert col.find_notes('"Solution:Old solution"')
            load(col, root, 1, 1)
            assert col.find_notes('"Solution:New solution"')
            print("Never / Always update both honored")
        finally:
            col.close()


if __name__ == "__main__":
    main()
