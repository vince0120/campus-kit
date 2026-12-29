"""Decode the demo PDF independently using PyMuPDF, NumPy and zxing-cpp."""
from pathlib import Path
import subprocess
import tempfile

import numpy as np
import pymupdf
import zxingcpp

URL = "https://vince0120.github.io/campus-kit/poster/"


def check(folder, width, name, count, expected):
    with pymupdf.open(folder / f"{width}-{name}.pdf") as doc:
        assert len(doc) == count
        for zoom in (1.5, 2, 3):
            found = []
            for page in doc:
                bitmap = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), colorspace=pymupdf.csGRAY)
                gray = np.frombuffer(bitmap.samples, np.uint8).reshape(bitmap.height, bitmap.width)
                hits = zxingcpp.read_barcodes(gray, formats=zxingcpp.BarcodeFormat.QRCode)
                for hit in hits:
                    assert hit.text == URL
                    found.append(page.number + 1)
            assert found == expected, (width, name, zoom, found)
        print(width, name, count, "sheets, decoded on", expected)


with tempfile.TemporaryDirectory() as name:
    root = Path(name)
    script = Path(__file__).with_name("eval-poster-qr.cjs")
    subprocess.run(["node", str(script), str(root)], check=True)
    for width in (1366, 320):
        check(root, width, "original", 4, [])
        check(root, width, "protected", 4, [4])
        check(root, width, "raster", 4, [4])
        check(root, width, "repair", 1, [1])
        check(root, width, "map", 1, [])
