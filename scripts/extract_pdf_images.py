"""
Crop product photos out of the acurata catalog PDFs for codes that have no other exact image.

A photo is used for a code only when the code is printed directly under it:
  - list pages: exactly one full code line sits right under the photo (catalog_lib.acurata_list_images);
  - matrix pages (diamonds, CABINET): the photo sits on top of a column whose shape number and
    ISO size are printed directly under it; the coloured grit dots of that column select the grit
    variants that share this column (same shape + size, only the colour ring differs).
Embedded images below 200 px native resolution are ignored (too small to be useful).
Every crop is rendered on white, trimmed, checked for blank/near-blank content, resized to max
1200 px and saved as JPEG q82 under public/catalog-images/pdf/.

Output: scripts/pdf_image_map.json  {"ACURATA|<norm code>": {"file", "pdf", "page"}}
Usage : python scripts/extract_pdf_images.py
"""
import io
import json
import sys
from pathlib import Path

import fitz
from PIL import Image, ImageChops, ImageStat

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog_lib as L  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
ROOT = L.ROOT
OUT_DIR = ROOT / "public" / "catalog-images" / "pdf"
MAP = ROOT / "scripts" / "pdf_image_map.json"
PDFS = [p for p in L.ACURATA_PDFS if "Praxiskatalog" not in p]  # Praxiskatalog == CABINET


def raw_image(doc, page_no, bbox):
    """The embedded image placed at bbox (no overlapping page text), composited on white."""
    page = doc[page_no - 1]
    r = fitz.Rect(bbox)
    best = None
    for im in page.get_image_info(xrefs=True):
        ir = fitz.Rect(im["bbox"])
        if im.get("xref") and abs(ir.x0 - r.x0) < 1 and abs(ir.y0 - r.y0) < 1 and abs(ir.x1 - r.x1) < 1:
            best = im
            break
    if not best:
        return None
    xref = best["xref"]
    info = doc.extract_image(xref)
    pix = fitz.Pixmap(doc, xref)
    if pix.n - pix.alpha >= 4:
        pix = fitz.Pixmap(fitz.csRGB, pix)
    if info.get("smask"):
        try:
            mask = fitz.Pixmap(doc, info["smask"])
            pix = fitz.Pixmap(pix, mask)
        except Exception:
            pass
    mode = "RGBA" if pix.alpha else "RGB"
    img = Image.frombytes(mode, (pix.width, pix.height), pix.samples)
    if mode == "RGBA":
        bgw = Image.new("RGB", img.size, (255, 255, 255))
        bgw.paste(img, mask=img.split()[3])
        img = bgw
    # respect the placement orientation (rotated placements)
    t = best.get("transform")
    if t and abs(t[1]) > abs(t[0]):
        img = img.rotate(90 if t[1] > 0 else -90, expand=True)
    return img


def render(doc, page_no, bbox):
    img = raw_image(doc, page_no, bbox)
    if img is None:
        page = doc[page_no - 1]
        r = fitz.Rect(bbox)
        zoom = min(max(420 / max(r.width, r.height), 2.0), 8.0)
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), clip=r, alpha=False)
        img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
    else:
        img = img.convert("RGB")
        if max(img.size) < 400:  # upscale small catalog photos (at most 2x) for the 400 px minimum
            f = min(2.0, 400 / max(img.size))
            img = img.resize((round(img.width * f), round(img.height * f)), Image.LANCZOS)
    bg = Image.new("RGB", img.size, (255, 255, 255))
    diff = ImageChops.difference(img, bg).convert("L").point(lambda v: 255 if v > 18 else 0)
    box = diff.getbbox()
    if not box:
        return None, "gol"
    img = img.crop(box)
    st = ImageStat.Stat(img.convert("L"))
    nonwhite = sum(1 for v in img.convert("L").getdata() if v < 235) / (img.width * img.height)
    if st.stddev[0] < 8 or nonwhite < 0.03:
        return None, "aproape gol"
    if max(img.size) < 200:
        return None, "prea mic"
    img.thumbnail((1200, 1200))
    # pad to a white margin
    pad = Image.new("RGB", (img.width + 24, img.height + 24), (255, 255, 255))
    pad.paste(img, (12, 12))
    return pad, None


