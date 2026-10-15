"""
Shared helpers for the sebdental catalog pipeline.

- Product-code extraction from every catalog PDF in the repo (acurata catalogs,
  acurata CAD/CAM "Kompatibel zu" flyers, the EDENTA laboratory catalog).
- ACURATA 2026.xlsx loader (descriptions + PRET RON prices).
- Local image index (IMAGESS/, prod/, catalog-images/, public/catalog-images/).

All functions are deterministic and read-only with respect to the repo.
"""
from __future__ import annotations

import json
import os
import re
from collections import OrderedDict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# ---------------------------------------------------------------------------
# Catalog sources
# ---------------------------------------------------------------------------
ACURATA_PDFS = [
    "CABINET (3).pdf",
    "LABORATOR (2).pdf",
    "CHIRURGIE.pdf",
    "catalog1.pdf",
    "Kompatibel zu Amann Girrbach.pdf",
    "Kompatibel zu IVOCLAR.pdf",
    "Kompatibel zu Ivoclar &amp; Wieland.pdf",
    "Kompatibel zu Roland.pdf",
    "Kompatibel zu Sirona.pdf",
    "Kompatibel zu VHF-V4.pdf",
    "Kompatibel zu VHF-V5.pdf",
    "Kompatibel zu imes-icore, Schütz &amp; Kulzer 3mm.pdf",
    "public/Praxiskatalog.pdf",  # identical content to CABINET (3).pdf
]
EDENTA_PDF = "public/EDENTA LABORATOR_230822_140644.pdf"
XLSX = "ACURATA 2026.xlsx"

# Machine systems the CAD/CAM flyers are compatible with
FLYER_SYSTEM = {
    "catalog1.pdf": "Yenadent / Degos",
    "Kompatibel zu Amann Girrbach.pdf": "Amann Girrbach",
    "Kompatibel zu IVOCLAR.pdf": "Ivoclar",
    "Kompatibel zu Ivoclar &amp; Wieland.pdf": "Ivoclar / Wieland",
    "Kompatibel zu Roland.pdf": "Roland",
    "Kompatibel zu Sirona.pdf": "Sirona",
    "Kompatibel zu VHF-V4.pdf": "VHF (V4)",
    "Kompatibel zu VHF-V5.pdf": "VHF (V5)",
    "Kompatibel zu imes-icore, Schütz &amp; Kulzer 3mm.pdf": "imes-icore / Schütz / Kulzer",
}

# ISO 6360 material groups and shank/type codes that occur in real acurata codes.
VALID_MATERIAL = re.compile(r"^(0[1-3]\d|3[0-4]\d|5[0-5]\d|6[0-9]\d|8[0-9]\d)$")
VALID_SHANK = {
    "000", "103", "104", "105", "106", "123", "124", "204", "205", "206", "207",
    "300", "313", "314", "315", "316", "317", "334", "335", "336", "337", "338",
    "339", "340", "342", "343", "344", "347", "350", "357", "400", "448", "600",
    "640", "648", "650", "653", "657", "900",
}


def norm(code) -> str:
    """Comparison key: remove spaces/dots/dashes, uppercase."""
    return re.sub(r"[\s\-. ]", "", str(code or "")).upper()


def norm_excel(code) -> str:
    code = str(code or "").strip()
    if code[:1] in ("A", "a"):
        code = code[1:]
    return norm(code)


def sku_from_excel(code: str) -> str:
    code = str(code).strip()
    if code[:1] in ("A", "a"):
        code = code[1:]
    return " ".join(p for p in re.split(r"[.\-]", code) if p)


# ---------------------------------------------------------------------------
# PDF extraction
# ---------------------------------------------------------------------------
_SP = r"[  ]+"
P5 = re.compile(
    r"(?<![\w.,])(\d{3})" + _SP + r"(\d{3})" + _SP + r"(\d{3}[A-Z]{0,2}|[A-Z]\d{3}|[A-Z0-9]{2,4})" + _SP
    + r"([0-9A-Z]{2,3})" + _SP + r"([0-9A-Z]{3})(?![\w,])"
)
P4 = re.compile(r"(?<![\w.,])(330)" + _SP + r"(000)" + _SP + r"(\d{3})" + _SP + r"(\d{3})(?![\w,])")
PALPHA = re.compile(r"\b([VW]\d) (\dR\d) (U\d{2})\b")


