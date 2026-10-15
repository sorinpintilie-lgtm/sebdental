"""
Contact sheets for visual spot-checking of product images:
data/image_check/contact_sheet_<category>_<n>.jpg - 8 x 6 grid, SKU + image source under each thumbnail.
Every product with an image appears on exactly one sheet.
Usage: python scripts/make_contact_sheets.py
"""
import json
import re
import sys
import unicodedata
from pathlib import Path
from urllib.parse import unquote

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "image_check"
COLS, ROWS, TW, TH = 8, 6, 170, 210


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("contact_sheet_*.jpg"):
        f.unlink()
    products = json.loads((ROOT / "data" / "store-products.generated.json").read_text(encoding="utf-8"))
    try:
        font = ImageFont.truetype("arial.ttf", 11)
    except OSError:
        font = ImageFont.load_default()
    by_cat = {}
    for p in products:
        if p.get("image"):
            by_cat.setdefault(p["category"], []).append(p)
    n_sheets = 0
    for cat, items in sorted(by_cat.items()):
        items.sort(key=lambda p: (p["brand"], p["sku"]))
        per = COLS * ROWS
        for k in range(0, len(items), per):
            chunk = items[k:k + per]
            sheet = Image.new("RGB", (COLS * TW, ROWS * TH + 24), "white")
            d = ImageDraw.Draw(sheet)
            d.text((6, 4), f"{cat} – {k // per + 1}/{(len(items) - 1) // per + 1}", fill="black", font=font)
            for i, p in enumerate(chunk):
                x, y = (i % COLS) * TW, (i // COLS) * TH + 24
                try:
                    im = Image.open(ROOT / "public" / unquote(p["image"]).lstrip("/")).convert("RGB")
                    im.thumbnail((TW - 12, TH - 44))
                    sheet.paste(im, (x + (TW - im.width) // 2, y + 4))
                except Exception as e:  # noqa: BLE001
                    d.text((x + 6, y + 60), f"EROARE {e}"[:30], fill="red", font=font)
                d.rectangle([x, y, x + TW - 1, y + TH - 1], outline=(220, 220, 220))
                d.text((x + 4, y + TH - 38), f"{p['brand'][:7]} {p['sku']}", fill="black", font=font)
                src = (p.get("imageSource") or "").split(":")[0]
                d.text((x + 4, y + TH - 22), src[:28], fill=(90, 90, 90), font=font)
            sheet.save(OUT / f"contact_sheet_{slug(cat)}_{k // per + 1:02d}.jpg", "JPEG", quality=70)
            n_sheets += 1
    print("sheets:", n_sheets)


if __name__ == "__main__":
    main()
