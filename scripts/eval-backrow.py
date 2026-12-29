"""Cross-check numeric slide measurements. No text or slide images are saved."""
from pathlib import Path
from hashlib import sha256
import argparse,json
import pymupdf as fitz


def check(file,folder):
    source=Path(file)
    digest=sha256(source.read_bytes()).hexdigest()
    data=json.loads((folder/(digest+'.json')).read_text(encoding='utf8'))
    assert data['summary']['sha']==digest
    same_flags=same_empty=close_sizes=0
    max_dim=max_em=0
    with fitz.open(source) as doc:
        assert len(doc)==len(data['rows'])
        for page,js in zip(doc,data['rows']):
            assert page.number+1==js['i']
            dim=max(abs(page.rect.width-js['w']),abs(page.rect.height-js['h']))
            max_dim=max(max_dim,dim)
            flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES
            sizes=[span['size'] for block in page.get_text('dict',flags=flags)['blocks']
                   for line in block.get('lines',[]) for span in line['spans']
                   if span['text'].strip() and span['size']>0]
            least=min(sizes,default=None)
            if least is None and js['minimum'] is None:
                same_empty+=1
            if least is not None and js['minimum'] is not None:
                diff=abs(least-js['minimum'])
                max_em=max(max_em,diff)
                close_sizes+=int(diff<0.01)
            factor=min(1920/page.rect.width,1080/page.rect.height)
            small=least is not None and least*factor<1080*.03-1e-4
            same_flags+=int(small==(js['count']>0))
    print(digest,dict(pages=len(data['rows']),empty=same_empty,close_sizes=close_sizes,
                      same_flags=same_flags,max_dim=max_dim,max_em=max_em))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('pdf',nargs='+')
    args=p.parse_args()
    for file in args.pdf:
        check(file,args.folder)