def resolve_path(path) -> Path:
    """Resolve a repo path whose on-disk name may be NFD-normalized (e.g. 'Schütz')."""
    import unicodedata
    p = ROOT / path
    if p.exists():
        return p
    parent = p.parent
    want = unicodedata.normalize("NFC", p.name)
    for f in os.listdir(parent):
        if unicodedata.normalize("NFC", f) == want:
            return parent / f
    raise FileNotFoundError(path)


def _open_pdf(path):
    import fitz  # PyMuPDF
    return fitz.open(str(resolve_path(path)))


def extract_acurata_codes(pdf: str, xlsx_norms: set[str] | None = None) -> "OrderedDict[str, dict]":
    """Return OrderedDict sku -> {page} for all product codes printed in an acurata PDF.

    Codes are 5-group ISO-like codes ("806 314 250 534 018"), CAD/CAM alpha codes
    ("W4 2R0 U07") and the 4-group adapter code "330 000 300 023".
    A 5-group match is accepted when it is in the ACURATA price list OR its material
    and shank groups are valid ISO 6360 groups (filters table-concatenation noise).
    """
    doc = _open_pdf(pdf)
    out: "OrderedDict[str, dict]" = OrderedDict()
    for i, page in enumerate(doc):
        text = page.get_text()
        page_rpm = acurata_page_rpm(text)
        for line in text.split("\n"):
            for m in P5.finditer(line):
                g = m.groups()
                code = " ".join(g)
                n = norm(code)
                if xlsx_norms is not None and n in xlsx_norms:
                    ok = True
                else:
                    ok = bool(VALID_MATERIAL.match(g[0])) and g[1] in VALID_SHANK
                if ok:
                    out.setdefault(code, {"page": i + 1, "rpm": page_rpm})
            for m in PALPHA.finditer(line):
                out.setdefault(" ".join(m.groups()), {"page": i + 1, "rpm": page_rpm})
            for m in P4.finditer(line):
                out.setdefault(" ".join(m.groups()), {"page": i + 1, "rpm": page_rpm})
    for code, info in extract_acurata_matrix(pdf).items():
        out.setdefault(code, {"page": info["page"], "rpm": None, "matrix": True})
    return out


def acurata_list_images(pdf: str) -> dict:
    """code -> (page, image bbox) when exactly one product code is printed directly under a photo."""
    import fitz
    doc = _open_pdf(pdf)
    res = {}
    for pno, page in enumerate(doc):
        lines = []
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                txt = "".join(s["text"] for s in l["spans"]).strip()
                m = P5.fullmatch(txt)
                if m:
                    lines.append((" ".join(m.groups()), fitz.Rect(l["bbox"])))
        if not lines:
            continue
        for im in page.get_image_info():
            ir = fitz.Rect(im["bbox"])
            if max(im["width"], im["height"]) < 200 or ir.height > 420 or ir.width > 300:
                continue
            under = [(c, r) for c, r in lines if r.x0 - 12 <= (ir.x0 + ir.x1) / 2 <= r.x1 + 12 and 0 <= r.y0 - ir.y1 < 25]
            if len(under) == 1:
                c, r = under[0]
                # the code line must not sit under another photo as well
                others = [1 for im2 in page.get_image_info() if im2 is not im and
                          fitz.Rect(im2["bbox"]).x0 - 12 <= (r.x0 + r.x1) / 2 <= fitz.Rect(im2["bbox"]).x1 + 12
                          and 0 <= r.y0 - fitz.Rect(im2["bbox"]).y1 < 25 and fitz.Rect(im2["bbox"]) != ir
                          and max(im2["width"], im2["height"]) >= 200]
                if not others:
                    res.setdefault(c, (pno + 1, tuple(ir)))
    return res


