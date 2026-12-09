"""
Outlines the "tada" wordmark (Bricolage Grotesque 800, opsz 96, -0.05em tracking, with the
font's own kerning) to one SVG path: apps/tv/brand/wordmark.svg. The banner uses the path,
so no device needs the font. Run once after a brand change:

    python3 apps/tv/brand/outline-wordmark.py

Needs fontTools and brotli (pip install fonttools brotli).
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).resolve().parent
FONT = HERE.parent / "src/assets/fonts/bricolage-grotesque-latin-opsz-normal.woff2"
TEXT = "tada"
TRACKING = -0.05  # em, as on the TV and in Brand.dc.html
INK = "#1B2140"

font = instancer.instantiateVariableFont(TTFont(FONT), {"wght": 800, "opsz": 96})
upm = font["head"].unitsPerEm
cmap = font.getBestCmap()
glyphs = font.getGlyphSet()
hmtx = font["hmtx"]


def kerning(left: str, right: str) -> int:
    """x-advance adjustment for a glyph pair from GPOS PairPos (format 1 and 2)."""
    if "GPOS" not in font:
        return 0
    gpos = font["GPOS"].table
    for lookup in gpos.LookupList.Lookup:
        subtables = lookup.SubTable
        if lookup.LookupType == 9:  # extension
            subtables = [s.ExtSubTable for s in subtables]
        for st in subtables:
            if getattr(st, "LookupType", 2) != 2 or left not in st.Coverage.glyphs:
                continue
            if st.Format == 1:
                pset = st.PairSet[st.Coverage.glyphs.index(left)]
                for rec in pset.PairValueRecord:
                    if rec.SecondGlyph == right and rec.Value1 is not None:
                        return getattr(rec.Value1, "XAdvance", 0) or 0
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs.get(left, 0)
                c2 = st.ClassDef2.classDefs.get(right, 0)
                v = st.Class1Record[c1].Class2Record[c2].Value1
                if v is not None and getattr(v, "XAdvance", 0):
                    return v.XAdvance
    return 0


pen = SVGPathPen(glyphs)
x = 0
names = [cmap[ord(c)] for c in TEXT]
for i, name in enumerate(names):
    # Font units are y-up; SVG is y-down: flip around the baseline.
    glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
    x += hmtx[name][0] + TRACKING * upm
    if i + 1 < len(names):
        x += kerning(name, names[i + 1])
x -= TRACKING * upm  # no tracking after the last letter

path = pen.getCommands()
# Tight box: the ink of "tada" (ascender of t/d to the baseline; no descenders).
bp = BoundsPen(glyphs)
x = 0
for i, name in enumerate(names):
    glyphs[name].draw(TransformPen(bp, (1, 0, 0, -1, x, 0)))
    x += hmtx[name][0] + TRACKING * upm + (kerning(name, names[i + 1]) if i + 1 < len(names) else 0)
xmin, ymin, xmax, ymax = bp.bounds
w, h = xmax - xmin, ymax - ymin
svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{xmin:.0f} {ymin:.0f} {w:.0f} {h:.0f}" '
    f'width="{w:.0f}" height="{h:.0f}">\n'
    f"  <!-- \"tada\" in Bricolage Grotesque 800, outlined by outline-wordmark.py -->\n"
    f'  <path fill="{INK}" d="{path}"/>\n</svg>\n'
)
(HERE / "wordmark.svg").write_text(svg)
print(f"wrote apps/tv/brand/wordmark.svg ({w:.0f}×{h:.0f} units, kerning t-a {kerning(names[0], names[1])})")
