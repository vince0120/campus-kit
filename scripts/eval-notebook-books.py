"""Compare selected input calls in two public teaching collections.

Pass local roots for data-8/textbook and jakevdp/PythonDataScienceHandbook
in that order. The guide lists the tested commits. No notebook code is run.
Only the current notebooks/ edition of the handbook is used.
"""
import ast
from collections import Counter
import json
from pathlib import Path
import re
import subprocess
import sys
import warnings

ROOT = Path(__file__).resolve().parents[1]
NODE = r"""
const D=require('./docs/notebook/document.js'),fs=require('node:fs');
const paths=JSON.parse(fs.readFileSync(0,'utf8'));
const result=paths.map(path=>{
 try{
  const doc=D.inspect(fs.readFileSync(path,'utf8'),'class.ipynb');
  return {cells:doc.cells.length,rows:doc.readers.map(r=>[r.cell,r.line,r.value,r.kind,r.candidate])};
 }catch(e){return {error:e.code||'invalid'};}
});
process.stdout.write(JSON.stringify(result));
"""
TARGETS = {"pd.read_csv", "pd.read_json", "Table.read_table", "imread"}


def literal(node, assigned):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.Name):
        return assigned.get(node.id)
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        left, right = literal(node.left, assigned), literal(node.right, assigned)
        if left is not None and right is not None:
            return left + right
    return None


def calls(notebook):
    names = {}
    found = Counter()
    skipped = 0
    for number, cell in enumerate(notebook["cells"], 1):
        if cell["cell_type"] != "code":
            continue
        source = re.sub(r"(?m)^[ \t]*%matplotlib\s+inline[ \t]*$", "", "".join(cell["source"]))
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", SyntaxWarning)
            try:
                root = ast.parse(source)
            except (SyntaxError, ValueError):
                skipped += 1
                continue
        for item in root.body:
            if isinstance(item, ast.Assign) and len(item.targets) == 1 and isinstance(item.targets[0], ast.Name):
                names[item.targets[0].id] = literal(item.value, names)
            for n in ast.walk(item):
                if isinstance(n, ast.Call) and ast.unparse(n.func) in TARGETS and n.args:
                    value = literal(n.args[0], names)
                    if value is not None:
                        found[number, n.lineno, value] += 1
    return found, skipped


def main():
    if len(sys.argv) != 3:
        raise SystemExit("Pass paths to data-8/textbook and PythonDataScienceHandbook")
    files = []
    for base, subtree in zip(sys.argv[1:], ["chapters", "notebooks"]):
        root = (Path(base) / subtree).resolve(strict=True)
        files.extend(sorted(p for p in root.rglob("*.ipynb") if ".ipynb_checkpoints" not in p.parts
                            and p.resolve().is_relative_to(root)))
    if not files:
        raise ValueError("No classroom notebooks")
    payload = json.dumps([str(p) for p in files]).encode()
    records = json.loads(subprocess.check_output(["node", "-e", NODE], cwd=ROOT, input=payload))
    summary, kinds = Counter(), Counter()
    for path, result in zip(files, records):
        summary["files"] += 1
        notebook = json.loads(path.read_text(encoding="utf-8-sig"))
        expected, skipped = calls(notebook)
        summary["skipped_ast_cells"] += skipped
        summary["reference_calls"] += sum(expected.values())
        if "error" in result:
            summary["excluded_" + result["error"]] += 1
            summary["missed"] += sum(expected.values())
            continue
        summary["checked_files"] += 1
        summary["nonempty_code_cells"] += result["cells"]
        seen = Counter()
        for number, line, value, kind, candidate in result["rows"]:
            seen[number, line, value] += 1
            kinds[kind] += 1
            summary["candidate_calls"] += int(candidate)
        summary["matched"] += sum((seen & expected).values())
        summary["missed"] += sum((expected - seen).values())
        summary["outside_reference"] += sum((seen - expected).values())
    print(json.dumps({"counts": dict(summary), "categories": dict(kinds)}, indent=2))


if __name__ == "__main__":
    main()