def ring_grit(img):
    """Grit code of the colour ring visible on a diamond photo (yellow 504, red 514, blue 524, green 534)."""
    import colorsys
    small = img.convert("RGB").copy()
    small.thumbnail((200, 200))
    counts = {"504": 0, "514": 0, "524": 0, "534": 0}
    px = list(small.getdata())
    for r, g, b in px:
        h, sat, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if sat < 0.5 or v < 0.35:
            continue
        h *= 360
        if h <= 12 or h >= 345:
            counts["514"] += 1
        elif 42 <= h <= 60:
            counts["504"] += 1
        elif 95 <= h <= 165:
            counts["534"] += 1
        elif 185 <= h <= 215:
            counts["524"] += 1
    best = max(counts, key=counts.get)
    return best if counts[best] >= max(6, 0.002 * len(px)) else None


def main():
    xl = L.load_xlsx()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    result, rejected = {}, {}
    for pdf in PDFS:
        doc = fitz.open(str(L.resolve_path(pdf)))
        jobs = {}
        for code, (page, bbox) in L.acurata_list_images(pdf).items():
            jobs.setdefault(code, (page, bbox))
        matrix_cols = {}
        for code, info in L.extract_acurata_matrix(pdf).items():
            if info.get("img_bbox") and code not in jobs:
                jobs[code] = (info["page"], info["img_bbox"])
                matrix_cols.setdefault((info["page"], tuple(round(v, 1) for v in info["img_bbox"])), []).append(code)
        rendered = {}
        for code, (page, bbox) in jobs.items():
            key = (page, tuple(round(v, 1) for v in bbox))
            if key not in rendered:
                img, why = render(doc, page, bbox)
                fname = None
                if img is not None:
                    fname = f"acurata-p{page}-{int(bbox[0])}-{int(bbox[1])}-" + L.safe_image_name(code, ".jpg").replace(".jpg", "") + ".jpg"
                    fname = L.safe_image_name(Path(L.safe_image_name(pdf, "")).stem[:12] + "-" + fname.rsplit(".", 1)[0], ".jpg")
                    img.save(OUT_DIR / fname, "JPEG", quality=82, optimize=True)
                rendered[key] = (fname, why)
            fname, why = rendered[key]
            n = L.norm(code)
            col = matrix_cols.get(key)
            if fname and col:
                # matrix column: the photo shows ONE grit (its colour ring); use it only for that grit
                ring = ring_grit(Image.open(OUT_DIR / fname))
                grit = code.split()[3]
                ok = (ring == grit) or (ring is None and (grit == "524" or len(col) == 1))
                if not ok:
                    rejected.setdefault(f"ACURATA|{n}", {"pdf": pdf, "page": page,
                                        "reason": f"fotografia coloanei arată inelul {ring or 'fără inel'}, nu granulația {grit}"})
                    continue
            if fname:
                result.setdefault(f"ACURATA|{n}", {"file": f"public/catalog-images/pdf/{fname}", "pdf": pdf, "page": page})
            else:
                rejected.setdefault(f"ACURATA|{n}", {"pdf": pdf, "page": page, "reason": why})
        print(pdf, "codes with photo:", sum(1 for k, v in result.items() if v["pdf"] == pdf))
    used = {Path(v["file"]).name for v in result.values()}
    for f in OUT_DIR.glob("*.jpg"):
        if f.name not in used:
            f.unlink()  # photo whose column grit did not match any code
    MAP.write_text(json.dumps({"images": result, "rejected": rejected}, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    size = sum(f.stat().st_size for f in OUT_DIR.glob("*.jpg"))
    print(f"total codes: {len(result)}, files: {len(list(OUT_DIR.glob('*.jpg')))}, {size/1e6:.1f} MB, rejected: {len(rejected)}")


if __name__ == "__main__":
    main()
