"""
Resize/compress the product images added by this pipeline (files under public/catalog-images that
are not tracked by git yet) to max 1200 px on the long side, JPEG quality 82, and verify every
image referenced by data/store-products.generated.json (Pillow verify + not blank).

Usage: python scripts/optimize_images.py [--prune]
"""
import json
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding="utf-8")


def new_files():
    out = subprocess.run(["git", "ls-files", "--others", "--exclude-standard", "public/catalog-images"],
                         cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout
    return [ROOT / l.strip() for l in out.splitlines() if l.strip()]


def prune():
    """Delete images added by the pipeline that no product references (left over from earlier runs)."""
    products = json.loads((ROOT / "data" / "store-products.generated.json").read_text(encoding="utf-8"))
    used = {(ROOT / "public" / unquote(p["image"]).lstrip("/")).resolve() for p in products if p.get("image")}
    removed = 0
    for f in new_files():
        if f.resolve() not in used and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            f.unlink()
            removed += 1
    print(f"pruned unreferenced new images: {removed}")


def main():
    if "--prune" in sys.argv:
        prune()
    before = after = 0
    changed = 0
    for f in new_files():
        if f.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
            continue
        size0 = f.stat().st_size
        before += size0
        im = Image.open(f)
        im.load()
        if max(im.size) > 1200 or (size0 > 250_000 and f.suffix.lower() in (".jpg", ".jpeg")):
            if im.mode not in ("RGB", "L"):
                bg = Image.new("RGB", im.size, (255, 255, 255))
                bg.paste(im, mask=im.convert("RGBA").split()[3])
                im = bg
            im.thumbnail((1200, 1200), Image.LANCZOS)
            if f.suffix.lower() in (".jpg", ".jpeg"):
                im.convert("RGB").save(f, "JPEG", quality=82, optimize=True)
            else:
                im.save(f, optimize=True)
            changed += 1
        after += f.stat().st_size
    print(f"new image files: {len(new_files())}, resized/recompressed: {changed}, {before/1e6:.1f} MB -> {after/1e6:.1f} MB")

    products = json.loads((ROOT / "data" / "store-products.generated.json").read_text(encoding="utf-8"))
    bad = []
    for p in products:
        if not p.get("image"):
            continue
        fp = ROOT / "public" / unquote(p["image"]).lstrip("/")
        try:
            with Image.open(fp) as im:
                im.verify()
            with Image.open(fp) as im:
                g = im.convert("L")
                g.thumbnail((200, 200))
                st = ImageStat.Stat(g)
                if st.stddev[0] < 4:
                    bad.append((p["sku"], p["image"], "aproape gol"))
        except Exception as e:  # noqa: BLE001
            bad.append((p["sku"], p["image"], str(e)[:80]))
    print(f"verified {sum(1 for p in products if p.get('image'))} product images, problems: {len(bad)}")
    for b in bad[:30]:
        print("  ", b)


if __name__ == "__main__":
    main()
