"""Generate Locast PWA icons (cottage-core daisy on sage) into web/public/.

Usage: python make_icons.py
Outputs: icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
"""

import math
from pathlib import Path

from PIL import Image, ImageDraw

PUBLIC = Path(__file__).parent / "public"
PUBLIC.mkdir(exist_ok=True)

SAGE = (102, 128, 90)      # #66805a
CREAM = (253, 250, 242)    # #fdfaf2
BUTTER = (232, 201, 106)   # #e8c96a
SAGE_DEEP = (80, 101, 72)  # #506548


def daisy(draw: ImageDraw.ImageDraw, cx: float, cy: float, scale: float) -> None:
    """Six cream petals around a butter centre."""
    petal_r = 0.16 * scale
    orbit = 0.21 * scale
    for i in range(6):
        a = math.pi / 2 + i * math.pi / 3
        px, py = cx + orbit * math.cos(a), cy - orbit * math.sin(a)
        draw.ellipse([px - petal_r, py - petal_r, px + petal_r, py + petal_r], fill=CREAM)
    centre_r = 0.13 * scale
    draw.ellipse([cx - centre_r, cy - centre_r, cx + centre_r, cy + centre_r], fill=BUTTER)


def make(size: int, maskable: bool, out: str) -> None:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    if maskable:
        # Full-bleed background; artwork inside the 80% safe zone.
        draw.rectangle([0, 0, size, size], fill=SAGE)
        art_scale = size * 0.58
        stem_end = size * 0.74
    else:
        radius = size * 0.22
        draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=SAGE)
        art_scale = size * 0.70
        stem_end = size * 0.84
    # Stem
    w = max(2, int(size * 0.035))
    cx, cy = size / 2, size * 0.37
    draw.line([cx, cy, cx, stem_end], fill=SAGE_DEEP, width=w)
    # Leaf
    leaf_r = size * 0.10
    lx, ly = cx + size * 0.09, stem_end - size * 0.10
    draw.ellipse([lx - leaf_r, ly - leaf_r * 0.55, lx + leaf_r, ly + leaf_r * 0.55], fill=SAGE_DEEP)
    daisy(draw, cx, cy, art_scale)
    img.save(PUBLIC / out)
    print(f"wrote public/{out} ({size}x{size}{', maskable' if maskable else ''})")


make(192, False, "icon-192.png")
make(512, False, "icon-512.png")
make(512, True, "icon-maskable-512.png")
make(180, True, "apple-touch-icon.png")  # iOS crops its own corners; full-bleed works best
