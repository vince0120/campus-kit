"""Build four original DOCX fixtures for the in-browser revision demo.

Usage: python scripts/sample-xref.py examples-folder
Needs python-docx 1.2.0. Does not open or modify existing user documents.
"""
from pathlib import Path
from datetime import datetime
from io import BytesIO
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import argparse
import base64
import json

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from lxml import etree as E


def el(tag, **attr):
    item = OxmlElement('w:'+tag)
    for k, v in attr.items():
        item.set(qn('w:'+k), str(v))
    return item


def add_field(p, code, result, split=False):
    if split:
        p.add_run()._r.append(el('fldChar', fldCharType='begin'))
        for s in [code[:6], code[6:]]:
            instruction = el('instrText')
            instruction.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
            instruction.text = s
            p.add_run()._r.append(instruction)
        p.add_run()._r.append(el('fldChar', fldCharType='separate'))
        p.add_run(result)
        p.add_run()._r.append(el('fldChar', fldCharType='end'))
    else:
        field = el('fldSimple', instr=code)
        run = el('r')
        txt = el('t')
        txt.text = result
        run.append(txt)
        field.append(run)
        p._p.append(field)


def link(p, target, text):
    a = el('hyperlink', anchor=target)
    r = el('r')
    t = el('t')
    t.text = text
    r.append(t)
    a.append(r)
    p._p.append(a)


def prepare(doc):
    core = doc.core_properties
    core.author, core.last_modified_by = 'CampusKit', 'CampusKit'
    core.comments, core.title = '', 'Reference Rescue'
    core.created = core.modified = datetime(2026, 12, 29)
    section = doc.sections[0]
    section.page_width, section.page_height = Inches(8.5), Inches(11)
    section.top_margin = section.bottom_margin = Inches(1)
    section.left_margin = section.right_margin = Inches(1)
    for key, pts in [('Normal', 12), ('Title', 18), ('Heading 1', 15), ('Caption', 12)]:
        s = doc.styles[key]
        s.font.name = 'Times New Roman'
        s.font.size = Pt(pts)
        s.font.italic = False
        s.font.bold = key != 'Normal'
        s.font.color.rgb = RGBColor.from_string('000000')
        fonts = s.element.get_or_add_rPr().rFonts
        for name in list(fonts.attrib):
            if 'theme' in name.lower():
                del fonts.attrib[name]
        fonts.set(qn('w:eastAsia'), '宋体')
        p = s.paragraph_format
        p.space_before, p.space_after = Pt(0 if key in ('Title', 'Normal') else 7), Pt(6)
        p.line_spacing = 1.1
        if key != 'Normal':
            p.keep_with_next = True
        for border in s.element.xpath('./w:pPr/w:pBdr/w:bottom'):
            border.set(qn('w:val'), 'nil')


def table(doc, headings, row):
    grid = doc.add_table(rows=2, cols=3)
    grid.style = 'Table Grid'
    grid.autofit = False
    for col, n in zip(grid.columns, [2.5, 2, 2]):
        col.width = Inches(n)
        for cell in col.cells:
            cell.width = Inches(n)
    borders = el('tblBorders')
    for name in ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']:
        borders.append(el(name, val='single', sz=5, color='D9D9D9'))
    grid._tbl.tblPr.append(borders)
    for i, values in enumerate([headings, row]):
        tr = grid.rows[i]._tr.get_or_add_trPr()
        tr.append(el('cantSplit'))
        if i == 0:
            tr.append(el('tblHeader'))
        for j, content in enumerate(values):
            cell = grid.cell(i, j)
            if i == 0:
                cell._tc.get_or_add_tcPr().append(el('shd', fill='E6E9EB'))
            p = cell.paragraphs[0]
            p.paragraph_format.keep_with_next = i == 0
            p.paragraph_format.space_before = Pt(3)
            p.paragraph_format.space_after = Pt(3)
            p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if j else WD_ALIGN_PARAGRAPH.LEFT
            p.add_run(content).bold = i == 0


