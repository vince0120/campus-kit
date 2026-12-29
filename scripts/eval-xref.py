"""Check DOCX fixtures with Xref in a browser and independently read local links.

Python 3.11+, lxml, Node 22+, Playwright and Chromium. Use --fetch to
retrieve pinned fixtures into an empty test folder. The check itself runs
offline and disposes of all generated copies.
"""
from collections import Counter
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess
import tempfile
import urllib.request
import urllib.parse
import zipfile

from lxml import etree as E

REVISIONS = {
    'dolanmiu/docx': 'c2d6b86e8a8067425ecfcca397ca1be74fed6d3a',
    'dotnet/Open-XML-SDK': '431ab05cf160248cc3885a4a766026d4f8243792',
    'jgm/pandoc': 'c166199ab4d07d6b0108efb4c506a66f78b50c97',
    'mwilliamson/mammoth.js': '1ab0bb5cb7933d05921dfcdc08d5cbee67a75868',
    'OfficeDev/Open-Xml-PowerTools': '5881422a881f6ccefce2b9801b5dc6a753670d6e',
    'plutext/docx4j': '73f031223ce152912318230028607d93c5c9668f',
    'python-openxml/python-docx': 'e45454602b53e8e572b179ccf1c91093ec9f4ed7',
}
SET_SHA = '9a62021520ff861cf38099680c9fc78c21003736d9b7d9832b560b2d2c6d37d5'
W = ('http://schemas.openxmlformats.org/wordprocessingml/2006/main',
     'http://purl.oclc.org/ooxml/wordprocessingml/main')
INCLUDE = r'bookmar|fld(simple|char)?|hyperlink|field|cross[-_ ]?ref|caption|pageref|instrtext|toc[._-]|/toc|table.of.contents|ref[-_ ]?error|internal[-_ ]?link'
EXCLUDE = r'malform|xxe|malware|corrupt|cve[-_ ]|exploit|vuln|password|encrypt|inject|attack|poc[-_ ]|fuzz|macros?|oleobject|infinite|billion|path.traversal|zipbomb|vba'


def verify_ids(ids):
    assert len(ids) == len(set(ids)) == 247
    assert hashlib.sha256(('\n'.join(sorted(ids))+'\n').encode('ascii')).hexdigest() == SET_SHA


def verify_blob(body, sha):
    assert len(body) < 1048576
    assert hashlib.sha1(b'blob '+str(len(body)).encode('ascii')+b'\0'+body).hexdigest() == sha


def read_remote(url, cap):
    with urllib.request.urlopen(url, timeout=40) as res:
        data = res.read(cap+1)
    assert len(data) <= cap
    return data


