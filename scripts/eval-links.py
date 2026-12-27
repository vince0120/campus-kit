"""Independent QR and plain-text proof of actual browser exports.
Run with Playwright Chromium, Python, NumPy, Pillow, PyMuPDF and zxing-cpp.
Only synthetic URLs are used. No destination is visited.
"""
import io
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import zipfile

import numpy as np
from PIL import Image
import pymupdf
import zxingcpp


RENDER = """
const {chromium}=require('playwright'),fs=require('node:fs/promises');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const out=process.argv[1];
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage({viewport:{width:1366,height:950}});
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/links/index.html')).href);
   const rows=Array.from({length:32},(_,i)=>{
     const want=Math.round(32+208*i/31),base='https://example.org/ref/'+(i+1)+'?text=';
     return ['课程资源 '+(i+1),base+'xqZwA1'.repeat(50).slice(0,want-base.length),'Use this link to retrieve item '+(i+1)+'.'];
   });
   rows[0][1]='https://example.edu/path?left=1&right=2#part3';
   rows[1][1]='https://example.edu/查询?q=实验';
   rows[2][1]='https://vince0120.github.io/campus-kit/#kit=review,folio,replay,due';
   await p.click('#import');
   await p.fill('#batch',rows.map(r=>r.join('\\t')).join('\\n'));
   await p.click('#replace');
   await fs.writeFile(path.join(out,'urls.json'),JSON.stringify(rows.map(row=>new URL(row[1]).href)));
   await p.click('[data-mode=print]');
   for(const n of [8,4]){
     await p.selectOption('#count',String(n));
     if(await p.isDisabled('#print'))throw Error(await p.innerText('#fitMessage'));
     await p.pdf({format:'A4',preferCSSPageSize:true,printBackground:true,path:path.join(out,'sheet'+n+'.pdf')});
   }
   await p.click('#export');
   const [file]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#zip')]);
   await file.saveAs(path.join(out,'bundle.zip'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""


def pixels(page, dpi):
    bmp = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY, alpha=False)
    return np.frombuffer(bmp.samples, dtype=np.uint8).reshape(bmp.height, bmp.width)


def read(image):
    return [r.bytes.decode('ascii') for r in zxingcpp.read_barcodes(
        image, formats=zxingcpp.BarcodeFormat.QRCode)]


def proof(folder):
    urls = json.loads((folder/'urls.json').read_text(encoding='utf8'))
    assert len(urls) == len(set(urls)) == 32
    with zipfile.ZipFile(folder/'bundle.zip') as archive:
        assert not archive.testzip() and len(archive.namelist()) == 98
        text = archive.read('links.txt').decode('utf-8-sig')
        for suffix in ('slide.png', 'qr.png', 'qr.svg'):
            for i, url in enumerate(urls):
                assert url in text
                raw = archive.read(f'{i+1:02d}-{suffix}')
                if suffix.endswith('svg'):
                    with pymupdf.open(stream=raw, filetype='svg') as doc:
                        got = read(pixels(doc[0], 96))
                else:
                    with Image.open(io.BytesIO(raw)) as image:
                        got = read(image)
                assert got == [url], (suffix, i+1, got)
            print(suffix, '32/32')
    for per_page in (4, 8):
        with pymupdf.open(folder/f'sheet{per_page}.pdf') as doc:
            assert len(doc) == 32//per_page
            for i, page in enumerate(doc):
                assert abs(page.rect.width-595.28) < 1 and abs(page.rect.height-841.89) < 1
                expected = urls[i*per_page:(i+1)*per_page]
                blocks = [''.join(block[4].split()) for block in page.get_text('blocks')]
                assert all(any(url in row for row in blocks) for url in expected)
                for dpi in (96, 150, 300):
                    found = read(pixels(page, dpi))
                    assert sorted(found) == sorted(expected), (per_page, i, dpi)
            print(f'A4 {per_page} per page, {len(doc)} pages, text 32/32, QR 96/96')


if __name__ == '__main__':
    with TemporaryDirectory(prefix='campuskit-links-') as tmp:
        subprocess.run(['node', '-e', RENDER, tmp], cwd=Path(__file__).resolve().parents[1], check=True)
        proof(Path(tmp))
