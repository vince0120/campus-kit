"""Verify fixed npm tarballs, keep bundled license notices and skip all npm hooks."""
from pathlib import Path
import base64
import hashlib
import io
import re
import sys
import tarfile
import urllib.request

DEST = Path(__file__).resolve().parents[1] / "docs" / "handout" / "vendor"
# Versions resolved in pdf-lib's shipped yarn.lock, including the nested pako copy.
PACKAGES = [
    ("pdf-lib", "1.17.1", "V/mpyJAoTsN4cnP31vc0wfNA1+p20evqqnap0KLoRUN0Yk/p3wN52DOEsL4oBFcLdb76hlpKPtzJIgo67j/XLw==", ["LICENSE.md"]),
    ("@pdf-lib/upng", "1.0.1", "dQK2FUMQtowVP00mtIksrlZhdFXQZPC+taih1q4CvPZ5vqdxR/LKBaFg0oAfzd1GlHZXXSPdQfzQnt+ViGvEIQ==", ["LICENSE"]),
    ("@pdf-lib/standard-fonts", "1.0.0", "hU30BK9IUN/su0Mn9VdlVKsWBS6GyhVfqjwl1FjZN4TxP6cCw0jP2w7V3Hf5uX7M0AZJ16vey9yE0ny7Sa59ZA==", ["LICENSE.md"]),
    ("pako", "1.0.11", "4hLB8Py4zZce5s4yd9XzopqwVv/yGNhV1Bl8NTmCq1763HeK2+EwVTv+leGeL13Dnh2wfbqowVPXCIO0z4taYw==", ["LICENSE"]),
    ("pako", "1.0.10", "0DTvPVU3ed8+HNXOu5Bs+o//Mbdj9VNQMUOe9oKCwh8l0GNwpTDMKCWbRjgtD291AWnkAgkqA/LOnQS8AmS1tw==", ["LICENSE"]),
    ("tslib", "1.11.1", "aZW88SY8kQbU7gpV19lN24LtXh/yD4ZZg6qieAJDDg+YBsJcSmLGK9QpnUjAKVG/xefmvJGd1WUmfpT/g6AJGA==", ["CopyrightNotice.txt", "LICENSE.txt"]),
]


def main():
    notices = []
    bundle = None
    for name, version, integrity, files in PACKAGES:
        archive = name.split("/")[-1] + "-" + version + ".tgz"
        if len(sys.argv) > 1:
            raw = (Path(sys.argv[1]) / archive).read_bytes()
        else:
            url = f"https://registry.npmjs.org/{name}/-/{archive}"
            with urllib.request.urlopen(url, timeout=50) as response:
                raw = response.read()
        if base64.b64encode(hashlib.sha512(raw).digest()).decode() != integrity:
            raise ValueError(f"{archive} did not match the pinned npm integrity")
        with tarfile.open(mode="r:gz", fileobj=io.BytesIO(raw)) as package:
            def read(file):
                return package.extractfile("package/" + file).read().decode("utf-8-sig")

            notices.append(name + " " + version)
            notices.extend(read(file) for file in files)
            if name == "pdf-lib":
                bundle = read("dist/pdf-lib.min.js").split("//# sourceMappingURL=")[0].strip()
            if name == "pako":
                header = read("lib/zlib/deflate.js").split("var utils")[0]
                notices.append(header[header.index("// (C)"):])
    plain = "\n\n".join(notices)
    plain = "\n".join(line.rstrip() for line in re.split(r"\r*\n", plain)).strip() + "\n"
    if not bundle or "</script" in plain.lower():
        raise ValueError("Check distribution and notice structure")
    DEST.mkdir(exist_ok=True, parents=True)
    (DEST / "LICENSES.txt").write_bytes(plain.encode())
    prelude = "// Generated via scripts/vendor-handout.py. Upstream source-map link removed.\n"
    output = prelude + "".join(("// " + line).rstrip() + "\n" for line in plain.splitlines()) + bundle + "\n"
    (DEST / "pdf-lib.js").write_bytes(output.encode())
    print("Verified", len(PACKAGES), "tarballs,", len(output.encode()), "bundle bytes")


if __name__ == "__main__":
    main()
