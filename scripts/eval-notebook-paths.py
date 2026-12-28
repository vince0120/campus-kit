"""Compare our static edits with CPython's AST. No fixture code is executed."""
import ast
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
READERS = [
    ('', 'with open(@, newline="") as stream:\n    pass'),
    ('import io', 'x = io.open(file=@, mode="rb")'),
    ('from pathlib import Path', 'x = Path(@).read_text(encoding="utf-8")'),
    ('import pathlib as pl', 'x = pl.Path(@).read_bytes()'),
    ('import pandas as pd', 'x = pd.read_csv(filepath_or_buffer=@, sep=",")'),
    ('from pandas import read_table as load', 'x = load(\n  @, # data\n  header=1,\n)'),
    ('from pandas import read_excel', 'x = read_excel(io=@)'),
    ('import numpy as np', 'x = np.genfromtxt(@)'),
    ('import numpy as n', 'x = n.loadtxt(fname=@)'),
    ('from PIL import Image', 'im = Image.open(@)'),
    ('import matplotlib.pyplot as plt', 'im = plt.imread(@)'),
    ('import cv2', 'im = cv2.imread(filename=@)'),
]
# The last field is the intended path on disk after choosing that input.
PATHS = [
    ('"data/x.csv"', 'data/x.csv', None),
    ('"./data/survey 01.csv"', 'data/survey 01.csv', None),
    ('"survey.csv"', 'survey.csv', None),
    ('"图表/第1张.png"', '图表/第1张.png', None),
    ('"../data/x.csv"', 'data/x.csv', None),
    ("r'D:\\Lab\\x.csv'", 'data/x.csv', 'data/x.csv'),
    ("'D:\\\\lab\\\\plate one.txt'", 'data/plate one.txt', 'data/plate one.txt'),
    ('"/lab/🌱/试验.tsv"', 'data/试验.tsv', 'data/试验.tsv'),
    ('"/home/group/o\\u0027hara.xlsx"', "data/o'hara.xlsx", "data/o'hara.xlsx"),
    ("'/home/class/a\\x20b.txt'", 'data/a b.txt', 'data/a b.txt'),
    ('"/home/class/\\u03b3.csv"', 'data/γ.csv', 'data/γ.csv'),
    ('"""../shared/table.csv"""', 'shared/table.csv', None),
]
CONTROL = [
    "# open('/home/student/data.csv')",
    "print(\"open('/tmp/test.csv')\")",
    "open('result.txt', 'w')",
    "open('result.txt', mode='a')",
    "open('result.txt', mode='x')",
    "open('result.txt', 'r+')",
    "open(name)",
    "open(f'data/{name}.csv')",
    "import pandas as pd\npd.read_csv('https://example.org/data.csv')",
    "def load(path):\n    return open(path)",
    "import os\nos.chdir('/tmp')\nopen('/tmp/data.csv')",
    "from pathlib import Path\nPath('result.txt').write_text('done')",
    "base = '/tmp/elsewhere.csv'\nopen(base)",
    "open = print\nopen('x.txt')",
    "import pandas as pd\npd = None\npd.read_csv('/a/b.csv')",
    "import pandas as pd\npd.read_csv('s3://bucket/data.csv')",
]
NODE = r"""
const fs=require('node:fs'),D=require('./docs/notebook/document.js'),K=require('./docs/notebook/pack.js');
const records=JSON.parse(fs.readFileSync(0,'utf8'));
const out=records.map(source=>{
  const doc=D.inspect(JSON.stringify({nbformat:4,nbformat_minor:4,metadata:{},cells:[
    {source,cell_type:'code',metadata:{},execution_count:null,outputs:[]}
  ]}),'test.ipynb');
  const plan=K.plan(doc),moves=[];
  for(const row of plan.rows)if(row.mode==='move')
    for(const read of row.uses)moves.push({read,path:row.path});
  return {paths:plan.rows.map(r=>r.path),source:JSON.parse(D.rewrite(doc,moves,false)).cells[0].source};
});
process.stdout.write(JSON.stringify(out));
"""


def main():
    cases = []
    for imports, line in READERS:
        for literal, path, new in PATHS:
            old = ast.literal_eval(literal)
            source = (
                "# open('ghost.csv')\n"
                "caption = '试验 🍃'\n" + imports + "\n" + line.replace("@", literal) +
                "\n# keep " + literal + "\n"
            )
            parsed = ast.parse(source)
            nodes = [n for n in ast.walk(parsed) if isinstance(n, ast.Constant) and n.value == old]
            if len(nodes) != 1:
                raise ValueError("Expected one input literal")
            if new:
                nodes[0].value = new
            cases.append((source, [path], ast.dump(parsed)))
    cases.extend((s, [], ast.dump(ast.parse(s))) for s in CONTROL)
    payload = json.dumps([s for s, _, _ in cases]).encode()
    result = json.loads(subprocess.check_output(["node", "-e", NODE], input=payload, cwd=ROOT))
    if len(result) != len(cases):
        raise ValueError("Unexpected result count")
    for (s, paths, expected), item in zip(cases, result):
        if (paths != item["paths"] or ast.dump(ast.parse(item["source"])) != expected or
                [v for v in item["source"].splitlines() if v.startswith('#')] !=
                [v for v in s.splitlines() if v.startswith('#')]):
            raise ValueError((s, paths, item))
    print(f"CPython AST and paths agree on {len(cases)} generated cases including {len(CONTROL)} controls")


if __name__ == "__main__":
    main()
