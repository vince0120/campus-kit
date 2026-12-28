"""Rebuild the offline SQLite runtime for Flashcard Pack. Optional local tarball argument."""
import base64
import hashlib
import io
from pathlib import Path
import sys
import tarfile
from urllib.request import urlopen


VERSION = "1.17.0"
URL = f"https://registry.npmjs.org/sql.js/-/sql.js-{VERSION}.tgz"
SHA512 = "HNdo5+2eSTEm7iLcfXUd2mjZX3Oe+5mJ0uDgIpirS7gSLHhZIw9kWDWxNcDVeFGEIBxJlkgo525g0CZJoH8GgA=="
TARGET = Path(__file__).resolve().parents[1] / "docs" / "stack" / "vendor"


def main():
    if len(sys.argv) == 2:
        raw = Path(sys.argv[1]).read_bytes()
    else:
        with urlopen(URL, timeout=90) as response:
            raw = response.read(50 * 1024 * 1024)
    if base64.b64encode(hashlib.sha512(raw).digest()).decode() != SHA512:
        raise ValueError("unexpected sql.js archive")
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as tar:
        license_text = tar.extractfile("package/LICENSE").read().decode().strip()
        runtime = tar.extractfile("package/dist/sql-wasm-inline.js").read()
    notice = (f"sql.js {VERSION}\nhttps://github.com/sql-js/sql.js\n{URL}\n"
              f"sha512-{SHA512}\nSQLite is in the public domain (https://sqlite.org/copyright.html).\n\n"
              f"{license_text}\n")
    if "*/" in notice or b"</script" in runtime.lower():
        raise ValueError("not safe to embed")
    TARGET.mkdir(parents=True, exist_ok=True)
    (TARGET / "LICENSES.txt").write_bytes(notice.encode())
    (TARGET / "sql.js").write_bytes(("/*\n" + notice + "*/\n").encode() + runtime.rstrip() + b"\n")


if __name__ == "__main__":
    main()