def fetch(root):
    root.mkdir(exist_ok=True, parents=True)
    sources = {}
    for repo, commit in REVISIONS.items():
        url = 'https://api.github.com/repos/'+repo+'/git/trees/'+commit+'?recursive=1'
        data = json.loads(read_remote(url, 24*1024*1024))
        assert not data['truncated']
        for f in data['tree']:
            name = f['path']
            if f['type'] != 'blob' or not name.lower().endswith('.docx') or not 0 < f['size'] < 1048576:
                continue
            if re.search(INCLUDE, name, re.I) and not re.search(EXCLUDE, name, re.I):
                sources.setdefault(f['sha'], 'https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+urllib.parse.quote(name))
    verify_ids(list(sources))
    for sha, url in sources.items():
        path = root/(sha+'.docx')
        if path.exists():
            verify_blob(path.read_bytes(), sha)
        else:
            data = read_remote(url, 1048576)
            verify_blob(data, sha)
            with path.open('xb') as out:
                out.write(data)


def parse(b):
    assert not re.search(rb'<!DOCTYPE|<!ENTITY', b, re.I)
    return E.fromstring(b, E.XMLParser(resolve_entities=False, no_network=True, load_dtd=False))


def catalog(doc):
    """Check complete literal instructions in this corpus using XPath.

    Unlike the app, this intentionally does not reconstruct split field codes.
    Split runs are covered by separate constructed browser tests.
    """
    w = E.QName(doc).namespace
    assert w in W
    ns = dict(w=w)
    refs = Counter()
    for x in doc.xpath('//w:hyperlink[@w:anchor]', namespaces=ns):
        if not any(E.QName(k).localname == 'id' for k in x.attrib):
            refs['LINK', x.get('{'+w+'}anchor')] += 1
    for raw in doc.xpath('//w:instrText/text() | //w:fldSimple/@w:instr', namespaces=ns):
        m = re.match(r'^\s*(REF|PAGEREF|NOTEREF)\s+["]?([^\s"\\]+)', raw, re.I)
        if m:
            refs[m[1].upper(), m[2]] += 1
        else:
            link = re.match(r'^\s*HYPERLINK\s+\\l\s+["]?([^\s"\\]+)', raw, re.I)
            if link:
                refs['HYPERLINK', link[1]] += 1
    starts = doc.xpath('//w:bookmarkStart/@w:name', namespaces=ns)
    return refs, len(starts)

def compare_copy(original, updated, report):
    targets = report['targets']
    main = report['path']
    with zipfile.ZipFile(updated) as out:
        assert out.testzip() is None
        assert sorted(out.namelist()) == sorted(original.namelist())
        for name in original.namelist():
            if name != main:
                assert out.read(name) == original.read(name)
        xml = out.read(main)
    doc = parse(xml)
    ns = E.QName(doc).namespace
    q = lambda name: '{'+ns+'}'+name
    names = {node.get(q('name')): node for node in doc.iter(q('bookmarkStart'))}
    ends = {node.get(q('id')): node for node in doc.iter(q('bookmarkEnd'))}
    fields = []
    for i, target in enumerate(targets):
        name = 'CampusCheck'+str(i)
        fields.append('<w:fldSimple w:instr=" REF '+name+' "><w:r><w:t>Probe</w:t></w:r></w:fldSimple>')
        a, t = names[name], names[target]
        ident = a.get(q('id'))
        assert a.getprevious() is t
        assert ends[ident].getnext() is ends[t.get(q('id'))]
        for s in ('<w:bookmarkStart w:id="'+ident+'" w:name="'+name+'"/>',
                  '<w:bookmarkEnd w:id="'+ident+'"/>'):
            token = s.encode('ascii')
            assert xml.count(token) == 1
            xml = xml.replace(token, b'')
    probe = ('<w:p>'+''.join(fields)+'</w:p>').encode('ascii')
    assert xml.count(probe) == 1
    assert xml.replace(probe, b'') == original.read(main)


def compare(folder, out):
    result = json.loads((out/'report.json').read_bytes())
    counts = Counter()
    for sha, row in result.items():
        expected, marks = Counter(), 0
        with zipfile.ZipFile(folder/(sha+'.docx')) as doc:
            total = 0
            for part in doc.infolist():
                if not re.fullmatch(r'word/(document|header\w*|footer\w*|footnotes|endnotes)\.xml', part.filename):
                    continue
                total += part.file_size
                assert total < 12000000 and part.file_size < 6000000
                links, n = catalog(parse(doc.read(part)))
                expected.update(links)
                marks += n
            found = Counter((kind, key) for kind, key, status in row['refs'] if kind != 'TEXT')
            assert found == expected, (sha, found-expected, expected-found)
            assert row['marks'] == marks, (sha, row['marks'], marks)
            counts['documents'] += 1
            counts['bookmarks'] += marks
            counts['refs'] += sum(expected.values())
            counts['with_refs'] += bool(expected)
            counts.update(kind for kind, key, status in row['refs'])
            counts.update('status_'+status for kind, key, status in row['refs'])
            if 'targets' in row:
                compare_copy(doc, out/(sha+'.docx'), row)
                counts['copies'] += 1
                counts['repaired'] += len(row['targets'])
                counts['among_abstained_ambiguous_older'] += row['ambiguousBefore']
                counts['hint_incorrect'] += 0
                counts['hint_tied'] += 0
                counts['decoy_if_true_range_omitted'] += row['decoys']
                for truth, guesses in zip(row['targets'], row['matches'], strict=True):
                    if not guesses:
                        counts['hint_abstained'] += 1
                    elif len(guesses) > 1:
                        counts['hint_tied'] += 1
                    elif guesses[0] == truth:
                        counts['hint_correct'] += 1
                    else:
                        counts['hint_incorrect'] += 1
    return dict(sorted(counts.items()))


def run(folder):
    ids = sorted(p.stem for p in folder.glob('*.docx'))
    verify_ids(ids)
    for sha in ids:
        verify_blob((folder/(sha+'.docx')).read_bytes(), sha)
    with tempfile.TemporaryDirectory() as temp:
        out = Path(temp)
        (out/'ids.json').write_text(json.dumps(ids), encoding='ascii')
        node = Path(__file__).with_suffix('.cjs')
        subprocess.run(['node', str(node), str(folder), str(out)], check=True)
        print(json.dumps(compare(folder, out), indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path, help='dedicated corpus folder')
    parser.add_argument('--fetch', action='store_true', help='download the pinned public DOCX tests')
    args = parser.parse_args()
    if args.fetch:
        fetch(args.folder)
    run(args.folder)
