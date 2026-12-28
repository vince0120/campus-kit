"""Pack local Tesseract WASM, upstream fast language files and notices.

Run with Python 3.10+ (standard library). Optional --cache reads previously
downloaded files with the keys below as file names. Every input is verified.
Only the two listed runtime files are read from the tarball.
"""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import tarfile
import urllib.request
import zlib

OUT = Path(__file__).resolve().parents[1] / "docs/ocr/vendor"
CORE = "https://registry.npmjs.org/tesseract.js-core/-/tesseract.js-core-7.0.0.tgz"
INTEGRITY = "sha512-WnNH518NzmbSq9zgTPeoF8c+xmilS8rFIl1YKbk/ptuuc7p6cLNELNuPAzcmsYw450ca6bLa8j3t0VAtq435Vw=="
CORE_REF = "acffef2b66eb44a31df297e11d905f4b39001068"
PINS = {
    "giflib.license": [
        "https://raw.githubusercontent.com/mirrorer/giflib/fa37672085ce4b3d62c51627ab3c8cf2dda8009a/COPYING",
        "0c9b7990ecdca88b676db232c226548ac408b279f550d424d996f0d83591dd8e"
    ],
    "leptonica.license": [
        "https://raw.githubusercontent.com/DanBloomberg/leptonica/4af068b56a9674da915debea4ed7e1b9885b17e8/leptonica-license.txt",
        "87829abb5bbb00b55a107365da89e9a33f86c4250169e5a1e5588505be7d5806"
    ],
    "libjpeg.license": [
        "https://raw.githubusercontent.com/LuaDist/libjpeg/6c0fcb8ddee365e7abc4d332662b06900612e923/README",
        "c791da525733040e622ed257c7b096b8f5191b332604ead0c6bc2b54cbd8e0d1"
    ],
    "libpng.license": [
        "https://raw.githubusercontent.com/glennrp/libpng/a37d4836519517bdce6cb9d956092321eca3e73b/LICENSE",
        "33ba4e187d8b0c8d7ab2bc2e522bb095219e03089e9aa0122b4fb9eb2b7de82b"
    ],
    "libtiff.license": [
        "https://raw.githubusercontent.com/libsdl-org/libtiff/b51bb157123264e26d34c09cc673d213aea61fc7/COPYRIGHT",
        "fbd6fed7938541d2c809c0826225fc85e551fdbfa8732b10f0c87e0847acafd7"
    ],
    "libwebp.license": [
        "https://raw.githubusercontent.com/webmproject/libwebp/20ef03ee351d4ff03fc5ff3ec4804a879d1b9d5c/COPYING",
        "5aec868f669e384a22372a4e8a1a6cd7d44c64cd451f960ca69cc170d1e13acf"
    ],
    "openlibm.license": [
        "https://raw.githubusercontent.com/JuliaMath/openlibm/ae2d91698508701c83cab83714d42a1146dccf85/LICENSE.md",
        "b1843fbf5b03f519a5f0a44fce751bdd1022ae7148614923f9d6293e17a18b17"
    ],
    "tesseract.license": [
        "https://raw.githubusercontent.com/Balearica/tesseract/2a9c1c49c360462733c386d2a44fcd22c4e21411/LICENSE",
        "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30"
    ],
    "fastLICENSE": [
        "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/87416418657359cb625c412a48b6e1d6d41c29bd/LICENSE",
        "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30"
    ],
    "fastchi_sim.traineddata": [
        "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/87416418657359cb625c412a48b6e1d6d41c29bd/chi_sim.traineddata",
        "a5fcb6f0db1e1d6d8522f39db4e848f05984669172e584e8d76b6b3141e1f730"
    ],
    "fasteng.traineddata": [
        "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/87416418657359cb625c412a48b6e1d6d41c29bd/eng.traineddata",
        "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2"
    ],
    "emscripten.license": [
        "https://raw.githubusercontent.com/emscripten-core/emscripten/4.0.15/LICENSE",
        "620a78084fc7ca97c0b5dea9abf891f3ffcadfdbf305276f099c9c4e12fc1d86"
    ],
    "webp.patents": [
        "https://raw.githubusercontent.com/webmproject/libwebp/20ef03ee351d4ff03fc5ff3ec4804a879d1b9d5c/PATENTS",
        "cc3273e0694ea5896145e0677699b53471b03ea43021ddc50e7923fbb9f5023c"
    ],
    "zlib.README": [
        "https://raw.githubusercontent.com/madler/zlib/21767c654d31d2dccdde4330529775c6c5fd5389/README",
        "fc2c3368901700f0acdeb1d8afeaca5923296768ec6824ecdf627aac396001fd"
    ]
}


def get(url, path, limit):
    if path is not None and path.is_file():
        data = path.read_bytes()
    else:
        with urllib.request.urlopen(url, timeout=90) as stream:
            data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError("File too large")
    return data


def encode(data):
    return base64.b64encode(zlib.compress(data, 9)).decode("ascii")


def build(folder=None):
    def local(name):
        return folder / name if folder else None

    bundle = get(CORE, local("tesseract.js-core.tgz"), 24000000)
    if "sha512-" + base64.b64encode(hashlib.sha512(bundle).digest()).decode() != INTEGRITY:
        raise ValueError("npm integrity check failed")
    with tarfile.open(fileobj=io.BytesIO(bundle), mode="r:gz") as pkg:
        def member(name):
            return pkg.extractfile("package/" + name).read()

        code = member("tesseract-core-simd-lstm.js")
        wasm = member("tesseract-core-simd-lstm.wasm")
        license_text = member("LICENSE").decode()
    entries = {}
    for name, (url, digest) in PINS.items():
        data = get(url, local(name), 8000000)
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Digest mismatch for " + name)
        entries[name] = data
    notices = [
        "CampusKit Scan Finder | upstream components and notices",
        "tesseract.js-core 7.0.0 | Apache-2.0 | " + CORE,
        "https://github.com/naptha/tesseract.js-core/tree/" + CORE_REF,
        "WebAssembly and JavaScript glue packed without upstream modifications.",
        "Simplified Chinese and English integer language models from tesseract-ocr/tessdata_fast (Apache-2.0).",
        "This software is based in part on the work of the Independent JPEG Group.",
        "Tesseract, its image libraries and Emscripten runtime notices follow.",
        "",
        license_text.strip(),
    ]
    payload = {"js": encode(code), "wasm": encode(wasm)}
    for name, data in entries.items():
        notices += ["", "===== " + name + " =====", PINS[name][0]]
        if name.endswith(".traineddata"):
            payload[name[4:-12]] = encode(data)
            notices.append("SHA-256 " + PINS[name][1])
        else:
            body = data.decode()
            if body.strip() == license_text.strip():
                notices.append("Apache-2.0. Full text above.")
            else:
                notices.append(body.strip())
    if set(payload) != {"js", "wasm", "chi_sim", "eng"}:
        raise ValueError("Language pack is incomplete")
    notice = "\n".join(line.rstrip() for line in "\n".join(notices).splitlines()) + "\n"
    payload["notice"] = notice
    raw = json.dumps(payload, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")
    OUT.mkdir(exist_ok=True, parents=True)
    (OUT / "LICENSES.txt").write_text(notice, encoding="utf8", newline="\n")
    target = OUT / "tess.js"
    target.write_text("// Generated by scripts/vendor-ocr.py. Licenses in ScanPack.notice.\n"
                      + "const ScanPack=" + raw + ";\n", encoding="ascii", newline="\n")
    print(target.name, target.stat().st_size, "bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path)
    build(parser.parse_args().cache)