def generate(eng, old):
    doc = Document()
    prepare(doc)
    def t(zh, en):
        return en if eng else zh
    def tag(n):
        return t('表 ', 'Table ')+str(n)

    def caption(i, name, label):
        p = doc.add_paragraph(style='Caption')
        p._p.append(el('bookmarkStart', id=i+5, name=name))
        p.add_run(t('表 ', 'Table '))
        add_field(p, ' SEQ Table \\* ARABIC ', str(i))
        p._p.append(el('bookmarkEnd', id=i+5))
        p.add_run('  '+label)

    doc.add_heading(t('纸桥承重实验', 'Paper bridge experiment'), 0)
    doc.add_paragraph(t('练习稿，以下数据为模拟记录。', 'Practice report with simulated measurements.'))
    p = doc.add_paragraph(t('首次弯曲时的硬币数见', 'For the first bend, see '))
    add_field(p, ' REF _Ref41001 \\h ', tag(1), True)
    p.add_run(t('，记录方法见', '. The method is in '))
    link(p, 'MeasureNotes', t('附录 A', 'Appendix A'))
    p.add_run(t('。', '.'))
    p = doc.add_paragraph(t('比较', 'Compare '))
    add_field(p, ' REF _Ref41001 \\h ', tag(1))
    p.add_run(t('和', ' with '))
    add_field(p, ' REF LoadLimit \\h ', tag(2))
    p.add_run(t('，看纸桥首次弯曲后还能再加几枚硬币。', ' to see how many more coins the bridge can hold after it bends.'))
    if not old:
        p = doc.add_paragraph(t('装置尺寸见', 'For dimensions see '))
        link(p, 'BridgeSize', tag(1))
        p.add_run(t('。', '.'))
        caption(1, 'BridgeSize', t('纸桥尺寸', 'Bridge dimensions'))
        table(doc, [t('材料', 'Material'), t('跨度', 'Span'), t('桥宽', 'Width')], [t('复印纸', 'Paper'), '15 cm', '8 cm'])
    row = [t('折法', 'Folds'), t('四折', 'Four folds'), t('八折', 'Eight folds')]
    caption(1 if old else 2, '_Ref41001' if old else '_Ref90317', t('首次弯曲时的硬币数', 'Coin count at first bend'))
    table(doc, row, [t('硬币数', 'Coins'), '7', '11'])
    caption(2 if old else 3, 'LoadLimit', t('坍塌前的硬币数', 'Coin count before collapse'))
    table(doc, row, [t('硬币数', 'Coins'), '9', '14'])
    p = doc.add_paragraph(style='Heading 1')
    p._p.append(el('bookmarkStart', id=16, name='MeasureNotes' if old else 'MethodNow'))
    p.add_run(t('附录 A', 'Appendix A'))
    p._p.append(el('bookmarkEnd', id=16))
    p.add_run(t('  记录方法', '  Measurement method'))
    doc.add_paragraph(t('每次在桥中央加一枚硬币。分别记录首次弯曲和坍塌前的硬币数。',
        'Add one coin at a time at the center. Record the count at the first bend and just before collapse.'))
    f = BytesIO()
    doc.save(f)
    return compact(f)

def compact(input_doc):
    dest = BytesIO()
    with ZipFile(input_doc) as src, ZipFile(dest, 'w') as out:
        for name in sorted(src.namelist()):
            if name == 'docProps/thumbnail.jpeg' or name.startswith('customXml/'):
                continue
            data = src.read(name)
            if name in ['_rels/.rels', 'word/_rels/document.xml.rels', '[Content_Types].xml']:
                root = E.fromstring(data)
                for item in list(root):
                    kind = item.get('Type', '').rsplit('/', 1)[-1]
                    if kind in ['thumbnail', 'customXml'] or item.get('PartName', '').startswith('/customXml/'):
                        root.remove(item)
                data = E.tostring(root, encoding='UTF-8', xml_declaration=True, standalone=True)
            z = ZipInfo(name, date_time=(2026, 12, 29, 0, 0, 0))
            out.writestr(z, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    return dest.getvalue()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    args = parser.parse_args()
    args.folder.mkdir(exist_ok=True, parents=True)
    docs = {}
    for lang in ['zh', 'en']:
        for version in ['draft', 'before']:
            key = lang+'-'+version
            data = generate(lang == 'en', version == 'before')
            docs[key] = base64.b64encode(data).decode('ascii')
            (args.folder/(key+'.docx')).write_bytes(data)
    module = """'use strict';
// Rebuild with scripts/sample-xref.py. Only the fictional bridge example.
const XrefSample=(()=>{
 const files=""" + json.dumps(docs, indent=1) + """;
 return (en,old)=>new Blob([Uint8Array.from(atob(files[(en?'en':'zh')+(old?'-before':'-draft')]),c=>c.charCodeAt(0))]);
})();"""
    (args.folder/'example.js').write_text(module+'\n', encoding='utf8', newline='\n')