def acurata_page_rpm(text: str):
    """The speed printed on a catalog page, only when the page states exactly one value."""
    t = text.replace(" ", " ").replace("\xa0", " ").replace("\n", " ")
    found = set()
    for m in re.finditer(r"(\d{1,3}\.\d{3})\s*(?:min-1|min¯¹)?\s*[–-]\s*(\d{1,3}\.\d{3})\s*(?:min-1|min¯¹)", t):
        found.add(f"{m.group(1)} – {m.group(2)} rpm")
    for m in re.finditer(r"(?:max\.|bis|up to)\s*(?:Drehzahl:?\s*|speed:?\s*)?(\d{1,3}\.\d{3})\s*(?:min-1|min¯¹)", t):
        found.add(f"max. {m.group(1)} rpm")
    for m in re.finditer(r"(?:Drehzahl|speed):?\s*(\d{1,3}\.\d{3})\s*(?:min-1|min¯¹)", t):
        found.add(f"{m.group(1)} rpm")
    # each statement is repeated in 4 languages; >1 distinct value -> ambiguous
    return next(iter(found)) if len(found) == 1 else None


_E_PREFIX_A = re.compile(r"^ISO(?:\s*No\.?|\s*Nr\.?)?\s+(\d{3})\s+(\d{3})\s*\.\.\.\s*$")
_E_PREFIX_B = re.compile(r"^[•\s]*[A-Z]?(\d{3}) (\d{3}) (\d{3}[A-Z]?) (\d{3})\s*\.\.\.\s*(\S+\.\d{3}\.\.\.)?\s*$")
_E_ORDER_PREFIX = re.compile(r"^(\S+)\.(\d{3})\.\.\.\s*$")
_E_TRIPLES = re.compile(r"^(\d{2,3}[A-Z]?(\s+\d{2,3}[A-Z]?)*)\s*$")
_E_TITLE = re.compile(r"^([A-ZÀ-Ý0-9 ’'&/\-²]+?)\s{2,}•")


_IT_COLOURS = {
    "verde": "Verde", "grigio": "Gri", "giallo": "Galben", "blu": "Albastru", "azzurro": "Bleu",
    "rosa": "Roz", "bianco": "Alb", "nero": "Negru", "marrone": "Maro", "rosso": "Roșu",
    "arancione": "Portocaliu", "arancio": "Portocaliu", "viola": "Violet", "lilla": "Lila",
    "turchese": "Turcoaz", "beige": "Bej", "oro": "Auriu", "argento": "Argintiu", "menta": "Mentă",
}


def rpm_from_text(t: str):
    """Extract a printed speed statement ("10.000 - 15.000", "max. 50.000", "opt. 15.000 / max. 50.000")."""
    t = t.replace(" ", " ").replace("\xa0", " ")
    m = re.search(r"opt\.?\s*(\d{1,3}\.\d{3})\s*/\s*max\.?\s*(\d{1,3}\.\d{3})", t)
    if m:
        return f"optim {m.group(1)}, max. {m.group(2)} rpm"
    m = re.search(r"(\d{1,3}\.\d{3})\s*(?:min-1|min¯¹)?\s*[-–]\s*(\d{1,3}\.\d{3})", t)
    if m:
        return f"{m.group(1)} – {m.group(2)} rpm"
    m = re.search(r"max\.?\s*(?:Drehzahl:?\s*)?(\d{1,3}\.\d{3})", t)
    if m:
        return f"max. {m.group(1)} rpm"
    return None


def _edenta_colour(line: str):
    if "•" not in line:
        return None
    first = line.split("•")[0].strip().lower()
    for k, v in _IT_COLOURS.items():
        if re.fullmatch(rf"{k}( \w+)?", first) or first == k:
            return v
    return None


def _edenta_context_before(lines, j):
    """Layout A: rpm / colour / product line printed above the order table."""
    rpm = colour = line_name = None
    for b in range(j - 1, max(-1, j - 60), -1):
        l = lines[b]
        if rpm is None and (l.startswith("d ") or "↻" in l) and rpm_from_text(l):
            rpm = rpm_from_text(l)
        if colour is None:
            c = _edenta_colour(l)
            if c:
                colour = c
                if b > 0 and re.match(r"^[A-Z][\w\- ]{2,30}$", lines[b - 1]) and not re.match(r"^\d", lines[b - 1]):
                    line_name = lines[b - 1].strip()
        if rpm and colour:
            break
    return rpm, colour, line_name


