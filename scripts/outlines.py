"""Build the selectable WOFF2 lettering from the SVG outlines."""

from pathlib import Path

from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "fonts"
OUTPUT.mkdir(exist_ok=True)


class Face:
    def __init__(self, name, units=1000):
        self.units = units
        self.ascent = round(0.85 * units)
        self.name = name
        self.paths = {}
        self.advance = {}
        self.cp = {}
        self.paint = {}
        self.paths[".notdef"] = TTGlyphPen(None).glyph()
        self.advance[".notdef"] = (units, 0)

    def char(self, c, w, path, h=140, *, em=None):
        """Convert a glyph from the SVG design grid to font units."""
        pen = TTGlyphPen(None)
        em = em or h
        trans = TransformPen(
            Cu2QuPen(pen, 1.1), (self.units / em, 0, 0, -self.units / h, 0, self.ascent)
        )
        parse_path(path, trans)
        g = pen.glyph()
        g.recalcBounds(None)
        name = f"uni{ord(c):04X}"
        self.paths[name] = g
        self.advance[name] = (round(self.units * w / em), g.xMin)
        self.cp[ord(c)] = name

    def shifted(self, offsets):
        """Optical offsets in font units, sharing the original ink and advances."""
        variant = Face(self.name, self.units)
        for char, (dx, dy) in offsets.items():
            name = self.cp[ord(char)]
            pen = TTGlyphPen(self.paths)
            pen.addComponent(name, (1, 0, 0, 1, dx, dy))
            variant.paths[name] = pen.glyph()
            advance, left = self.advance[name]
            variant.advance[name] = (advance, left + dx)
            variant.cp[ord(char)] = name
        return variant

    def save(self, fill=None, color=None, *, alternate=None, kern=None):
        # COLR v0 keeps a single selectable character. An uncoloured
        # layer inherits the CSS text colour, including during selection.
        if fill:
            for name in self.cp.values():
                self.paint[name] = [("edge", self, None), ("fill", fill, color)]

        palette, layers = [], {}
        for name, paints in self.paint.items():
            layers[name] = []
            for label, source, rgb in paints:
                layer = name + "." + label
                self.paths[layer] = source.paths[name]
                self.advance[layer] = source.advance[name]
                if rgb is not None and rgb not in palette:
                    palette.append(rgb)
                index = 0xFFFF if rgb is None else palette.index(rgb)
                layers[name].append((layer, index))
        # Small type needs fractional horizontal positioning. Keep both
        # designs in one font, but let the browser shape each as plain ink.
        if alternate:
            for name in alternate.cp.values():
                self.paths[name + ".ss01"] = alternate.paths[name]
                self.advance[name + ".ss01"] = alternate.advance[name]
        fb = FontBuilder(self.units, isTTF=True)
        fb.setupGlyphOrder(list(self.paths))
        fb.setupCharacterMap(self.cp)
        fb.setupGlyf(self.paths)
        fb.setupHorizontalMetrics(self.advance)
        fb.setupHorizontalHeader(ascent=self.ascent, descent=self.ascent - self.units)
        name = "Kamiyama " + self.name.title()
        fb.setupNameTable(
            {
                "familyName": name,
                "styleName": "Regular",
                "uniqueFontIdentifier": name,
                "fullName": name,
                "psName": name.replace(" ", ""),
                "version": "Version 1.0",
            }
        )
        fb.setupOS2(
            sTypoAscender=self.ascent,
            sTypoDescender=self.ascent - self.units,
            sTypoLineGap=0,
            usWinAscent=round(self.units * 0.9),
            usWinDescent=round(self.units * 0.2),
            fsSelection=0xC0,
            version=4,
        )
        fb.setupPost()
        features = []
        if alternate:
            substitutions = " ".join(
                f"sub {name} by {name}.ss01;" for name in alternate.cp.values()
            )
            features.append("feature ss01 { " + substitutions + " } ss01;")
        if kern:
            pairs = " ".join(
                f"pos {self.cp[ord(left)]} {self.cp[ord(right)]} {value};"
                for (left, right), value in kern.items()
            )
            features.append("feature kern { " + pairs + " } kern;")
        if features:
            addOpenTypeFeaturesFromString(fb.font, "\n".join(features))
        if layers:
            fb.font["COLR"] = buildCOLR(
                layers, version=0, glyphMap=fb.font.getReverseGlyphMap()
            )
            # CPAL stores RGBA. Opaque inks can omit the alpha byte.
            swatches = [
                tuple(c / 255 for c in (ink if len(ink) == 4 else (*ink, 255)))
                for ink in palette
            ]
            fb.font["CPAL"] = buildCPAL([swatches])
        fb.font.flavor = "woff2"
        fb.font.recalcTimestamp = False
        fb.font["head"].created = fb.font["head"].modified = 3800000000
        fb.save(OUTPUT / (self.name + ".woff2"))
        print(self.name, len(self.cp), flush=True)
