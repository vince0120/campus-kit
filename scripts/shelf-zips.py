"""Optional ZIP checks for four small public projects. No extraction."""
from pathlib import Path
import argparse
import io
import hashlib
import urllib.request
import zipfile
import runpy

PINS = runpy.run_path(str(Path(__file__).with_name('shelf-corpus.py')))['PINS']


def main(out):
    out.mkdir(parents=True, exist_ok=True)
    for i in [0, 1, 4, 6]:
        repo, sha = PINS[i]
        z = out / (repo.split("/")[-1] + ".zip")
        if not z.exists():
            with urllib.request.urlopen(f"https://codeload.github.com/{repo}/zip/{sha}", timeout=60) as f:
                data = f.read(16 * 1048576 + 1)
            if len(data) > 16 * 1048576:
                raise ValueError("archive larger than expected")
            with zipfile.ZipFile(io.BytesIO(data)) as bundle:
                if bundle.comment.decode() != sha:
                    raise ValueError("unexpected commit")
            z.write_bytes(data)
        print(repo, z.stat().st_size, hashlib.sha256(z.read_bytes()).hexdigest())


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    args = cli.parse_args()
    if Path(__file__).resolve().parents[1] in [args.folder.resolve(), *args.folder.resolve().parents]:
        raise SystemExit("Choose a path outside the repository")
    main(args.folder)
