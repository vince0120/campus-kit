"""Build the pinned, offline HiGHS bundle. Pass a local npm .tgz as an optional argument."""
import base64
import hashlib
import io
from pathlib import Path
import sys
import tarfile
from urllib.request import urlopen

VERSION = "1.16.1"
URL = f"https://registry.npmjs.org/highs/-/highs-{VERSION}.tgz"
SHA512 = "MNe2whLyIZ2RQNKmnnZ+8tpBRTudP3oYExR5cGMkeSzYlwqrmeRWCNaPEaT7JalnUGHpnu+I17EJRP6BvqJgpw=="
TARGET = Path(__file__).resolve().parents[1] / "docs" / "swap" / "vendor"


def main():
    if len(sys.argv) == 2:
        raw = Path(sys.argv[1]).read_bytes()
    else:
        with urlopen(URL, timeout=90) as response:
            raw = response.read(20 * 1024 * 1024)
    if base64.b64encode(hashlib.sha512(raw).digest()).decode() != SHA512:
        raise ValueError("unexpected highs archive")
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as tar:
        license_text = tar.extractfile("package/LICENSE").read().decode().strip()
        runtime = tar.extractfile("package/build/highs.js").read().decode()
        wasm = tar.extractfile("package/build/highs.wasm").read()
    notice = (f"HiGHS and highs-js {VERSION}\nhttps://github.com/ERGO-Code/highs-js\n"
              f"https://github.com/ERGO-Code/HiGHS\n{URL}\nsha512-{SHA512}\n\n{license_text}\n")
    if "*/" in notice or "</script" in runtime.lower() or wasm[:4] != b"\0asm":
        raise ValueError("unexpected runtime")
    # Keep the factory independent of CommonJS/AMD. The app copies only trusted
    # function sources into its worker, passing the binary separately as data.
    bundle = ("/*\n" + notice + "*/\nfunction localHighsFactory(){\n"
              "const module=undefined,exports=undefined,define=undefined;\n"
              + runtime.strip() + "\nreturn Module;\n}\n"
              "const SwapWasm='" + base64.b64encode(wasm).decode() + "';\n"
              "if(typeof module!=='undefined')module.exports={localHighsFactory,SwapWasm};\n")
    TARGET.mkdir(parents=True, exist_ok=True)
    (TARGET / "LICENSES.txt").write_bytes(notice.encode())
    (TARGET / "highs.js").write_bytes(bundle.encode())


if __name__ == "__main__":
    main()