def _edenta_context_after(lines, k):
    """Layout B: model code, Italian shape name and rpm printed below the size column."""
    model = shape_it = rpm = None
    for a in range(k, min(len(lines), k + 9)):
        l = lines[a]
        if model is None and a == k and re.match(r"^[A-Z0-9][A-Z0-9.\-]{0,8}$", l):
            model = l
            continue
        if "..." in l:
            break  # next table starts
        if shape_it is None and re.match(r"^[A-Za-zÀ-ÿ]", l) and not re.match(r"^(Size|Shank|ISO|Order|L$|mm$|p\s|d\s*max|dmax|d\s*opt)", l) and "↻" not in l:
            shape_it = l.split("•")[0].strip().rstrip(",")
        if rpm is None and ("↻" in l or "max" in l) and rpm_from_text(l):
            rpm = rpm_from_text(l)
            break
    return model, shape_it, rpm


def extract_edenta_codes() -> "OrderedDict[str, dict]":
    """Parse the EDENTA laboratory catalog.

    Two table layouts exist:
      A) "ISO 500 104..." followed by lines of "SSS GGG DDD" suffix triples.
      B) "500 104 001 001..." (4-group prefix) + "C1.104..." (Edenta order prefix)
         followed by one 3-digit size per line.
    Returns OrderedDict iso_code -> {page, title, order}.
    """
    doc = _open_pdf(EDENTA_PDF)
    out: "OrderedDict[str, dict]" = OrderedDict()
    for i, page in enumerate(doc):
        lines = [l.strip() for l in page.get_text().split("\n")]
        title = ""
        for l in lines[:4]:
            m = _E_TITLE.match(l)
            if m:
                title = m.group(1).strip()
                break
        page_models = set()
        for l in lines:
            for tok in l.split():
                om = _E_ORDER_PREFIX.match(tok)
                if om:
                    page_models.add(om.group(1))
        order_queue = []
        j = 0
        while j < len(lines):
            l = lines[j]
            ma = _E_PREFIX_A.match(l)
            mb = _E_PREFIX_B.match(l)
            if l.startswith("Order No"):
                # layout A: the Edenta order numbers listed before the ISO suffix triples
                order_queue = []
                k = j + 1
                while k < len(lines):
                    toks_ = lines[k].split()
                    if toks_ and all(re.fullmatch(r"[A-Z]{0,4}\d{2,5}[A-Z]{0,3}(\.\d{2,3}){0,2}[A-Z]{0,3}", t) for t in toks_)                             and not re.fullmatch(r"\d{3}", lines[k]):
                        order_queue += toks_
                        k += 1
                    else:
                        break
            if ma:
                pre = f"{ma.group(1)} {ma.group(2)}"
                k = j + 1
                toks = []
                while k < len(lines) and _E_TRIPLES.match(lines[k]):
                    toks += lines[k].split()
                    k += 1
                toks = [t.zfill(3) if len(t) == 2 else t for t in toks]
                rpm, colour, line_name = _edenta_context_before(lines, j)
                if len(toks) % 3 == 0:
                    n_tr = len(toks) // 3
                    orders_here = order_queue[:n_tr] if len(order_queue) >= n_tr else [None] * n_tr
                    order_queue = order_queue[n_tr:] if len(order_queue) >= n_tr else []
                    for t in range(0, len(toks), 3):
                        code = f"{pre} {toks[t]} {toks[t+1]} {toks[t+2]}"
                        out.setdefault(code, {"page": i + 1, "title": title, "order": orders_here[t // 3], "rpm": rpm,
                                              "colour": colour, "line": line_name, "model": None, "shape_it": None})
                j = k
                continue
            if re.match(r"^ISO\s*No\.?$", l) and j + 1 < len(lines) and P5.fullmatch(lines[j + 1].strip()):
                # Layout C (CAD/CAM pages): "Order No." list, then "ISO No." + full codes
                k = j + 1
                codes = []
                while k < len(lines) and P5.fullmatch(lines[k].strip()):
                    codes.append(" ".join(P5.fullmatch(lines[k].strip()).groups()))
                    k += 1
                orders = []
                b = j - 1
                while b >= 0 and re.match(r"^\S+\.\d{2,3}\.\d{3}$", lines[b]):
                    orders.insert(0, lines[b])
                    b -= 1
                for n_, code in enumerate(codes):
                    g = code.split()
                    if VALID_MATERIAL.match(g[0]) and g[1] in VALID_SHANK:
                        order = orders[n_] if len(orders) == len(codes) else None
                        out.setdefault(code, {"page": i + 1, "title": title, "order": order, "rpm": None,
                                              "colour": None, "line": None, "model": None, "shape_it": None})
                j = k
                continue
            if mb:
                pre = " ".join(mb.groups()[:4])
                order_pre = None
                k = j + 1
                if mb.group(5):
                    order_pre = mb.group(5)
                elif k < len(lines) and _E_ORDER_PREFIX.match(lines[k]):
                    order_pre = lines[k]
                    k += 1
                sizes = []
                while k < len(lines) and re.match(r"^\d{3}$", lines[k]) and lines[k] not in page_models:
                    if sizes and int(lines[k]) > 100 and int(lines[k]) > 3 * max(int(x) for x in sizes):
                        break  # a model number printed under the size column (e.g. "830"), not a size
                    sizes.append(lines[k])
                    k += 1
                model, shape_it, rpm = _edenta_context_after(lines, k)
                for s in sizes:
                    code = f"{pre} {s}"
                    order = None
                    if order_pre:
                        om = _E_ORDER_PREFIX.match(order_pre)
                        if om:
                            order = f"{om.group(1)}.{om.group(2)}.{s}"
                    out.setdefault(code, {"page": i + 1, "title": title, "order": order, "rpm": rpm,
                                          "colour": None, "line": None, "model": model, "shape_it": shape_it})
                j = k
                continue
            j += 1
    return out


# ---------------------------------------------------------------------------
# Excel price list
# ---------------------------------------------------------------------------
def parse_price(raw):
    """Return (price or None, note). Never guesses: ambiguous cells -> None + note."""
    if raw is None:
        return None, None
    s = str(raw).strip()
    if s == "" or s.lower() == "nan":
        return None, None
    s2 = re.sub(r"\s*LEI\s*$", "", s, flags=re.I).strip()
    if re.fullmatch(r"\d+", s2):
        return float(s2), None
    if re.fullmatch(r"\d+[.,]\d+", s2):
        return float(s2.replace(",", ".")), None
    if re.fullmatch(r"\d+\s+,\s*\d+", s2):  # "19 ,5"
        return float(re.sub(r"\s+", "", s2).replace(",", ".")), None
    return None, f"valoare ambiguă în PRET RON: '{s}'"


def load_xlsx() -> dict:
    import pandas as pd
    df = pd.read_excel(ROOT / XLSX, sheet_name="Table 1", header=0)
    rows = {}
    for _, r in df.iterrows():
        code = str(r["Product"]).strip()
        if not re.match(r"^[Aa][0-9A-Z]", code):
            continue
        n = norm_excel(code)
        price, note = parse_price(r["PRET RON"])
        desc = "" if pd.isna(r["Description"]) else str(r["Description"]).strip()
        iso = "" if pd.isna(r["ISO-Number"]) else str(r["ISO-Number"]).strip()
        raw = None if pd.isna(r["PRET RON"]) else str(r["PRET RON"]).strip()
        rows.setdefault(n, {
            "excel_code": code, "sku": sku_from_excel(code), "desc": desc, "iso": iso,
            "price": price, "price_raw": raw, "price_note": note,
        })
    return rows


# ---------------------------------------------------------------------------
# Images
# ---------------------------------------------------------------------------
IMAGE_ROOTS = ["public/catalog-images", "IMAGESS", "catalog-images", "prod"]
_IMG_EXT = (".jpg", ".jpeg", ".png", ".webp")


def image_code_from_filename(fname: str) -> str:
    stem = os.path.splitext(fname)[0]
    stem = stem.split("_")[0]  # "010 104 237 003 040_Chungking Pinsel" -> code part
    s = re.sub(r"\s*\(.*?\)\s*", " ", stem)
    s = re.sub(r"-\d+-web(1500|-?72dpi)(-\d+)?$", "", s, flags=re.I)
    s = re.sub(r"[-_ ]web\d*.*$", "", s, flags=re.I)
    return norm(s)


def build_image_index() -> dict:
    """norm code -> list of repo-relative image paths (served ones first, larger files first)."""
    idx: dict[str, list] = {}
    for r in IMAGE_ROOTS:
        base = ROOT / r
        if not base.exists():
            continue
        for dp, _dn, fn in os.walk(base):
            for f in sorted(fn):
                if not f.lower().endswith(_IMG_EXT):
                    continue
                n = image_code_from_filename(f)
                rel = os.path.relpath(os.path.join(dp, f), ROOT).replace("\\", "/")
                idx.setdefault(n, []).append(rel)
    for n, lst in idx.items():
        # prefer public/ (already served), then biggest file (prod/ holds tiny 72dpi thumbs)
        lst.sort(key=lambda p: (0 if p.startswith("public/") else 1, -os.path.getsize(ROOT / p), p))
    return idx


def safe_image_name(code: str, ext: str = ".jpg") -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", code).strip("-").lower()
    return f"{s}{ext.lower()}"


def load_json(path, default=None):
    p = ROOT / path
    if not p.exists():
        return default
    return json.loads(p.read_text(encoding="utf-8"))


# ---------------------------------------------------------------------------
# acurata "matrix" pages: prefix "806 314 … … …", one column per instrument with the
# shape number, coloured grit dots and the ISO size (diamond pages in every catalog).
# ---------------------------------------------------------------------------
# Dot colours -> grit code, from the colour legend printed on the same pages
# (CABINET (3).pdf p.26/p.31: 484 white, 504 yellow, 514 red, 524 grey or blue, 534 green or violet, 544 black).
_DOT_COLOURS = [
    ((1.0, 0.8, 0.02), "504"), ((0.93, 0.11, 0.14), "514"), ((0.82, 0.14, 0.16), "514"),
    ((0.82, 0.83, 0.83), "524"), ((0.0, 0.68, 0.94), "524"), ((0.0, 0.65, 0.32), "534"),
    ((0.6, 0.3, 0.6), "534"), ((0.14, 0.12, 0.13), "544"),
]
_PREFIX_RE = re.compile(r"^\s*(\d{3})\s+(\d{3})((?:\s+(?:\d{3}|…|\.\.\.))*)\s*$")


def _dot_grit(fill):
    if not fill:
        return None
    best, bd = None, 9.0
    for col, code in _DOT_COLOURS:
        d = sum((a - b) ** 2 for a, b in zip(fill, col))
        if d < bd:
            best, bd = code, d
    return best if bd < 0.03 else None


def extract_acurata_matrix(pdf: str) -> "OrderedDict[str, dict]":
    import fitz
    doc = _open_pdf(pdf)
    out: "OrderedDict[str, dict]" = OrderedDict()
    for pno, page in enumerate(doc):
        spans = []
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                txt = "".join(s["text"] for s in l["spans"]).strip()
                if txt:
                    spans.append((txt, fitz.Rect(l["bbox"])))
        prefixes = []
        for txt, r in spans:
            if ("…" in txt or "..." in txt):
                m = _PREFIX_RE.match(txt.replace("…", " … ").replace("...", " ... "))
                if m:
                    rest = [g for g in m.group(3).split()]
                    groups = [m.group(1), m.group(2)] + [None if g in ("…", "...") else g for g in rest]
                    groups += [None] * (5 - len(groups))
                    prefixes.append((r, groups[:5]))
        if not prefixes:
            continue
        words = [(w[4], fitz.Rect(w[:4])) for w in page.get_text("words")]
        iso_rows = []
        for txt, r in words:
            if txt == "ISO":
                if any(t2 in ("Ø", "Æ", "∅") and abs(r2.y0 - r.y0) < 2 and 0 <= r2.x0 - r.x1 < 8 for t2, r2 in words):
                    iso_rows.append(r)
            elif re.fullmatch(r"ISO[ØÆ∅]", txt):
                iso_rows.append(r)
        if not iso_rows:
            continue
        # page legend: big coloured circles with the grit number printed inside
        legend = []
        drawings = page.get_drawings()
        for dr in drawings:
            rr = dr["rect"]
            if 9 <= rr.width <= 16 and abs(rr.width - rr.height) < 1.5 and dr.get("fill"):
                for txt, r in spans:
                    if re.fullmatch(r"\d{3}", txt) and rr.contains(fitz.Point((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2)):
                        legend.append((tuple(dr["fill"]), txt))
        def grit_of(fill):
            if not fill:
                return None
            if legend:
                best, bd = None, 9.0
                for col, code in legend:
                    dd = sum((a_ - b_) ** 2 for a_, b_ in zip(fill, col))
                    if dd < bd:
                        best, bd = code, dd
                if bd < 0.03:
                    return best
            return _dot_grit(fill)
        # many dots are drawn and then hidden by white shapes: keep only dots that are
        # actually visible on the rendered page (pixel colour at the dot centre).
        pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
        def visible(rr, fill):
            x = int((rr.x0 + rr.x1)); y = int((rr.y0 + rr.y1))
            if not (0 <= x < pix.width and 0 <= y < pix.height):
                return False
            px = pix.pixel(x, y)
            return sum((px[i] / 255 - fill[i]) ** 2 for i in range(3)) < 0.03
        dots = []
        for dr in drawings:
            rr = dr["rect"]
            if 4 < rr.width < 9 and 4 < rr.height < 9 and abs(rr.width - rr.height) < 1:
                g = grit_of(dr.get("fill"))
                if g and visible(rr, dr["fill"]):
                    dots.append((rr, g, dr.get("seqno", 0)))
        masks = [(dr["rect"], dr.get("seqno", 0)) for dr in page.get_drawings()
                 if dr.get("fill") and all(v > 0.97 for v in dr["fill"]) and dr["rect"].width < 14 and dr["rect"].height < 14]
        imgs = [fitz.Rect(im["bbox"]) for im in page.get_image_info()]
        sizes = [(txt, r) for txt, r in words if re.fullmatch(r"\d{3}", txt)]
        shapes = [(txt, r) for txt, r in words if re.fullmatch(r"[A-Z]?\d{3}[A-Z]{0,2}", txt)]
        for row in iso_rows:
            ycen = (row.y0 + row.y1) / 2
            for stxt, sr in sizes:
                if abs((sr.y0 + sr.y1) / 2 - ycen) > 3 or sr.x0 < row.x1:
                    continue
                xc = (sr.x0 + sr.x1) / 2
                cand = [(t, r) for t, r in shapes if abs((r.x0 + r.x1) / 2 - xc) < 6 and 12 < sr.y0 - r.y0 < 80]
                if not cand:
                    continue
                shp, shr = max(cand, key=lambda c: c[1].y0)
                pre = [p for p in prefixes if p[0].y1 < shr.y0]
                if not pre:
                    continue
                pr, groups = min(pre, key=lambda p: (shr.y0 - p[0].y1) + 0.5 * abs(p[0].x0 - shr.x0))
                grits = set()
                if groups[3]:
                    grits = {groups[3]}
                else:
                    for dr_, g, seq in dots:
                        dxc = (dr_.x0 + dr_.x1) / 2
                        dyc = (dr_.y0 + dr_.y1) / 2
                        if abs(dxc - xc) < 9 and shr.y1 - 1 < dyc < sr.y0 + 1:
                            grits.add(g)
                img = None
                for ir in imgs:
                    if ir.x0 - 3 <= xc <= ir.x1 + 3 and 0 <= shr.y0 - ir.y1 < 30 and ir.height < 400:
                        if img is None or ir.y1 > img.y1:
                            img = ir
                for g in sorted(grits):
                    shape = groups[2] or shp
                    size = groups[4] or stxt
                    code = f"{groups[0]} {groups[1]} {shape} {g} {size}"
                    out.setdefault(code, {"page": pno + 1, "img_bbox": tuple(img) if img else None,
                                          "col_x": xc, "rpm": None})
    return out
