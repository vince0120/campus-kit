"""Build an original blank glyph pair for the invisible PDF search layer.
Requires fonttools only. No fonts are read from the system or network.
"""
import base64
from io import BytesIO
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

font = FontBuilder(1000, isTTF=True)
font.font.recalcTimestamp = False
font.font["head"].created = font.font["head"].modified = 3850070400
names = [".notdef", "space"]
font.setupGlyphOrder(names)
font.setupCharacterMap({32: "space"})
font.setupGlyf({name: TTGlyphPen(None).glyph() for name in names})
font.setupHorizontalMetrics({name: (1000, 0) for name in names})
font.setupHorizontalHeader(ascent=820, descent=-180)
font.setupNameTable({
    "familyName": "CampusLayer",
    "styleName": "Regular",
    "uniqueFontIdentifier": "CampusLayer-Regular-1",
    "psName": "CampusLayer-Regular",
    "fullName": "CampusLayer Regular",
    "version": "Version 1.0",
    "licenseDescription": "MIT License",
})
font.setupOS2(sTypoAscender=820, sTypoDescender=-180,
              usWinAscent=820, usWinDescent=180, fsType=0)
font.setupPost()
data = BytesIO()
font.save(data)
target = Path(__file__).resolve().parents[1] / "docs/ocr/font.js"
payload = base64.b64encode(data.getvalue()).decode("ascii")
target.write_text("// Generated blank glyphs. See scripts/layer-font.py.\n"
                  + "const ScanFont='" + payload + "';\n", encoding="ascii", newline="\n")
print(len(data.getvalue()), "bytes")
