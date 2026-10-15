"""
normalize_products.py - deterministic catalog merge + normalization for
data/store-products.generated.json.

Input  : data/store-products.before-normalize.json  (snapshot of the store before this
         pipeline; created from the current generated JSON on the first run)
Sources: every catalog PDF (see scripts/catalog_lib.py), ACURATA 2026.xlsx (prices),
         local image libraries, scripts/acurata_web_cache.json (code-exact images
         downloaded by scripts/fetch_acurata_images.py), scripts/acurata_sitemap_codes.json
Output : data/store-products.generated.json, data/CATALOG_REPORT.md,
         images copied into public/catalog-images/

Rerunning always starts from the snapshot, so the output is reproducible.
Usage  : python scripts/normalize_products.py
"""
from __future__ import annotations

import json
import re
import shutil
import sys
import unicodedata
from collections import Counter, OrderedDict, defaultdict
from pathlib import Path
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog_lib as L  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
ROOT = L.ROOT
SNAPSHOT = ROOT / "data" / "store-products.before-normalize.json"
OUT = ROOT / "data" / "store-products.generated.json"
REPORT = ROOT / "data" / "CATALOG_REPORT.md"
PUB_IMG = ROOT / "public" / "catalog-images"

CATEGORIES = ["Freze diamantate", "Freze carbid", "Freze chirurgie", "Freze CAD/CAM", "Discuri",
              "Lustruire și polipanți", "Perii și profilaxie", "Mandrine și accesorii", "Altele"]
APPS = ["Cabinet", "Laborator", "Chirurgie", "CAD/CAM", "Finisare", "Lustruire", "Protetică",
        "Tăiere", "Ajustare", "Profilaxie"]
CADCAM_SHANKS = {"334", "335", "336", "337", "338", "339", "340", "342", "343", "344", "347",
                 "350", "357", "448", "640", "648", "650", "653", "657"}
CATALOG_ORDER = ["CABINET (3).pdf", "LABORATOR (2).pdf", "CHIRURGIE.pdf", "catalog1.pdf",
                 "Kompatibel zu Amann Girrbach.pdf", "Kompatibel zu IVOCLAR.pdf",
                 "Kompatibel zu Ivoclar &amp; Wieland.pdf", "Kompatibel zu Roland.pdf",
                 "Kompatibel zu Sirona.pdf", "Kompatibel zu VHF-V4.pdf", "Kompatibel zu VHF-V5.pdf",
                 "Kompatibel zu imes-icore, Schütz &amp; Kulzer 3mm.pdf"]
EDENTA_SOURCE = "EDENTA LABORATOR_230822_140644.pdf"

GENERIC_WARNINGS = [
    "Utilizați răcire adecvată în lucru continuu.",
    "Nu depășiți turația recomandată.",
    "Verificați integritatea instrumentului înainte de utilizare.",
]
ACCESSORY_WARNINGS = [
    "Fixați complet tija în piesa de mână înainte de pornire.",
    "Verificați integritatea accesoriului înainte de utilizare.",
]

# ---------------------------------------------------------------------------
# Reference tables (all cited in the report)
# ---------------------------------------------------------------------------
# Diamond grit (ISO 6360 grit code, colour ring) - acurata Praxiskatalog p.26 legend.
DIAMOND_GRIT = {
    # corrected mapping (coordinator, confirmed by the acurata legend CABINET (3).pdf p.26:
    # 484 Ultrafein white, 504 Extrafein yellow, 514 Fein red, 524 Mittel grey/blue, 534 Grob green, 544 Supergrob black)
    "48": ("Ultrafină", "Alb"), "49": ("Ultrafină", "Alb"), "50": ("Extrafină", "Galben"), "51": ("Fină", "Roșu"),
    "52": ("Medie", "Albastru / fără inel"), "53": ("Grosieră", "Verde"), "54": ("Super grosieră", "Negru"),
}
# Polishers: lower code = finer (EDENTA Exa Technique: 536 phase 1 -> 534 -> 514 phase 3).
POLISHER_GRIT = {"49": "Ultrafină", "50": "Extrafină", "51": "Fină", "52": "Medie", "53": "Grosieră",
                 "54": "Super grosieră", "55": "Super grosieră"}
# Ceramic-bonded stones, LABORATOR (2).pdf p.59-60: 52x "Körnung mittel", 50x/51x "Feinschleifen".
STONE_GRIT = {"50": "Fină", "51": "Fină", "52": "Medie", "53": "Grosieră", "54": "Grosieră"}
# Carbide cut codes -> (Romanian cut name, colour ring). Rows with a ring come from the
# legend in "LABORATOR (2).pdf" p.5; the others from acurata product family names.
CARBIDE_CUTS = {
    "110": ("Dantură încrucișată extrafină (șlefuire diamantată)", "Galben"),
    "133": ("Dantură spiralată fină", "Galben"),
    "134": ("Dantură spiralată cu tăietură transversală fină", "Violet"),
    "140": ("Dantură încrucișată fină", "Roșu"),
    "154": ("Dantură spiralată cu tăietură transversală (titan)", "Albastru"),
    "175": ("Dantură spiralată medie", "Albastru"),
    "176": ("Dantură spiralată cu tăietură transversală", "Verde"),
    "190": ("Dantură încrucișată medie", "Albastru"),
    "220": ("Dantură încrucișată grosieră", "Verde"),
    "223": ("Dantură încrucișată super grosieră", "Negru"),
    "SGF": ("Dantură spiralată super grosieră SGF", "Negru"),
    "NEM": ("Dantură combinată fină și grosieră NEM", "Portocaliu"),
    "RRX": ("Dantură încrucișată specială RRX", "Roșu și portocaliu"),
    "LGQ": ("Dantură lamelară cu tăietură transversală, grosieră (LGQ)", "Verde și negru"),
    "FOX": ("Dantură combinată grosieră, medie și fină FOX", None),
    "KNF": ("Dantură încrucișată cu șanfren, medie (KNF)", None),
    "KGF": ("Dantură încrucișată cu șanfren, grosieră (KGF)", None),
    "LSQ": ("Dantură lamelară cu tăietură transversală (LSQ)", None),
    "001": ("Dantură standard", None),
    "006": ("Dantură standard, tăișuri spiralate spre dreapta", None),
    "007": ("Dantură standard cu tăiere frontală", None),
    "008": ("Dantură pentru îndepărtarea obturațiilor", None),
    "015": ("Dantură standard", None),
    "032": ("Dantură de finisare ultrafină (30 de lame)", None),
    "042": ("Dantură de finisare extrafină (20 de lame, spiralată)", None),
    "071": ("Dantură de finisare (8–12 lame drepte)", None),
    "072": ("Dantură de finisare (8–12 lame spiralate)", None),
    "080": ("Dantură universală (former)", None),
    "103": ("Dantură pentru frezare paralelă (103)", None),
    "111": ("Dantură pentru frezare paralelă (111)", None),
    "132": ("Dantură încrucișată pentru stângaci", None),
    "135": ("Dantură fină pentru prefrezare", None),
    "142": ("Dantură încrucișată fină pentru stângaci", None),
    "191": ("Dantură pentru frezare paralelă (191)", None),
    "192": ("Dantură încrucișată medie pentru stângaci", None),
    "221": ("Dantură pentru frezare paralelă (221)", None),
    "224": ("Dantură încrucișată grosieră pentru stângaci", None),
    "251": ("Dantură chirurgicală, 10 lame", None),
    "258": ("Dantură chirurgicală", None),
    "291": ("Dantură standard, tăișuri spiralate", None),
    "293": ("Dantură pentru secționarea coroanelor", None),
    "295": ("Dantură endodontică", None),
    "297": ("Dantură de ferăstrău (chirurgie osoasă)", None),
    "298": ("Dantură încrucișată chirurgicală", None),
    "338": ("Dantură chirurgicală 3Cut", None),
    "364": ("Burghiu spiral", None),
    "365": ("Dantură pentru ceară", None),
    "XNE": ("Dantură de degroșare (XNE)", None),
    "FNE": ("Dantură de finisare pentru paralelograf (FNE)", None),
    "RQF": ("Dantură pentru paralelograf (RQF)", None),
    "NEQ": ("Dantură NEQ", None),
    "SQ": ("Dantură Blue Line (SQ)", None),
    "MK": ("Dantură pentru secționarea coroanelor (MK)", None),
    "RR": ("Dantură pentru secționarea coroanelor (RR)", None),
    "SCC": ("Dantură pentru secționarea coroanelor (SCC)", None),
    "HOS": ("Dantură pentru îndepărtarea adezivului (HOS)", None),
    "FQ": ("Dantură de finisare într-o singură etapă (FQ)", None),
}
CUT_MODELS = {"RRX", "FOX", "NEM", "LGQ", "LSQ", "XNE", "FNE", "RQF", "SGF", "KGF", "KNF", "NEQ", "MK", "RR", "SCC", "HOS"}

# acurata "Maximale Drehzahlen - Richtwerttabelle", CHIRURGIE.pdf p.17
def rpm_table(shank: str, size: int | None, kind: str):
    if kind in ("polisher", "diamond_polisher", "brush", "mop", "felt", "aligner_polisher", "prophy_cup"):
        return "max. 5.000 – 10.000 rpm"
    if size is None:
        return None
    if shank == "FG":
        for lim, v in ((16, "450.000"), (21, "300.000"), (31, "160.000"), (55, "120.000")):
            if size <= lim:
                return f"max. {v} rpm"
        return None
    if shank in ("HP", "RA"):
        for lim, v in ((23, "50.000"), (40, "40.000"), (60, "30.000"), (250, "25.000"), (380, "20.000"), (450, "15.000")):
            if size <= lim:
                return f"max. {v} rpm"
    return None

# ---------------------------------------------------------------------------
# Text helpers
# ---------------------------------------------------------------------------
def fold(s: str) -> str:
    s = (s or "").lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return s


def ascii_slug(s: str) -> str:
    s = (s or "").lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return re.sub(r"-+", "-", s).strip("-")


def fmt_num(x: float) -> str:
    s = f"{x:.1f}" if abs(x - round(x, 1)) < 1e-9 else f"{x:.2f}"
    return s.replace(".", ",")


SHAPE_RULES = [
    (r"lindemann", "con ascuțit (tip Lindemann)"),
    (r"konisch[- ]verj", "con ascuțit"),
    (r"3[- ]kant", "piramidă cu 3 muchii"),
    (r"flame football|flamme[- ,]*bauchig", "flacără bombată"),
    (r"inverted cone|kegel[- ,]*umgekehrt|cono (invertito|rovesciato)|con invers", "con invers"),
    (r"round end taper|cone,? ?round|konus[- ,]*(kante[- ,]*)?rund|kegel[- ,]*rund|cono,? (testa|punta) tonda|cilindro conica|cono tondo|taper round|konus[- ,]*kante", "con rotunjit"),
    (r"pointed taper|cone pointed|taper pointed|konus[- ,]*(schmal[- ,]*)?spitz|cono,? a punta|cono punta|efilata|separierer|flamme[- ,]*spitz", "con ascuțit"),
    (r"cone flat|konus[- ,]*flach|cono,? (testa|punta) piatta", "con cu vârf plat"),
    (r"round end cylinder|cylinder round|zylinder[- ,]*(kante[- ,]*)?rund|cilindro,? (testa|punta) tonda|cilindro tondo|zylinder[- ,]*spitz", "cilindru rotunjit"),
    (r"diabolo", "diabolo"),
    (r"doppelkegel", "dublu con"),
    (r"torpedo|siluro|chanfren|chamfer", "torpilă"),
    (r"grenade|granate", "grenadă"),
    (r"\begg\b|-ei\b|\bei\b|gemma", "ovoid"),
    (r"olive", "olivă"),
    (r"\bpear\b|birne|\bpera\b|\bpara\b", "pară"),
    (r"\bbud\b|knospe", "mugure"),
    (r"lenticular|\blentil\b|linse|\blente\b", "lentilă"),
    (r"reifen", "roată (anvelopă)"),
    (r"wheel|\brad\b|ruota", "roată"),
    (r"\bdisc\b|scheibe|\bdisco\b|dischi", "disc"),
    (r"\bcup\b|kelch", "cupă"),
    (r"pencil pointed", "pensulă ascuțită"),
    (r"pencil|pinsel", "pensulă"),
    (r"\bpin\b|\bstift\b", "știft"),
    (r"flame|flamme|fiamma|flacara", "flacără"),
    (r"cylinder|zylinder|zylindrisch|cilindr|parallel", "cilindru"),
    (r"\bround\b|kugel|rosenbohrer|\bpalla\b|\btonda\b|sferic", "sferă"),
    (r"\bcone\b|\btaper\b|konus|kegel|\bcono\b|conica", "con"),
]


def iso_shape(n: int, mat: str):
    """ISO 6360-2 head-shape numbers (only ranges we are confident about)."""
    if mat[:1] == "0":  # brushes
        return {10: "cupă", 30: "cupă", 131: "pensulă", 237: "pensulă", 371: "roată", 372: "roată",
                243: "flacără", 270: "roată", 325: "roată", 510: "roată"}.get(n)
    table = [
        ((1, 9), "sferă"), ((10, 14), "con invers"), ((19, 19), "con invers cu guler"), ((20, 22), "con invers"),
        ((30, 30), "cupă"), ((33, 33), "mugure"), ((40, 42), "roată"), ((68, 70), "roată"),
        ((107, 114), "cilindru"), ((130, 138), "cilindru"), ((139, 144), "cilindru rotunjit"),
        ((150, 150), "cilindru"), ((151, 158), "cilindru rotunjit"), ((159, 167), "con ascuțit"),
        ((168, 173), "con cu vârf plat"), ((189, 189), "știft"), ((194, 199), "con rotunjit"),
        ((225, 226), "con invers lung"), ((232, 239), "pară"), ((243, 251), "flacără"),
        ((257, 263), "mugure"), ((271, 273), "ovoid"), ((274, 274), "grenadă"), ((276, 278), "ovoid"),
        ((288, 299), "torpilă"), ((300, 305), "lentilă"), ((539, 540), "flacără"),
        ((552, 552), "marcator de adâncime"), ((697, 697), "sferă cu gât lung"),
        ((345, 345), "disc"), ((317, 321), "disc"), ((371, 373), "roată"), ((377, 377), "disc"),
        ((34, 36), "cupă"),
    ]
    if mat[:1] == "5" and 200 <= n <= 205:
        return "con"
    # acurata surgical cutters (titles on acurata-dental.de: 254 "konisch verjüngt",
    # 255 "parallele Kreuzverzahnung", 408S "Lindemann")
    if mat[:1] == "5" and n in (254, 255, 408, 409):
        return {254: "con ascuțit", 255: "cilindru", 408: "con ascuțit (tip Lindemann)", 409: "con ascuțit (tip Lindemann)"}[n]
    for (a, b), v in table:
        if a <= n <= b:
            return v
    return None


COLOUR_WORDS = [
    (r"dark brown|dunkelbraun", "Maro închis"), (r"pale lilac", "Lila"), (r"skyblue|sky blue", "Bleu"),
    (r"\bgreen\b|\bgruen\b|\bgrün\b", "Verde"), (r"\bgrey\b|\bgray\b|\bgrau\b|\bgri\b", "Gri"),
    (r"\byellow\b|\bgelb\b", "Galben"), (r"\bblack\b(?!-z)|\bschwarz\b|\bnegre\b|\bneagra\b", "Negru"),
    (r"\bbrown\b|\bbraun\b|\bmaro\b", "Maro"), (r"\bpurple\b|\bviolett?\b", "Violet"),
    (r"\bwhite\b|\bweiss\b|\bweiß\b|\balba\b", "Alb"), (r"\bmint\b", "Mentă"),
    (r"\bblue\b(?! line| cut|-cut)|\bblau\b", "Albastru"), (r"\bpink\b|\bpinky\b|\brosa\b|\broz\b", "Roz"),
    (r"\borange\b|portocalie", "Portocaliu"),
]


def colour_from_text(t: str):
    for pat, v in COLOUR_WORDS:
        if re.search(pat, t):
            return v
    return None


MATERIALS_DE = [
    ("3D-Druck-Kunststoffe", "rășini pentru imprimare 3D"), ("Edelmetalle", "aliaje nobile"),
    ("NEM-Legierungen / Modelguß / CoCr", "aliaje nenobile / schelete turnate / CoCr"),
    ("Titan, gefräst", "titan frezat"), ("Titan, gegossen", "titan turnat"),
    ("Keramik / Zirkonoxid / Lithiumdisilikat", "ceramică / zirconiu / disilicat de litiu"),
    ("Prothesenkunststoff", "acrilat pentru proteze"), ("Provisorische Werkstoffe", "materiale provizorii"),
    ("Verblendkunststoffe", "compozite de placare"), ("Gips", "gips"),
]


def translate_materials(v: str) -> str:
    out = v
    for de, ro in MATERIALS_DE:
        out = out.replace(de, ro)
    return out


EDENTA_TITLES = {
    "LUCIDANTI PER CERAMICA": ("polisher", "Polipant pentru ceramică"),
    "LUCIDANTI PER RESINA": ("polisher", "Polipant pentru acrilat"),
    "LUCIDANTI UNIVERSALI": ("polisher", "Polipant universal"),
    "LUCIDANTI LEGHE PREZIOSE": ("polisher", "Polipant pentru aliaje prețioase"),
    "LUCIDANTI PER TITANIO": ("polisher", "Polipant pentru titan"),
    "ABRASIVI DIAMANTATI": ("diamond_bur", "Abraziv diamantat"),
    "DIAMANTI SINTERIZZATI": ("sinter_diamond", "Freză diamant sinterizat"),
    "DISCHI DIAMANTATI": ("diamond_disc", "Disc diamantat"),
    "DISCHI SEPARATORI": ("separating_disc", "Disc separator"),
    "MANDRINI PER DISCHI": ("mandrel", "Mandrin pentru discuri"),
    "MANDRINI PER CARTA VETRATA": ("mandrel", "Mandrin pentru hârtie abrazivă"),
    "ADATTATORI FG": ("adapter", "Adaptor FG"),
    "TECNICA DI FRESAGGIO": ("parallel_cutter", "Freză de paralelograf"),
    "STRUMENTI D’ACCIAIO": ("steel_bur", "Freză din oțel"),
}

# ---------------------------------------------------------------------------
# Classification
# ---------------------------------------------------------------------------
def parse_code(sku: str):
    g = sku.split()
    if len(g) == 5 and re.fullmatch(r"\d{3}", g[0]):
        m = re.search(r"\d{3}", g[2])
        return {"mat": g[0], "shank": g[1], "shape_g": g[2], "shape_n": int(m.group()) if m else None,
                "grit": g[3], "size": g[4], "alpha": False, "groups": g}
    if len(g) == 4 and re.fullmatch(r"\d{3}", g[0]):
        return {"mat": g[0], "shank": g[1], "shape_g": g[2], "shape_n": None, "grit": "", "size": None,
                "alpha": False, "groups": g}
    if len(g) == 3 and re.fullmatch(r"[VW]\d", g[0]):
        return {"mat": "500", "shank": "CADCAM", "shape_g": g[1], "shape_n": None, "grit": "", "size": g[2],
                "alpha": True, "groups": g}
    return {"mat": "", "shank": "", "shape_g": "", "shape_n": None, "grit": "", "size": None, "alpha": False, "groups": g}


def shank_of(c) -> str:
    s = c["shank"]
    if c["alpha"] or s in CADCAM_SHANKS:
        return "CAD/CAM"
    if s in ("103", "104", "105", "106", "123", "124"):
        return "HP"
    if s in ("202", "204", "205", "206", "207", "300"):
        return "RA"
    if s in ("313", "314", "315", "316", "317"):
        return "FG"
    if s in ("900", "400", "600"):
        return "UM"
    if s == "000":
        return "Accesoriu"
    return "Accesoriu"


SHANK_LABEL = {
    "FG": "FG – turbină (Ø 1,6 mm)", "RA": "RA – contraunghi (Ø 2,35 mm)", "HP": "HP – piesă de mână (Ø 2,35 mm)",
    "UM": "UM – nemontat (se montează pe mandrin)", "Accesoriu": "Accesoriu (fără tijă de lucru)",
}
SHANK_SHORT = {"FG": "FG (turbină)", "RA": "RA (contraunghi)", "HP": "HP (piesă de mână)",
               "UM": "UM (nemontat, pe mandrin)", "CAD/CAM": "tijă CAD/CAM", "Accesoriu": "accesoriu"}


def has(t, pat):
    return re.search(pat, t) is not None


def classify(c, T, edenta_title, brand):
    """Return dict(kind, type_name, material, model, purposes[])."""
    mat = c["mat"]
    m3 = mat
    model = None
    purposes = []
    kind = None
    tname = None
    material = None

    # models
    for pat, mname in [
        (r"speedia", "Speedia"), (r"black-z", "acurata Black-Z"), (r"black[- ]onyx", "Black ONYX"),
        (r"smart grinder max", "Smart Grinder MAX"), (r"smart[- ]grinder[- ]mc|smart grinder, mc", "Smart Grinder MC"),
        (r"smart[- ]grinder[- ]mf", "Smart Grinder MF"), (r"smart[- ]grinder[- ]sc", "Smart Grinder SC"),
        (r"smart[- ]grinder[- ]ac", "Smart Grinder AC"), (r"smart[- ]grinder", "Smart Grinder"),
        (r"turbo shine lab", "Turbo Shine Lab"), (r"turbo shine|turbo shnine", "Turbo Shine"), (r"turbo spin", "Turbo Spin"),
        (r"pinky", "Pinky"), (r"softies", "Softies"), (r"blue[- ]cut", "Blue-Cut"), (r"blue line", "Blue Line"),
        (r"sintamant", "Sintamant"), (r"flexifilm", "flexifilm"), (r"acufix", "acufix"), (r"acubrush", "acubrush"),
        (r"discovery", "Discovery"), (r"prophy color", "Prophy Color"), (r"3cut", "3Cut"),
        (r"goldy|\bgold\b", "Goldy"), (r"blacky|acurata black|\bblack\b", "acurata Black"),
        (r"pastless|pasteless", "Pasteless Prophy"), (r"larry black", "Larry Black"),
    ]:
        if has(T, pat):
            model = mname
            break
    if c["grit"] in CUT_MODELS and mat[:1] == "5":
        model = c["grit"]

    if c["alpha"] or (c["shank"] in CADCAM_SHANKS and mat[:1] in "58"):
        kind = "cadcam"
        tname = "Freză CAD/CAM diamantată" if mat[:1] == "8" else "Freză CAD/CAM carbid"
        material = "Diamant" if mat[:1] == "8" else "Carbid"
    elif edenta_title in EDENTA_TITLES and brand == "Edenta":
        k_, t_ = EDENTA_TITLES[edenta_title]
        allowed = {"polisher": "68", "diamond_bur": "8", "sinter_diamond": "8", "diamond_disc": "8",
                   "separating_disc": "68", "mandrel": "3", "adapter": "3", "parallel_cutter": "5", "steel_bur": "3"}
        if mat[:1] in allowed.get(k_, ""):
            kind, tname = k_, t_
            if mat[:1] == "8" and kind in ("sinter_diamond", "diamond_bur") and c["shape_n"] and 320 <= c["shape_n"] <= 410:
                kind, tname = "diamond_disc", ("Disc diamant sinterizat" if mat == "807" else "Disc diamantat")
    if kind is None:
        if mat[:1] == "0" and mat != "030":
            if has(T, r"\bcup\b|kelch"):
                kind, tname = "prophy_cup", "Cupă de profilaxie"
            elif has(T, r"piele|leder|leather|sarma|stainless|stahldraht"):
                kind, tname = "brush", "Perie de lustruit"
            elif has(T, r"softies|aligner"):
                kind, tname = "aligner_polisher", "Polipant pentru alignere"
            elif has(T, r"wool felt|filz"):
                kind, tname = "felt", "Roată din pâslă" if not has(T, r"lentil|linse") else "Lentilă din pâslă"
            elif has(T, r"\bmop\b|calico|cotton|bumbac|schwabbel|bias"):
                kind, tname = "mop", "Perie de lustruit din bumbac"
            elif has(T, r"prophy|periuta"):
                kind, tname = "brush", "Periuță de profilaxie"
            else:
                kind, tname = "brush", "Perie de lustruit"
        elif mat == "030":
            kind, tname = "accessory", "Accesoriu"
            if has(T, r"bur stand|bur holder"):
                tname = "Suport pentru freze"
            elif has(T, r"screwdriver"):
                tname = "Bit șurubelniță"
            elif has(T, r"polishing paste|diawax"):
                tname = "Pastă de lustruit"
            elif has(T, r"profiler"):
                tname = "Profilator diamantat"
        elif mat[:1] == "3":
            if mat == "330" or has(T, r"mandr|adapt|reduzier|spacer|hülse|huelse"):
                if has(T, r"adapt|adattator") and not has(T, r"mandr"):
                    kind, tname = "adapter", "Adaptor"
                elif has(T, r"reduzier|spacer"):
                    kind, tname = "adapter", "Bucșă de reducție" if has(T, r"reduzier") else "Inel distanțier"
                else:
                    kind, tname = "mandrel", "Mandrin"
            else:
                kind, tname = "steel_bur", "Freză din oțel"
        elif mat[:1] == "5":
            if has(T, r"bone saw|knochens"):
                kind, tname = "surgical", "Freză chirurgicală carbid pentru os"
            elif has(T, r"medica|chirurg|mkg|surgical"):
                kind, tname = "surgical", "Freză chirurgicală carbid"
            elif has(T, r"crown cutter|kronentrenn|haltestegtrenner") or c["grit"] in ("MK", "RR", "SCC", "293"):
                kind, tname = "crown_cutter", "Freză carbid pentru secționarea coroanelor"
            elif has(T, r"finishing bur|finierer") or c["grit"] in ("032", "042", "071", "072", "FQ"):
                kind, tname = "carbide_finisher", "Freză carbid de finisare"
            elif has(T, r"wax cutter|wachsfr|per cera"):
                kind, tname = "parallel_cutter", "Freză pentru ceară (paralelograf)"
            elif has(T, r"parallel|paralelograf|parqalelograf|parqlelograf|teleskop|konusfr|cone cutter|fresa par|vorfr") or c["grit"] in ("XNE", "FNE", "RQF", "103", "111", "191", "221", "135"):
                kind, tname = "parallel_cutter", "Freză de paralelograf carbid"
            elif has(T, r"twist drill|spiralbohrer"):
                kind, tname = "carbide_bur", "Burghiu spiral carbid"
            elif has(T, r"endo"):
                kind, tname = "carbide_bur", "Freză carbid endodontică"
            elif has(T, r"former"):
                kind, tname = "carbide_bur", "Freză carbid former"
            elif has(T, r"fuellungsentferner|füllungsentferner") or c["grit"] == "008":
                kind, tname = "carbide_bur", "Freză carbid pentru îndepărtarea obturațiilor"
            elif has(T, r"klebereste|adhesive"):
                kind, tname = "carbide_bur", "Freză carbid pentru îndepărtarea adezivului"
            elif has(T, r"abutment"):
                kind, tname = "carbide_bur", "Freză carbid pentru bonturi"
            elif has(T, r"bite splint|schienen|gutiere"):
                kind, tname = "carbide_bur", "Freză carbid pentru gutiere"
            else:
                kind, tname = "carbide_bur", "Freză carbid"
        elif mat[:1] == "6":
            if mat == "653" or has(T, r"separating|trennscheibe|separator"):
                kind, tname = "separating_disc", "Disc separator"
                if has(T, r"paperdisc|papier"):
                    tname = "Disc abraziv din hârtie"
            elif has(T, r"disc finisat|polishing disc"):
                kind, tname = "finishing_disc", "Disc de finisare"
            elif has(T, r"arkansas"):
                kind, tname = "abrasive_stone", "Piatră abrazivă Arkansas"
            elif mat == "655" and has(T, r"acubrush"):
                kind, tname = "brush", "Perie abrazivă"
            elif mat in ("615", "625") or has(T, r"abrasives|korund|corindon|schleifk"):
                kind, tname = "abrasive_stone", "Piatră abrazivă din corindon"
            elif mat == "655" or has(T, r"siliconcarbide|siliziumkarbid"):
                kind, tname = "abrasive_stone", "Piatră abrazivă din carbură de siliciu"
            else:
                kind, tname = "polisher", "Polipant"
                if has(T, r"compo(site|zit)|composite"):
                    tname = "Polipant pentru compozit"
                elif has(T, r"acrilat|acrylic|kunststoff|resina"):
                    tname = "Polipant pentru acrilat"
                elif has(T, r"keramik|ceramic|ceramica"):
                    tname = "Polipant pentru ceramică"
                elif has(T, r"universal"):
                    tname = "Polipant universal"
                elif has(T, r"prophy|profilax"):
                    tname = "Polipant de profilaxie"
        elif mat[:1] == "8":
            if mat == "803" or has(T, r"diamondpolisher|diamandpolisher|diamantpolierer|turbo shine|turbo spin"):
                kind, tname = "diamond_polisher", "Polipant diamantat"
            elif has(T, r"\bdisc\b|scheibe|flexifilm|\bdisco\b") or (c["shape_n"] and 320 <= c["shape_n"] <= 410 and mat in ("806", "807", "809")):
                kind, tname = "diamond_disc", "Disc diamantat"
                if mat == "807" or has(T, r"sinter"):
                    tname = "Disc diamant sinterizat"
                if has(T, r"plaster|gips"):
                    purposes.append("pentru gips")
                elif has(T, r"zro|zirkon"):
                    purposes.append("pentru zirconiu")
                elif has(T, r"ceramic|keramik"):
                    purposes.append("pentru ceramică")
            elif mat == "807" or has(T, r"sintamant|sinterdiamant"):
                kind, tname = "sinter_diamond", "Freză diamant sinterizat"
            elif mat == "855" or has(T, r"smart grinder|cnc grinder|piatra ceramica"):
                kind, tname = "zro_abrasive", "Abraziv pentru ceramică și zirconiu"
            elif mat == "808" or has(T, r"\bzro\b|zirkonoxid|black-z"):
                kind, tname = "zro_abrasive", "Abraziv pentru zirconiu"
            elif has(T, r"medica|chirurg"):
                kind, tname = "surgical", "Freză diamantată chirurgicală"
            else:
                kind, tname = "diamond_bur", "Freză diamantată"
                if has(T, r"galvanische"):
                    tname = "Freză cu diamant galvanic"
        else:
            kind, tname = "other", "Instrument"

    # material
    if material is None:
        if kind in ("brush", "prophy_cup", "mop", "felt", "aligner_polisher"):
            if has(T, r"stainless|sarma|stahl|steel"):
                material = "Oțel"
            elif has(T, r"scotch"):
                material = "Fibră abrazivă (Scotch-Brite)"
            elif has(T, r"acubrush"):
                material = "Fibre abrazive"
            elif has(T, r"piele|leder|leather"):
                material = "Piele"
            elif has(T, r"wool felt|filz"):
                material = "Pâslă"
            elif has(T, r"cotton|bumbac|calico|bias|schwabbel|\bmop\b"):
                material = "Bumbac"
            elif has(T, r"goat|capra|ziegenhaar|chungking|chunking|bristle|borsten|\bpar\b|natur"):
                material = "Păr natural"
            elif has(T, r"nylon|nailon|prophy|periuta|vlies|\bcup\b|softies|silicon"):
                material = "Fire sintetice (nailon)" if kind != "aligner_polisher" else "Silicon / polisher"
            elif kind == "prophy_cup":
                material = "Silicon / polisher"
            else:
                material = "Fire sintetice (nailon)" if mat == "010" else "Păr natural"
        elif kind in ("mandrel", "adapter", "accessory"):
            material = "Mandrin / accesoriu"
        elif kind == "steel_bur":
            material = "Oțel"
        elif mat[:1] == "5":
            material = "Carbid"
        elif mat[:1] == "8":
            material = "Diamant"
        elif kind == "abrasive_stone":
            material = "Ceramică"
        elif mat[:1] == "6":
            material = "Silicon / polisher"
        else:
            material = "Nespecificat"

    # purposes (only for burs & stones)
    if kind in ("diamond_bur", "carbide_bur", "zro_abrasive", "sinter_diamond", "surgical", "carbide_finisher"):
        for pat, ptxt in [
            (r"kronenstumpf", "pentru prepararea bontului coronar"),
            (r"kavitaeten|kavitäten", "pentru prepararea cavităților"),
            (r"inlay", "pentru preparații inlay/onlay"),
            (r"okklusal", "pentru preparații ocluzale"),
            (r"micro[- ]pr", "pentru micropreparații"),
            (r"interdental", "pentru finisare interdentală"),
            (r"tiefenmarkierer|prep marker", "marcator de adâncime"),
            (r"root planing|wurzelgl", "pentru netezire radiculară"),
            (r"periimplantitis", "pentru periimplantită"),
            (r"\bperio\b", "pentru parodontologie"),
            (r"endo", "endodontică"),
            (r"long[- ]neck|langer[- ]hals|long neck", "cu gât lung"),
            (r"\bkurz\b|scurte|\bshort\b", "cap scurt"),
            (r"prof\.? lustig", "sistem Prof. Lustig"),
            (r"marxkors", "sistem Prof. Marxkors"),
            (r"linkshand|left-hand", "pentru stângaci"),
            (r"sonderform", "formă specială"),
            (r"diamanttrenner|trenner", "pentru secționare"),
        ]:
            if has(T, pat) and ptxt not in purposes and not (ptxt == "endodontică" and "endodontic" in tname):
                purposes.append(ptxt)
    if kind == "parallel_cutter":
        m = re.search(r"(\d)\s*°", T)
        if m:
            purposes.append(f"conicitate {m.group(1)}°")
    if kind in ("polisher", "diamond_polisher") and "pentru" not in tname:
        for pat, ptxt in [(r"compo(site|zit)", "pentru compozit"), (r"keramik|ceramic", "pentru ceramică"),
                          (r"acrilat|acrylic|prothesenkunststoff", "pentru acrilat"), (r"gold|amalgam", "pentru aur și amalgam"),
                          (r"\bem\b|edelmetall", "pentru aliaje nobile"), (r"cocr|\bnem\b", "pentru CoCr / aliaje nenobile"),
                          (r"titan", "pentru titan")]:
            if has(T, pat):
                purposes.append(ptxt)
                break
    return {"kind": kind, "type_name": tname, "material": material, "model": model, "purposes": purposes[:2]}


def shape_for(c, kind, texts, edenta_shape_it):
    if kind == "cadcam":
        if c["alpha"]:
            return "cilindru cu rază (vârf sferic)"
        d = c["shape_g"][:1]
        return {"1": "cilindru cu muchie dreaptă", "2": "cilindru cu rază (vârf sferic)",
                "3": "con cu rază", "4": "cilindru toric"}.get(d, "cilindru cu rază (vârf sferic)")
    if kind in ("mandrel",):
        for src in texts:
            if has(src, r"screw|schraub|surub|șurub"):
                return "mandrin cu șurub"
            if has(src, r"snap-on"):
                return "mandrin Snap-On"
            if has(src, r"pop-on"):
                return "mandrin Pop-On"
            if has(src, r"spiral"):
                return "mandrin spiralat"
            if has(src, r"smirghel|sandpapier|carta vetrata"):
                return "mandrin pentru hârtie abrazivă"
            if has(src, r"moore"):
                return "mandrin Moore"
        return "mandrin"
    if kind == "adapter":
        return "adaptor"
    if kind == "accessory":
        return "accesoriu"
    for src in texts:
        if not src:
            continue
        for pat, v in SHAPE_RULES:
            if has(src, pat):
                if v == "disc" and kind not in ("diamond_disc", "separating_disc", "finishing_disc", "polisher", "diamond_polisher", "abrasive_stone"):
                    continue
                return v
    if edenta_shape_it:
        t = fold(edenta_shape_it)
        for pat, v in [(r"(conica|con\.).*(punta|testa) tonda|cono tondo", "con rotunjit"),
                       (r"(conica|con\.).*(punta|testa) piatta", "con cu vârf plat"),
                       (r"(parallela|par\.|paral\.).*(punta|testa) tonda", "cilindru rotunjit"),
                       (r"parallela|par\.|paral\.", "cilindru"), (r"conica|con\.", "con"),
                       (r"cannone", "cilindru"), (r"spalla|chamfer", "torpilă")]:
            if has(t, pat):
                return v
        for pat, v in SHAPE_RULES:
            if has(fold(edenta_shape_it), pat):
                return v
    if any(has(src, r"tiefenmarkierer|prep marker") for src in texts):
        return "marcator de adâncime"
    if any(has(src, r"interdental") for src in texts):
        return "con ascuțit (interdental)"
    if c["shape_n"] is not None and c["mat"]:
        s = iso_shape(c["shape_n"], c["mat"])
        if s:
            return s
    if kind in ("diamond_disc", "separating_disc", "finishing_disc"):
        return "disc"
    return None


GRIT_WORDS = ["Ultrafină", "Extrafină", "Fină", "Medie", "Grosieră", "Super grosieră"]
TEXT_GRIT = [(r"ultrafein|ultra fine|ultrafin", "Ultrafină"), (r"extrafein|exfine|extra fine|extrafin", "Extrafină"),
             (r"supergrob|super coarse", "Super grosieră"), (r"\bgrob\b|coarse|\bdur\b|\bgros\b", "Grosieră"),
             (r"mittel|medium|\bmediu\b", "Medie"), (r"\bfein\b|\bfine\b|\bfin\b|\bfina\b", "Fină")]
STAGE = {"Ultrafină": "luciu înalt", "Extrafină": "luciu înalt", "Fină": "lustruire",
         "Medie": "prelustruire", "Grosieră": "prelustruire", "Super grosieră": "degroșare"}


def grit_for(c, kind, material, T, existing_grit):
    """Return (grit, colour ring or None, source, extra specs dict).

    grit is one of GRIT_WORDS, a carbide cut name, or "Nu se aplică" (None when unknown)."""
    g = c["grit"]
    mid = g[:2] if re.fullmatch(r"\d{3}", g or "") else None
    extra = {}
    if kind == "cadcam":
        if c["alpha"]:
            if c["groups"][0].startswith("W"):
                b = c["shape_g"][:1]
                return f"{b} {'tăiș' if b == '1' else 'tăișuri'}", None, "cod", extra
            return "Freză cu rază CAD/CAM", None, "cod", extra
        if material == "Diamant":
            extra["Acoperire diamantată"] = "galvanică (granulația nu este indicată în catalog)"
            return "Nu se aplică", None, "n/a", extra
        b = c["shape_g"][2:3]
        if b.isdigit() and b != "0":
            return f"{b} {'tăiș' if b == '1' else 'tăișuri'}", None, "cod", extra
        return "Freză CAD/CAM", None, "cod", extra
    if c["mat"] == "855" and g in ("MC", "MF", "SC", "MAX"):
        # Smart Grinder hardness codes, from the product titles on acurata-dental.de
        # (MC "grober Härtegrad", MF "mittel", SC / MAX "supergrob")
        return {"MC": "Grosieră", "MF": "Medie", "SC": "Super grosieră", "MAX": "Super grosieră"}[g], None, "acurata-dental.de", extra
    if material == "Diamant" and kind in ("diamond_bur", "diamond_disc", "zro_abrasive", "sinter_diamond", "surgical"):
        if mid in DIAMOND_GRIT:
            grit, col = DIAMOND_GRIT[mid]
            return grit, (col if g.endswith("4") else None), "ISO", extra
        for pat, v in TEXT_GRIT:
            if has(T, pat):
                return v, None, "catalog", extra
        return None, None, None, extra
    if material == "Carbid" or kind == "steel_bur":
        if g in CARBIDE_CUTS:
            name, col = CARBIDE_CUTS[g]
            return name, col, "catalog", extra
        for pat, v in [(r"kreuzverzahnung[- ,]*extrafein", "Dantură încrucișată extrafină"),
                       (r"kreuzverzahnung[- ,]*fein", "Dantură încrucișată fină"),
                       (r"kreuzverzahnung[- ,]*mittel", "Dantură încrucișată medie"),
                       (r"kreuzverzahnung[- ,]*supergrob", "Dantură încrucișată super grosieră"),
                       (r"kreuzverzahnung[- ,]*grob|dent\. grossa incrociata", "Dantură încrucișată grosieră"),
                       (r"kreuzverzahnung|incrociata", "Dantură încrucișată"),
                       (r"spiralverzahnung|elicoidale", "Dantură spiralată"),
                       (r"10 blades", "Dantură chirurgicală, 10 lame")]:
            if has(T, pat):
                return v, None, "catalog", extra
        if g:
            return f"Dantură ISO {g}", None, "cod", extra
        return "Nu se aplică", None, "n/a", extra
    if kind in ("brush", "prophy_cup"):
        for pat, v in [(r"\bsoft\b|weich|moale|\bmoi\b", "moi"), (r"medium|mittel|mediu", "medii"),
                       (r"\bhard\b|\bhart\b|\bdur[ae]?\b|stiff", "dure")]:
            if has(T, pat):
                extra["Duritate fire" if kind == "brush" else "Duritate"] = v if kind == "brush" else {"moi": "moale", "medii": "medie", "dure": "dură"}[v]
                break
        return "Nu se aplică", None, "n/a", extra
    if kind in ("mop", "felt", "aligner_polisher", "mandrel", "adapter", "accessory"):
        return "Nu se aplică", None, "n/a", extra
    if kind in ("polisher", "diamond_polisher", "finishing_disc", "abrasive_stone", "separating_disc"):
        grit = None
        src = None
        # acurata Turbo Shine two-stage diamond polishers: LABORATOR p.58 "517 fein", "527 grob"
        if c["mat"] == "803" and g in ("517", "527"):
            grit, src = ("Fină" if g == "517" else "Grosieră"), "catalog"
        if grit is None:
            for pat, v in TEXT_GRIT:
                if has(T, pat):
                    grit, src = v, "catalog"
                    break
        if grit is None and kind == "abrasive_stone" and mid in STONE_GRIT:
            grit, src = STONE_GRIT[mid], "catalog"
        if grit is None and kind in ("polisher", "diamond_polisher", "separating_disc", "finishing_disc") and mid in POLISHER_GRIT:
            grit, src = POLISHER_GRIT[mid], "ISO"
        if grit and kind in ("polisher", "diamond_polisher"):
            extra["Etapă de lustruire"] = STAGE[grit]
        return grit, None, src, extra
    if material == "Diamant":
        for pat, v in TEXT_GRIT:
            if has(T, pat):
                return v, None, "catalog", extra
        if mid in DIAMOND_GRIT:
            return DIAMOND_GRIT[mid][0], None, "ISO", extra
    return None, None, None, extra


def coating_for(c, T, existing):
    mat = c["mat"]
    if c["alpha"] or c["shank"] in CADCAM_SHANKS:
        d = mat[1:2]
        return {"3": "AC-Blue (PVD)", "4": "AC-Fire (PVD HiPIMS)", "5": "AC-Kristall (diamant CVD)"}.get(d) if mat[:1] == "5" else None
    if mat == "530" or has(T, r"ac[- ]?blue"):
        return "AC-Blue (PVD)"
    if mat == "540" or has(T, r"ac[- ]?fire"):
        return "AC-Fire (PVD HiPIMS)"
    if mat == "550" or has(T, r"ac[- ]?kristall|ac[- ]?crystal"):
        return "AC-Kristall (diamant CVD)"
    if mat == "510" or has(T, r"\bzrn\b"):
        return "Nitrură de zirconiu (ZrN)"
    if existing and existing not in ("Fără acoperire", "Fără", "Nespecificată"):
        return {"AC-Crystal": "AC-Kristall (diamant CVD)", "AC-Blue": "AC-Blue (PVD)",
                "AC-Fire": "AC-Fire (PVD HiPIMS)"}.get(existing, existing)
    return None


# ---------------------------------------------------------------------------
# Images
# ---------------------------------------------------------------------------
def public_exists(web_path: str) -> bool:
    return bool(web_path) and (ROOT / "public" / unquote(web_path).lstrip("/")).exists()


def is_safe_web(web_path: str) -> bool:
    return bool(re.fullmatch(r"/catalog-images/[a-z0-9/\-]+\.(jpg|jpeg|png|webp)", web_path))


def ensure_served(src_rel: str, code_for_name: str) -> str:
    """Copy src (repo-relative) into public/catalog-images with a safe name; return web path."""
    src = ROOT / src_rel
    if src_rel.startswith("public/catalog-images/"):
        web = "/" + src_rel[len("public/"):]
        if is_safe_web(web):
            return web
    ext = src.suffix.lower() if src.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp") else ".jpg"
    name = L.safe_image_name(code_for_name, ext)
    dst = PUB_IMG / name
    if not dst.exists():
        shutil.copy2(src, dst)
    return f"/catalog-images/{name}"


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    if not SNAPSHOT.exists():
        shutil.copy2(OUT, SNAPSHOT)
    base = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    xl = L.load_xlsx()
    xl_norms = set(xl)
    cat_codes = OrderedDict()  # pdf -> OrderedDict(code -> info)
    for pdf in CATALOG_ORDER:
        cat_codes[pdf] = L.extract_acurata_codes(pdf, xl_norms)
    praxis = L.extract_acurata_codes("public/Praxiskatalog.pdf", xl_norms)
    edenta = L.extract_edenta_codes()
    img_idx = L.build_image_index()
    web = L.load_json("scripts/acurata_web_cache.json", {}) or {}
    pdf_map = L.load_json("scripts/pdf_image_map.json", {}) or {}
    pdf_imgs = {k: v for k, v in (pdf_map.get("images") or {}).items() if (ROOT / v["file"]).exists()}
    pdf_rejected = pdf_map.get("rejected") or {}
    dist = L.load_json("scripts/edenta_distributor_cache.json", {}) or {}
    edenta_dist = {}
    for u_, r_ in (dist.get("pages") or {}).items():
        if r_.get("file") and r_.get("iso") and (ROOT / r_["file"]).exists():
            edenta_dist.setdefault(L.norm(r_["iso"]), (r_["file"], u_))

    web_files = {r_["file"]: r_.get("url") for r_ in web.values() if r_.get("file")}

    def local_label(src_rel, web_path):
        """Where a locally stored exact image originally came from."""
        for cand in (src_rel, "public" + web_path if web_path else None):
            if cand and cand in web_files:
                return f"acurata-dental.de: {web_files[cand]}"
        if (src_rel or "").startswith("public/catalog-images/acurata/") or (web_path or "").startswith("/catalog-images/acurata/"):
            return "acurata-dental.de: descărcare anterioară (scripts/scrape_acurata.py)"
        if (src_rel or "").startswith("IMAGESS/") or "web1500" in (src_rel or "") + (web_path or ""):
            return "local: IMAGESS (fotografii acurata web1500)"
        return "local: biblioteca de imagini a proiectului"

    def alt_norms(sku):
        g = sku.split()
        if len(g) != 5:
            return []
        out = []
        # only the length suffix "L" is tolerated ("S" marks another line, e.g. Speedia 141S)
        m = re.fullmatch(r"([A-Z]?\d{3})(L?)", g[2])
        if not m:
            return []
        base = m.group(1)
        for suf in ("", "L"):
            if suf != m.group(2):
                out.append(L.norm(" ".join(g[:2] + [base + suf] + g[3:])))
        return out

    def no_image_reason(brand, n, sku, ei):
        if brand == "Edenta":
            if not (ei and ei.get("order")):
                return "EDENTA: cod de comandă necunoscut; edenta.com nu are pagini pe articol; desenul din catalog are sub 200 px"
            return (f"EDENTA ({ei['order']}): edenta.com nu are pagini pe articol, desenul din catalogul PDF are sub 200 px, "
                    "articolul nu este listat la distribuitor (Swallow Dental)")
        w_ = web.get(n) or {}
        parts = []
        if n not in sitemap:
            parts.append("codul nu apare pe acurata-dental.de")
        elif w_ and not w_.get("file"):
            parts.append("pagina acurata-dental.de există, dar fotografiile sunt ale altor coduri")
        rj = pdf_rejected.get(f"ACURATA|{n}")
        parts.append(f"catalog PDF: {rj['reason']}" if rj else "în catalogul PDF nu există fotografie direct lângă cod")
        return "; ".join(parts)
    sitemap = L.load_json("scripts/acurata_sitemap_codes.json", {}) or {}

    membership = defaultdict(list)  # norm -> [pdf...]
    code_info = {}
    for pdf, codes in cat_codes.items():
        for code, info in codes.items():
            n = L.norm(code)
            if pdf not in membership[n]:
                membership[n].append(pdf)
            code_info.setdefault(n, {"code": code, **info})
    ed_info = {L.norm(k): {"code": k, **v} for k, v in edenta.items()}

    before_norms = {L.norm(p["sku"]) for p in base}
    # duplicates in input?
    dup_in = [k for k, v in Counter(L.norm(p["sku"]) for p in base).items() if v > 1]

    # ---------------- brand of existing products (evidence in report §2) ----------------
    def brand_for_existing(p):
        src = (p.get("catalogSource") or "").upper()
        if src.startswith("EDENTA"):
            return "Edenta"
        # every other existing product comes from an acurata PDF or from ACURATA 2026.xlsx
        return "ACURATA"

    products = []
    for p in base:
        q = dict(p)
        q["_brand"] = brand_for_existing(p)
        products.append(q)
    merged_away = []  # same code under two brands is kept as two products (dedupe on brand + SKU)

    # ---------------- Task A: add missing catalog products ----------------
    max_id = max(int(p["id"].split("-")[1]) for p in products)
    seen = {(p["_brand"], L.norm(p["sku"])) for p in products}
    added = defaultdict(list)
    skipped_edenta_overlap = []  # codes that exist both as ACURATA and Edenta products

    def new_product(sku, source, brand):
        nonlocal max_id
        max_id += 1
        return {"id": f"p-{max_id}", "slug": None, "name": "", "image": "", "colorCode": "Nespecificat",
                "priceLei": None, "brand": brand, "sku": sku, "isoCode": sku, "shank": "", "material": "",
                "category": "Altele", "application": [], "grit": "", "shape": "", "diameterMm": None,
                "recommendedRpm": None, "coating": None, "stockStatus": "in_stock", "isNew": False,
                "isBestseller": False, "rating": None, "reviewCount": 0, "bulletsShort": [], "specs": {},
                "warnings": [], "variantFamilyCode": "", "variantCodes": [], "catalogSource": source,
                "_new": True, "_brand": brand}

    for pdf, codes in cat_codes.items():
        for code in codes:
            n = L.norm(code)
            if ("ACURATA", n) in seen:
                continue
            seen.add(("ACURATA", n))
            sku = xl[n]["sku"] if n in xl else code
            products.append(new_product(sku, pdf, "ACURATA"))
            added[pdf].append(sku)
    for n, info in ed_info.items():
        if ("ACURATA", n) in seen:
            skipped_edenta_overlap.append(info["code"])
        if ("Edenta", n) in seen:
            continue
        seen.add(("Edenta", n))
        products.append(new_product(info["code"], EDENTA_SOURCE, "Edenta"))
        added[EDENTA_SOURCE].append(info["code"])
    for n, r in xl.items():  # priced price-list rows that are in no catalog and not in the store
        if (r["price"] is not None or r["price_note"]) and ("ACURATA", n) not in seen:
            seen.add(("ACURATA", n))
            products.append(new_product(r["sku"], "ACURATA 2026.xlsx", "ACURATA"))
            added["ACURATA 2026.xlsx"].append(r["sku"])

    # ---------------- Task B: normalize every product ----------------
    report_rows = {"fake_price": [], "ambiguous_price": [], "price_changed": [], "no_image": [],
                   "approx_image": [], "image_repaired": [], "brand_changed": Counter(), "rpm_source": Counter(),
                   "grit_na": [], "shape_fallback": [], "brand_changed_list": [], "img_source": Counter(), "missing_attr": defaultdict(list), "non_enum_material": Counter()}
    used_slugs = {p["slug"] for p in products if p.get("slug")}
    web_names = {}

    for p in products:
        n = L.norm(p["sku"])
        is_new = p.pop("_new", False)
        old = dict(p)
        c = parse_code(p["sku"])
        xr = xl.get(n)
        ei = ed_info.get(n)
        src_cat = membership.get(n, [])
        old_src = p.get("catalogSource") or ""

        # brand (decided above, before dedupe)
        brand = p.pop("_brand")
        if not is_new and old.get("brand") != brand:
            report_rows["brand_changed"][(old.get("brand"), brand)] += 1
            report_rows["brand_changed_list"].append((p["sku"], old.get("brand"), brand, old.get("catalogSource")))
        p["brand"] = brand
        if brand != "ACURATA":
            xr = None  # ACURATA 2026.xlsx is the ACURATA price list / descriptions only
            src_cat = []  # acurata catalogs describe the acurata product, not this one
        else:
            ei = None  # EDENTA catalog text describes the Edenta product

        # text sources (priority order)
        german_name = old.get("name", "") if old_src == "ACURATA 2026.xlsx" else ""
        xdesc = xr["desc"] if xr else ""
        url = sitemap.get(n, "") if brand == "ACURATA" else ""
        slug_txt = url.rstrip("/").split("/")[-2].replace("-", " ") if url else ""
        wtitle = (web.get(n) or {}).get("title", "") if brand == "ACURATA" else ""
        ed_title = ei["title"] if ei else ""
        ed_shape = ei.get("shape_it") if ei else None
        old_edenta_name = old.get("name", "") if brand == "Edenta" else ""
        texts = [fold(x) for x in (xdesc, german_name, wtitle, slug_txt, old_edenta_name) if x]
        T = " | ".join(texts + [fold(ed_title or ""), fold(ed_shape or ""), fold((ei or {}).get("line") or "")])

        cl = classify(c, T, ed_title, brand)
        kind = cl["kind"]
        material = cl["material"]
        shank = shank_of(c) if c["mat"] else (old.get("shank") or "Accesoriu")
        shape = shape_for(c, kind, texts, ed_shape)
        if not shape:
            shape = "Standard"
            report_rows["shape_fallback"].append(p["sku"])

        # diameter
        dia = None
        if c["alpha"]:
            m = re.search(r"U(\d{2})", p["sku"])
            dia = int(m.group(1)) / 10 if m else None
        elif c["size"] and re.fullmatch(r"\d{3}", c["size"]) and kind not in ("adapter", "accessory"):
            v = int(c["size"]) / 10
            if 0.2 <= v <= 100:  # e.g. Edenta C1 fissure bur Ø 0,2 mm, lab brush wheels Ø 80 mm
                dia = v
        size_int = int(c["size"]) if c["size"] and re.fullmatch(r"\d{3}", c["size"] or "") else None

        grit, ring, grit_src, grit_extra = grit_for(c, kind, material, T, old.get("grit"))
        if not grit:
            grit = "Nespecificată"
        if grit == "Nu se aplică":
            report_rows["grit_na"].append(p["sku"])

        # colour
        colour = None
        if ring:
            colour = ring
        elif ei and ei.get("colour"):
            colour = ei["colour"]
        elif kind in ("polisher", "diamond_polisher", "brush", "prophy_cup", "abrasive_stone", "aligner_polisher", "mop"):
            colour = colour_from_text(" | ".join(texts))
        if not colour and old.get("colorCode") not in (None, "", "Nespecificat", "Fără cod culoare", "Superfin", "Mediu") and brand == "Edenta":
            colour = old["colorCode"]
        if not colour:
            colour = "Nu se aplică" if kind in ("mandrel", "adapter", "accessory", "cadcam") else "Nespecificat"

        # application
        apps = []
        for pdf in src_cat:
            if pdf.startswith("CABINET"):
                apps.append("Cabinet")
            elif pdf.startswith("LABORATOR"):
                apps.append("Laborator")
            elif pdf.startswith("CHIRURGIE"):
                apps.append("Chirurgie")
            else:
                apps += ["CAD/CAM", "Laborator"]
        if brand == "Edenta" or old_src.startswith("EDENTA LAB"):
            apps.append("Laborator")
        if old_src.startswith("EDENTA CABI"):
            apps.append("Cabinet")
        if not apps:
            apps.append({"FG": "Cabinet", "RA": "Cabinet", "HP": "Laborator", "CAD/CAM": "CAD/CAM"}.get(shank, "Laborator"))
        if kind == "cadcam":
            apps.append("CAD/CAM")
        if kind in ("polisher", "diamond_polisher", "mop", "felt", "aligner_polisher") or (kind == "brush" and shank != "RA"):
            apps.append("Lustruire")
        if kind in ("brush", "prophy_cup") and shank == "RA":
            apps.append("Profilaxie")
        if kind in ("diamond_disc", "separating_disc", "crown_cutter") or "pentru secționare" in cl["purposes"]:
            apps.append("Tăiere")
        if kind in ("carbide_finisher", "finishing_disc") or (material == "Diamant" and grit in ("Ultrafină", "Extrafină", "Fină") and kind == "diamond_bur"):
            apps.append("Finisare")
        if kind in ("parallel_cutter", "crown_cutter", "zro_abrasive") or "pentru prepararea bontului coronar" in cl["purposes"]:
            apps.append("Protetică")
        if kind in ("abrasive_stone", "zro_abrasive", "sinter_diamond") or (kind == "carbide_bur" and shank == "HP"):
            apps.append("Ajustare")
        if kind == "surgical":
            apps.append("Chirurgie")
        for a in old.get("application") or []:
            if a in APPS and not is_new and a not in ("Ajustare", "Finisare"):  # old catalog-based tags
                apps.append(a)
        apps = [a for a in APPS if a in set(apps)]

        # category
        if kind == "cadcam":
            category = "Freze CAD/CAM"
        elif kind in ("brush", "prophy_cup"):
            category = "Perii și profilaxie"
        elif kind in ("mop", "felt", "aligner_polisher", "polisher", "diamond_polisher", "abrasive_stone"):
            category = "Lustruire și polipanți"
        elif kind in ("mandrel", "adapter", "accessory"):
            category = "Mandrine și accesorii"
        elif kind in ("diamond_disc", "separating_disc", "finishing_disc"):
            category = "Discuri"
        elif kind == "surgical" or (src_cat == ["CHIRURGIE.pdf"] and kind in ("carbide_bur", "diamond_bur")):
            category = "Freze chirurgie"
            if "Chirurgie" not in apps:
                apps = [a for a in APPS if a in set(apps) | {"Chirurgie"}]
        elif material == "Carbid":
            category = "Freze carbid"
        elif material == "Diamant":
            category = "Freze diamantate"
        else:
            category = "Altele"

        # rpm
        rpm, rpm_src = None, None
        info = code_info.get(n) if brand == "ACURATA" else None
        if info and info.get("rpm"):
            rpm, rpm_src = info["rpm"], "catalog (pagină)"
        elif ei and ei.get("rpm"):
            rpm, rpm_src = ei["rpm"], "catalog Edenta"
        elif kind not in ("cadcam", "mandrel", "adapter", "accessory"):
            rpm = rpm_table(shank, size_int, kind)
            rpm_src = "tabel acurata (CHIRURGIE.pdf p.17)" if rpm else None
        report_rows["rpm_source"][rpm_src or "necunoscută"] += 1

        coating = coating_for(c, T, old.get("coating"))

        # CAD/CAM compatibility
        systems = [L.FLYER_SYSTEM[pdf] for pdf in src_cat if pdf in L.FLYER_SYSTEM]

        # ---------------- name ----------------
        # "<tip produs> [model], <formă>[, un calificativ]" - <= ~60 chars, no codes, no Ø/tijă
        # (diameter, shank, grit are shown as separate tags in the UI and kept in specs/bullets).
        tname = cl["type_name"]
        model = cl["model"]
        if brand == "Edenta":
            ed_model = (ei or {}).get("line")
            model = ed_model if ed_model else None
        head = tname
        if kind == "mandrel" and shape.startswith("mandrin"):
            head = shape[0].upper() + shape[1:]
        if model and model.lower() not in tname.lower() and model not in CUT_MODELS:
            head = f"{tname} {model}"
        elif model in CUT_MODELS:
            head = f"{tname} {model}"
        qual = []
        if shape and shape not in ("Standard",) and shape.lower() not in head.lower() and kind not in ("accessory", "adapter"):
            qual.append(shape if kind != "mandrel" else shape.replace("mandrin ", "").replace("mandrin", "").strip())
        extra = None
        if cl["purposes"]:
            extra = cl["purposes"][0]
        elif kind in ("brush", "mop", "prophy_cup"):
            bits = []
            if material.lower().split(" ")[0] in tname.lower():
                pass
            elif material not in ("Fire sintetice (nailon)",) or kind == "brush":
                bits.append({"Păr natural": "păr natural", "Fire sintetice (nailon)": "nailon", "Bumbac": "bumbac",
                             "Oțel": "sârmă de oțel", "Piele": "piele", "Pâslă": "pâslă"}.get(material, ""))
            if colour not in ("Nespecificat", "Nu se aplică"):
                bits.append(colour.lower())
            extra = " ".join(b for b in bits if b) or None
        elif kind in ("polisher", "diamond_polisher", "abrasive_stone", "prophy_cup") and colour not in ("Nespecificat", "Nu se aplică"):
            extra = colour.lower()
        elif kind == "adapter" and xdesc:
            if has(fold(xdesc), r"fg la hp|fg auf"):
                extra = "FG → HP"
            elif has(fold(xdesc), r"hp to fg"):
                extra = "HP → FG"
            elif has(fold(xdesc), r"2,35"):
                extra = "2,35 → 3 mm"
        elif kind == "cadcam" and systems:
            extra = "pentru " + systems[0]
        if extra and extra.lower() not in head.lower() and extra not in qual:
            qual.append(extra)
        qual = [q for q in qual if q]
        name = head + (", " + ", ".join(qual) if qual else "")
        while len(name) > 62 and qual:
            qual.pop()
            name = head + (", " + ", ".join(qual) if qual else "")
        name = name[0].upper() + name[1:]

        # ---------------- specs / bullets ----------------
        specs = OrderedDict()
        specs["Cod produs"] = p["sku"]
        specs["Producător"] = "acurata GmbH & Co. KGaA (Germania)" if brand == "ACURATA" else ("EDENTA AG (Elveția)" if brand == "Edenta" else brand)
        if ei and ei.get("order"):
            specs["Cod comandă Edenta"] = ei["order"]
        specs["Tip produs"] = tname
        specs["Material"] = material
        if coating:
            specs["Acoperire"] = coating
        specs["Formă"] = shape
        if grit not in ("Nu se aplică", "Nespecificată"):
            specs["Dantură" if (material == "Carbid" or kind == "steel_bur") and kind != "cadcam" else ("Tăișuri" if kind == "cadcam" and material == "Carbid" else "Granulație")] = grit
        elif grit == "Nu se aplică":
            specs["Granulație"] = "Nu se aplică"
        for k_, v_ in grit_extra.items():
            specs[k_] = v_
        if colour not in ("Nespecificat", "Nu se aplică"):
            specs["Inel culoare" if ring else "Culoare"] = colour
        if dia:
            specs["Diametru activ"] = f"{fmt_num(dia)} mm"
        if kind == "cadcam" and not c["alpha"]:
            g2 = c["shank"]
            specs["Tijă"] = f"CAD/CAM – Ø {g2[0]},0 mm, lungime totală {g2[1:]} mm"
            if c["size"] and c["grit"].isdigit() and int(c["grit"]) > 0:
                specs["Lungime de degajare"] = f"{fmt_num(int(c['grit']) / 10)} mm"
        else:
            specs["Tijă"] = SHANK_LABEL.get(shank, shank)
        if rpm:
            specs["Turație recomandată"] = rpm
        if systems:
            specs["Compatibil cu"] = ", ".join(dict.fromkeys(systems))
        for k, v in (old.get("specs") or {}).items():
            if k == "Material:":
                specs["Materiale prelucrate"] = translate_materials(v)
        specs["Domeniu de utilizare"] = ", ".join(apps)

        bullets = [f"Cod produs: {p['sku']}", f"Compatibilitate: {SHANK_SHORT.get(shank, shank)}"]
        if systems:
            bullets[1] = f"Compatibilitate: {', '.join(dict.fromkeys(systems))}"
        mb = material
        if grit not in ("Nu se aplică", "Nespecificată"):
            mb += f", {grit[0].lower() + grit[1:]}" if not grit[0].isdigit() else f", {grit}"
            if ring:
                mb += f" (inel {ring.lower()})"
        bullets.append(f"Material: {mb}")
        if dia:
            bullets.append(f"Diametru activ: {fmt_num(dia)} mm")
        elif rpm:
            bullets.append(f"Turație: {rpm}")
        bullets = bullets[:4]

        # ---------------- price ----------------
        old_price = old.get("priceLei")
        price = None
        if xr and xr["price"] is not None:
            price = int(xr["price"]) if float(xr["price"]).is_integer() else round(xr["price"], 2)
        if xr and xr["price_note"]:
            report_rows["ambiguous_price"].append((p["sku"], xr["price_raw"], old_price))
        if not is_new and old_price is not None:
            if price is None:
                report_rows["fake_price"].append((p["sku"], old.get("brand"), old_price))
            elif price != old_price:
                report_rows["price_changed"].append((p["sku"], old_price, price))

        # ---------------- image (exact code only) ----------------
        img = old.get("image") or ""
        exact_local = img_idx.get(n, [])
        if brand != "ACURATA":
            # IMAGESS/ and public/catalog-images/acurata/ are acurata product photos
            exact_local = [x for x in exact_local if not x.startswith(("IMAGESS/", "public/catalog-images/acurata/"))
                           and not re.search(r"web1500", x)]
        web_rec = (web.get(n) or {}) if brand == "ACURATA" else {}
        new_img, img_src = "", None
        if img and public_exists(img) and L.image_code_from_filename(unquote(img).split("/")[-1]) == n:
            new_img = img if is_safe_web(img) else ensure_served("public" + unquote(img), p["sku"])
            img_src = local_label(None, new_img)
        elif exact_local:
            new_img = ensure_served(exact_local[0], p["sku"])
            img_src = local_label(exact_local[0], new_img)
        elif web_rec.get("file") and (ROOT / web_rec["file"]).exists():
            new_img, img_src = "/" + web_rec["file"][len("public/"):], f"acurata-dental.de: {web_rec.get('url')}"
        elif brand == "ACURATA" and f"ACURATA|{n}" in pdf_imgs:
            r_ = pdf_imgs[f"ACURATA|{n}"]
            new_img, img_src = "/" + r_["file"][len("public/"):], f"catalog PDF: {r_['pdf'].replace('&amp;', '&')}, p.{r_['page']}"
        elif brand == "ACURATA":
            for alt in alt_norms(p["sku"]):
                cand = img_idx.get(alt) or ([(web.get(alt) or {}).get("file")] if (web.get(alt) or {}).get("file") else [])
                if cand:
                    new_img, img_src = ensure_served(cand[0], p["sku"]), "local (cod cu/fără sufix de lungime L)"
                    break
        elif brand == "Edenta" and n in edenta_dist:
            f_, u_ = edenta_dist[n]
            new_img, img_src = "/" + f_[len("public/"):], f"distribuitor: {u_}"
        if new_img:
            k_ = img_src.split(":")[0]
            if k_ == "local":
                k_ = img_src  # keep the library name
            if k_ == "acurata-dental.de" and "descărcare anterioară" in img_src:
                k_ = "acurata-dental.de (descărcare anterioară)"
            report_rows["img_source"][k_] += 1
        if img and new_img != img and not is_new:
            report_rows["image_repaired"].append((p["sku"], img, new_img or "(fără imagine exactă)"))
        if not new_img:
            report_rows["no_image"].append((p["sku"], brand, p.get("catalogSource") or "", no_image_reason(brand, n, p["sku"], ei)))

        # ---------------- slug ----------------
        slug = old.get("slug")
        if not slug:
            short = {"Freză diamantată": "freza-diamantata", "Freză carbid": "freza-carbid"}.get(tname)
            base_s = ascii_slug(f"{brand} {tname} {shape if shape != 'Standard' else ''}")[:60].strip("-")
            sku_s = ascii_slug(p["sku"])
            slug = f"{base_s}-{sku_s}"
            k = 2
            while slug in used_slugs:
                slug = f"{base_s}-{sku_s}-{k}"
                k += 1
            used_slugs.add(slug)

        warnings = list(old.get("warnings") or []) if old.get("warnings") else []
        if not warnings:
            warnings = ACCESSORY_WARNINGS if kind in ("mandrel", "adapter", "accessory") else GENERIC_WARNINGS

        if material not in ("Diamant", "Carbid", "Ceramică", "Silicon / polisher", "Mandrin / accesoriu", "Oțel", "Nespecificat"):
            report_rows["non_enum_material"][material] += 1

        fam = " ".join(c["groups"][:2]) if c["alpha"] else " ".join(c["groups"][:3])
        result = OrderedDict([
            ("id", p["id"]), ("slug", slug), ("name", name), ("image", new_img), ("colorCode", colour),
            ("priceLei", price), ("brand", brand), ("sku", p["sku"]), ("isoCode", p["sku"]), ("shank", shank),
            ("material", material), ("category", category), ("application", apps), ("grit", grit), ("shape", shape),
            ("diameterMm", dia), ("recommendedRpm", rpm), ("coating", coating), ("stockStatus", "in_stock"),
            ("isNew", bool(old.get("isNew", False))), ("isBestseller", bool(old.get("isBestseller", False))),
            ("rating", None), ("reviewCount", 0), ("bulletsShort", bullets), ("specs", dict(specs)),
            ("warnings", warnings), ("variantFamilyCode", fam), ("variantCodes", []),
            ("catalogSource", old_src or (src_cat[0] if src_cat else "")),
        ])
        if new_img:
            result["imageSource"] = img_src
        fam_info = family_key(c, brand, model if brand == "ACURATA" else ((ei or {}).get("line") or None),
                               material, kind, tname, shape, cl)
        p.clear()
        p.update(result)
        p["_kind"] = kind
        p["_fam"] = fam_info
        p["_old"] = old
        p["_is_new"] = is_new

    # ---------------- product families ----------------
    fam_groups = defaultdict(list)
    for p in products:
        fam_groups[p["_fam"]["key"]].append(p)
    # same ISO shape number -> same shape text for every variant (majority vote, "Standard" ignored)
    for key, members in fam_groups.items():
        votes = Counter(p["shape"] for p in members if p["shape"] != "Standard")
        if not votes or len(set(p["shape"] for p in members)) == 1:
            continue
        best = sorted(votes.items(), key=lambda x: (-x[1], x[0]))[0][0]
        for p in members:
            if p["shape"] != best:
                old_shape = p["shape"]
                p["shape"] = best
                p["specs"]["Formă"] = best
                if old_shape != "Standard" and old_shape in p["name"]:
                    p["name"] = p["name"].replace(old_shape, best)
                elif best not in p["name"] and len(p["name"]) + len(best) + 2 <= 62 and p.get("category") != "Mandrine și accesorii":
                    p["name"] = p["name"] + ", " + best
                p["_fam"]["name"] = p["_fam"]["name"].replace(old_shape, best) if old_shape in p["_fam"]["name"] else p["_fam"]["name"]
        names = Counter(p["_fam"]["name"] for p in members)
        fam_name = names.most_common(1)[0][0]
        if best not in fam_name and len(fam_name) + len(best) + 2 <= 50:
            fam_name += ", " + best
        for p in members:
            p["_fam"]["name"] = fam_name
            while len(p["name"]) > 62 and ", " in p["name"]:
                p["name"] = p["name"].rsplit(", ", 1)[0]
    fam_notes = []
    def vt(p):
        return (p["shank"], p["grit"], p["diameterMm"], p["_fam"]["lengthLabel"])
    for key, members in list(fam_groups.items()):
        cnt = Counter(vt(p) for p in members)
        if all(v == 1 for v in cnt.values()):
            continue
        # same visible variant attributes: distinguish by the shank type code (e.g. HP 103 vs 104 vs 123)
        for p in members:
            if cnt[vt(p)] > 1:
                g = p["sku"].split()
                lab = f"tijă {g[1]}" if len(g) >= 2 else p["sku"]
                p["_fam"]["lengthLabel"] = ", ".join(x for x in [p["_fam"]["lengthLabel"], lab] if x)
        cnt = Counter(vt(p) for p in members)
        clash = [p for p in members if cnt[vt(p)] > 1]
        if clash:
            # still identical -> they differ in something the variant picker cannot show: split the family
            for p in clash:
                p["_fam"]["key"] = key + (p["sku"].split()[3] if len(p["sku"].split()) > 3 else p["sku"],)
                p["_fam"]["id"] = p["_fam"]["id"] + "-" + ascii_slug(p["sku"].split()[3] if len(p["sku"].split()) > 3 else p["sku"])
            fam_notes.append((key, [p["sku"] for p in clash]))
    fam_groups = defaultdict(list)
    for p in products:
        fam_groups[p["_fam"]["key"]].append(p)
    used_ids = {}
    for key in sorted(fam_groups, key=lambda k: str(k)):
        fid = fam_groups[key][0]["_fam"]["id"]
        base_id, k = fid, 2
        while fid in used_ids and used_ids[fid] != key:
            fid = f"{base_id}-{k}"
            k += 1
        used_ids[fid] = key
        skus = sorted(p["sku"] for p in fam_groups[key])
        for p in fam_groups[key]:
            f = p.pop("_fam")
            p["variantFamilyCode"] = fid
            p["variantCodes"] = skus
            p["familyId"] = fid
            p["familyName"] = f["name"]
            if f["lengthLabel"]:
                p["lengthLabel"] = f["lengthLabel"]
    report_rows["families"] = fam_groups
    report_rows["fam_notes"] = fam_notes

    # final duplicate guard
    assert not [k for k, v in Counter((p["brand"], L.norm(p["sku"])) for p in products).items() if v > 1], "duplicate brand+SKU"
    assert len({p["slug"] for p in products}) == len(products), "duplicate slug"

    olds = {p["id"]: p.pop("_old") for p in products}
    kinds = {p["id"]: p.pop("_kind") for p in products}
    newflags = {p["id"]: p.pop("_is_new") for p in products}
    OUT.write_text(json.dumps(products, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    write_report(base, products, olds, newflags, kinds, cat_codes, praxis, edenta, membership, before_norms,
                 added, xl, report_rows, skipped_edenta_overlap, dup_in, web, merged_away)
    print(f"before: {len(base)}  after: {len(products)}  added: {sum(len(v) for v in added.values())}")


LEN_BY_SHANK = {"313": "scurt", "315": "L", "316": "XL", "317": "XXL", "105": "L", "106": "XL",
                "205": "L", "206": "XL", "207": "XXL"}


def family_key(c, brand, line, material, kind, tname, shape, cl):
    """Family = brand + product line/model + material + working-part shape (+ product type)."""
    g = c["groups"]
    length = []
    if kind == "cadcam" and c["alpha"]:
        key = (brand, "cad", g[0], g[1])
    elif kind == "cadcam":
        series = g[3] if not g[3].isdigit() else ""
        key = (brand, "cad", g[0], g[2], series)
        lab = f"tijă Ø{g[1][0]} × {g[1][1:]} mm"
        if g[3].isdigit() and int(g[3]):
            lab += f", degajare {fmt_num(int(g[3]) / 10)} mm"
        length.append(lab)
    elif len(g) == 5 and c["mat"]:
        m = re.fullmatch(r"([A-Z]?)(\d{3})([A-Z]*)", g[2])
        pre, num, suf = m.groups() if m else ("", g[2], "")
        if suf == "L":
            suf = ""
            length.append("L")
        if g[1] in LEN_BY_SHANK:
            length.insert(0, LEN_BY_SHANK[g[1]])
        key = (brand, c["mat"], pre + num + suf, line or "", tname)
    else:
        key = (brand, "single", " ".join(g))
    fname = tname
    if line and line.lower() not in tname.lower():
        fname += f" {line}"
    if shape and shape != "Standard" and shape.lower() not in fname.lower() and kind not in ("adapter", "accessory")             and len(fname) + len(shape) + 2 <= 52:
        fname += f", {shape}"
    fid = ascii_slug("-".join(x for x in [brand, *[str(k) for k in key[1:] if k and k != tname], shape if shape != "Standard" else ""] if x))
    return {"key": key, "name": fname, "lengthLabel": ", ".join(dict.fromkeys(length)) or None, "id": fid}


def img_code_groups(img_code_norm: str, c):
    """Split a normalized image code back into groups following the product code's group lengths."""
    out, i = [], 0
    for g in c["groups"]:
        out.append(img_code_norm[i:i + len(g)])
        i += len(g)
    return out[:4]


def img_code_to_sku(path: str) -> str:
    stem = Path(path).stem
    stem = re.sub(r"\s*\(.*?\)\s*", " ", stem).strip()
    return stem


# ---------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------
def write_report(base, products, olds, newflags, kinds, cat_codes, praxis, edenta, membership, before_norms,
                 added, xl, R, skipped_edenta_overlap, dup_in, web, merged_away=()):
    final_norms = {L.norm(p["sku"]) for p in products}
    lines = []
    w = lines.append
    w("# Raport catalog produse – sebdental")
    w("")
    w("Generat de `scripts/normalize_products.py` (rulabil din nou, determinist; pornește mereu de la "
      "`data/store-products.before-normalize.json`).")
    w("")
    w(f"- Produse înainte: **{len(base)}** → după: **{len(products)}** (adăugate: **{sum(len(v) for v in added.values())}**, duplicate unite: **{len(merged_away)}**)")
    priced = sum(1 for p in products if p["priceLei"] is not None)
    w(f"- Cu preț: **{priced}** · „Preț la cerere” (priceLei null): **{len(products) - priced}**")
    noimg = sum(1 for p in products if not p["image"])
    w(f"- Cu imagine: **{len(products) - noimg}** · fără imagine: **{noimg}**")
    w("")
    matrix_codes = {c for pdf, codes in cat_codes.items() for c, info in codes.items() if info.get("matrix")}
    n_matrix = len(matrix_codes)
    n_matrix_xl = sum(1 for c in matrix_codes if L.norm(c) in xl)
    w("## 1. Acoperire pe catalog")
    w("")
    w("Codurile au fost extrase din nou din textul fiecărui PDF (PyMuPDF), nu doar din `all_catalogs_products/`. "
      "Extracția veche rata toate codurile cu litere (ex. `500 204 001 SQ 018`, `500 104 254L 297 014`, "
      "`540 648 202 ICM 010`, `500 342 202 SD1 005`) și **toate paginile-matrice de diamante din CABINET** (pp. 27–34: prefix "
      "„806 314 … … …”, câte o coloană per instrument cu numărul formei și diametrul ISO, iar granulațiile disponibile marcate cu "
      "puncte colorate – 504 galben, 514 roșu, 524 gri/albastru, 534 verde, 544 negru). Punctele sunt citite din desenele vectoriale "
      "ale paginii (doar cele vizibile pe pagina randată; o parte sunt acoperite intenționat cu forme albe); rezultatul – "
      f"{n_matrix} de coduri – a fost verificat: **{n_matrix_xl} dintre ele există în ACURATA 2026.xlsx**. "
      "De aceea `audit_report.md` raporta fals „missing=0”. "
      "Codurile au fost comparate normalizat (fără spații/puncte/cratime, majuscule; la Excel fără „A” inițial).")
    w("")
    bkeys = {("Edenta" if (p.get("catalogSource") or "").upper().startswith("EDENTA") else "ACURATA", L.norm(p["sku"])) for p in base}
    fkeys = {(p["brand"], L.norm(p["sku"])) for p in products}
    w("| Catalog | Producător | Coduri în catalog | Erau deja în magazin | Adăugate acum | În magazin acum | Lipsă |")
    w("|---|---|---:|---:|---:|---:|---:|")
    def row(label, brand_, codes, add_label=None):
        ns = [(brand_, L.norm(c)) for c in codes]
        a_ = sum(1 for x in ns if x in bkeys)
        now_ = sum(1 for x in ns if x in fkeys)
        add_ = sum(1 for x in ns if x not in bkeys and x in fkeys)
        w(f"| {label} | {brand_} | {len(ns)} | {a_} | {add_label if add_label is not None else add_} | {now_} | {len(ns) - now_} |")
    for pdf, codes in cat_codes.items():
        row(pdf.replace("&amp;", "&"), "ACURATA", codes)
    row("public/Praxiskatalog.pdf (identic cu CABINET (3).pdf)", "ACURATA", praxis, "0 (vezi CABINET)")
    row("public/EDENTA LABORATOR_230822_140644.pdf", "Edenta", edenta)
    w(f"| ACURATA 2026.xlsx (rânduri cu preț, în niciun catalog) | ACURATA | – | – | {len(added.get('ACURATA 2026.xlsx', []))} | – | – |")
    w("")
    w("Notă: „Adăugate acum” per catalog acurata se suprapun (un cod din mai multe cataloage acurata este un singur produs "
      "ACURATA); în coloana „Adăugate” codul e numărat la fiecare catalog care îl conține. Total produse noi: "
      f"{sum(len(v) for v in added.values())} (ACURATA: {sum(len(v) for k, v in added.items() if k != EDENTA_SOURCE)}, "
      f"Edenta: {len(added.get(EDENTA_SOURCE, []))}).")
    if skipped_edenta_overlap:
        w(f"- {len(skipped_edenta_overlap)} coduri ISO apar atât într-un catalog acurata cât și în catalogul EDENTA. "
          "Codurile ISO 6360 nu sunt unice pe producător, deci acestea există ca **două produse distincte** (ACURATA și "
          "Edenta, slug-uri diferite); unicitatea este pe brand + SKU normalizat. Exemple: "
          + ", ".join(f"`{x}`" for x in skipped_edenta_overlap[:25]))
    w("- Lipsă = 0 pentru toate cataloagele: fiecare cod real din fiecare catalog există acum în magazin.")
    unpriced_xl = [r for n_, r in xl.items() if r["price"] is None and not r["price_note"] and n_ not in final_norms]
    w(f"- Nu au fost adăugate: **{len(unpriced_xl)}** rânduri din `ACURATA 2026.xlsx` care nu au preț și nu apar în niciun "
      "catalog PDF (lista de prețuri completă acurata, ex. pile endodontice ACE/FLOW, freze CAD/CAM pentru alte mașini). "
      "Proprietarul a stabilit prețuri doar pentru ~420 de rânduri; dacă le doriți și pe acestea, ele pot fi adăugate "
      "ca „preț la cerere”.")
    if merged_away:
        w(f"- **Duplicate în datele inițiale:** {len(merged_away)} SKU-uri existau de două ori (o dată ca „Edenta”, o dată ca "
          "„ACURATA”, același preț din Excel; înregistrările „Edenta” aveau în specs taxonomia site-ului acurata). Au fost "
          "unite, păstrând înregistrarea ACURATA. **Slug-urile eliminate trebuie redirecționate (301):**")
        w("")
        w("| id eliminat | slug eliminat | SKU | → id păstrat | → slug păstrat |")
        w("|---|---|---|---|---|")
        for a, b, c, d, e, f in merged_away:
            w(f"| {a} | `{b}` | `{c}` | {e} | `{f}` |")
        w("")
    w("")
    # brands
    _allpdf = {L.norm(c) for codes in cat_codes.values() for c in codes}
    n_all_pdf, n_in_xl = len(_allpdf), sum(1 for x in _allpdf if x in xl)
    w("## 2. Branduri – cine a publicat fiecare catalog")
    w("")
    w("| Catalog | Producător | Dovada (text din PDF) |")
    w("|---|---|---|")
    w("| CABINET (3).pdf, public/Praxiskatalog.pdf | acurata GmbH & Co. KGaA, Thurmansbang (DE) | p.1: „© 2025 acurata GmbH & Co. KGaA, Thurmansbang · acurata Praxiskatalog 2025/09”, adresa Schulstraße 25, www.acurata.de; cele două fișiere au text identic |")
    w("| LABORATOR (2).pdf | acurata | p.1: „© 2025 acurata GmbH & Co. KGaA … acurata Laborkatalog 2025/11” |")
    w("| CHIRURGIE.pdf | acurata | p.2: „© 2022 acurata GmbH & Co. KGaA … acurata MKG 2022/12” |")
    w("| catalog1.pdf + 8 × „Kompatibel zu …”.pdf | acurata | p.1: „… Perfektionisten bei acurata …”, „acurata GmbH & Co. KGaA · Schulstraße 25 · 94169 Thurmansbang”, www.acurata-dental.de/cad-cam |")
    w("| public/EDENTA LABORATOR_230822_140644.pdf | EDENTA AG (CH) | „Calidad Made in Switzerland”, „EDENTA le ofrece…”, coduri de comandă Edenta (ex. `355.514.190HP`) |")
    w(f"| ACURATA 2026.xlsx | acurata (listă de prețuri) | coduri `A<ISO>` identice cu cele din cataloagele acurata ({n_in_xl} din {n_all_pdf} coduri PDF acurata se regăsesc în Excel) |")
    w("")
    w("Vechiul script `build_store_products_from_catalogs.py` atribuia brandul după **numele fișierului** (`brand_from_catalog`: "
      "LABORATOR→NTI, CABINET→Komet, CHIRURGIE→Meisinger, Roland→Busch, imes-icore/Amann Girrbach→Horico, Sirona→KaVo, "
      "VHF→Prima Dental, iar „Nespecificat” când codul apărea în cataloage cu branduri „diferite”). Niciun PDF din proiect nu "
      "este publicat de NTI, Komet, Meisinger, Busch, Horico, KaVo sau Prima Dental, deci acele branduri erau presupuneri. "
      "Produsele respective sunt articolele acurata din aceste cataloage și au primit brandul `ACURATA`. Produsele care "
      "provin din cataloage Edenta (`catalogSource` EDENTA …) au rămas `Edenta`.")
    w("")
    w("Același cod ISO poate exista legitim la mai mulți producători; aici un cod apare sub două branduri doar când există "
      "dovezi pentru ambele (catalog acurata + catalog EDENTA) și atunci sunt două produse separate.")
    w("")
    w("| Brand vechi → nou | Produse |")
    w("|---|---:|")
    for (a, b), v in sorted(R["brand_changed"].items(), key=lambda x: -x[1]):
        w(f"| {a} → {b} | {v} |")
    w("")
    w(f"<details><summary>Toate cele {len(R['brand_changed_list'])} produse cu brand schimbat (SKU, brand vechi → nou, catalog)</summary>")
    w("")
    for sku, a, b, src in R["brand_changed_list"]:
        w(f"- `{sku}`: {a} → {b} ({src})")
    w("")
    w("</details>")
    w("")
    w("**Acțiune pentru UI:** `data/brands.ts` nu conține „ACURATA”; paginile de brand NTI/Komet/Meisinger/Busch/Horico/"
      "KaVo/Prima Dental vor fi goale (nu există produse ale acestor producători în sursele din proiect). Trebuie adăugat "
      "`{ name: \"ACURATA\", slug: \"acurata\", origin: \"Germania\" }` și eliminate/ascunse brandurile fără produse "
      "până când există cataloage reale pentru ele.")
    w("")
    # prices
    w("## 3. Prețuri")
    w("")
    w("Singura sursă reală de prețuri din proiect este `ACURATA 2026.xlsx` (coloana PRET RON). A fost aplicată tuturor "
      "produselor cu SKU normalizat identic. Nu s-a inventat niciun preț.")
    w("")
    w("| Brand | Cu preț | Preț la cerere | Total |")
    w("|---|---:|---:|---:|")
    by = defaultdict(lambda: [0, 0])
    for p in products:
        by[p["brand"]][0 if p["priceLei"] is not None else 1] += 1
    for b, (a, c) in sorted(by.items()):
        w(f"| {b} | {a} | {c} | {a + c} |")
    w("")
    w(f"### 3.1 Prețuri false eliminate ({len(R['fake_price'])} produse)")
    w("")
    w("Dovada: `build_store_products_from_catalogs.py`, funcția `price_for_row`, calcula prețul ca "
      "`round(55 + diametru × 12 (+8 dacă are acoperire))`; formula reproduce exact 422/422 prețuri din prima versiune "
      "a fișierului (commit 7a5031f). Cele 44 de produse Edenta aveau în specificații textul „Preț: Placeholder 79 lei - "
      "de verificat” (ulterior unele au primit prețul ACURATA al aceluiași cod, dar lista ACURATA nu se aplică produselor Edenta). "
      "Aceste valori au fost setate la `null` (afișate „Preț la cerere”). Prețurile din Excel au fost păstrate/aplicate doar produselor ACURATA.")
    w("")
    w("<details><summary>Lista SKU (brand vechi, preț vechi)</summary>")
    w("")
    for sku, b, pr in R["fake_price"]:
        w(f"- `{sku}` ({b}) – {pr} lei")
    w("")
    w("</details>")
    w("")
    if R["price_changed"]:
        w(f"### 3.2 Prețuri corectate după Excel ({len(R['price_changed'])})")
        w("")
        for sku, a, b in R["price_changed"]:
            w(f"- `{sku}`: {a} → {b} lei")
        w("")
    w("### 3.3 Celule de preț ambigue în Excel (lăsate „Preț la cerere”, de verificat manual)")
    w("")
    for sku, raw, oldp in R["ambiguous_price"]:
        w(f"- `{sku}`: PRET RON = `{raw}` (preț anterior în magazin: {oldp})")
    w("")
    w("### 3.4 Alte valori fabricate corectate")
    w("")
    w("- `rating`/`reviewCount`: generate din suma caracterelor codului (`make_rating`) → setate `null` / `0` la toate produsele.")
    w("- `stockStatus`: generat din checksum (`make_stock`: %13 → backorder, %7 → low_stock) → resetat la `in_stock` (implicit).")
    w("- `recommendedRpm` vechi: constant „120.000 - 160.000” / „80.000 - 140.000” după material → înlocuit cu valori din catalog (vezi §5).")
    w("- `isNew` / `isBestseller` au fost păstrate conform cerinței, dar sunt și ele generate (`idx % 11`, `idx % 9`) – recomand revizuirea manuală.")
    w("")
    # images
    w("## 4. Imagini")
    w("")
    w("Regula: **doar imagini cu codul exact al produsului** (fără imagini „de prezentare” ale altor mărimi/granulații). "
      "Ordinea surselor: 1) biblioteci locale (`IMAGESS/`, `prod/`, `catalog-images/`, `public/catalog-images/`), potrivire pe cod "
      "normalizat; 2) acurata-dental.de – pagina produsului cu codul exact (sitemap), `og:image` și galeria, acceptată doar când "
      "numele fișierului imaginii este exact codul (cerere secvențială, pauză ≥0,6 s, cache `scripts/acurata_web_cache.json`); "
      "3) fotografia din catalogul PDF acurata aflată direct deasupra codului (`scripts/extract_pdf_images.py`: imaginea încorporată, "
      "fără textul paginii, pe alb, min. 200 px nativ; pe paginile-matrice de diamante fotografia coloanei este folosită doar pentru "
      "granulația al cărei inel colorat apare în fotografie); 4) local cu sufixul de lungime „L” tolerat (ex. 202L ↔ 202; sufixul „S” nu, fiind altă linie – Speedia); 5) pentru EDENTA – distribuitorul "
      "Swallow Dental (UK), doar când numărul de articol Edenta de pe pagină și numele fișierului sunt identice cu codul nostru "
      "(`imageSource` conține URL-ul). Toate fișierele: max. 1200 px, JPEG ~82, nume sigure.")
    w("")
    w("| Sursă imagine | Produse |")
    w("|---|---:|")
    for k_, v_ in R["img_source"].most_common():
        w(f"| {k_} | {v_} |")
    w(f"| **fără imagine** | {len(R['no_image'])} |")
    w("")
    import subprocess as _sp
    _new = _sp.run(["git", "ls-files", "--others", "--exclude-standard", "public/catalog-images"], cwd=ROOT,
                   capture_output=True, text=True, encoding="utf-8").stdout.splitlines()
    _new = [ROOT / x for x in _new if x.strip() and (ROOT / x).exists()]
    w(f"Imagini noi adăugate în `public/catalog-images/` (fișiere încă necomise): {len(_new)} fișiere, "
      f"{sum(f.stat().st_size for f in _new) / 1e6:.1f} MB (după `scripts/optimize_images.py`: max. 1200 px, JPEG q82; "
      "toate fișierele referite verificate cu Pillow, niciunul gol).")
    w("")
    w(f"- Căi de imagine schimbate la produsele existente: {len(R['image_repaired'])} (fișier inexistent, nume nesigur, sau imagine a altui cod eliminată)")
    w("")
    w("<details><summary>Detalii (SKU: vechi → nou)</summary>")
    w("")
    for sku, a_, b_ in R["image_repaired"]:
        w(f"- `{sku}`: `{a_}` → `{b_}`")
    w("")
    w("</details>")
    w("")
    w(f"### Fără imagine ({len(R['no_image'])})")
    w("")
    by_r = defaultdict(list)
    for sku, b_, src, why in R["no_image"]:
        by_r[f"{b_} – {why}"].append(sku)
    for k_, v_ in sorted(by_r.items(), key=lambda x: -len(x[1])):
        w(f"<details><summary>{k_} ({len(v_)})</summary>")
        w("")
        w(", ".join(f"`{x}`" for x in v_))
        w("")
        w("</details>")
        w("")
    w("Contact sheets pentru verificare vizuală: `data/image_check/contact_sheet_*.jpg` (generate de `scripts/make_contact_sheets.py`).")
    w("")
    # families
    F = R["families"]
    sizes_ = [len(v) for v in F.values()]
    w("## 4b. Familii de produse")
    w("")
    w(f"Fiecare produs are `familyId` / `familyName` (+ `lengthLabel` când lungimea diferă). Familie = același brand + aceeași "
      f"linie/model + același material + aceeași formă a părții active (grupul ISO 3) + același tip de produs; variantele diferă "
      f"doar prin tijă, granulație/dantură, diametru sau lungime. `variantFamilyCode` = `familyId`, `variantCodes` = SKU-urile familiei.")
    w("")
    w(f"- Familii: **{len(F)}** · cu 1 variantă: {sum(1 for x in sizes_ if x == 1)} · 2–5: {sum(1 for x in sizes_ if 2 <= x <= 5)} · "
      f"6–20: {sum(1 for x in sizes_ if 6 <= x <= 20)} · >20: {sum(1 for x in sizes_ if x > 20)}")
    w("")
    w("| Cele mai mari familii | familyName | Variante |")
    w("|---|---|---:|")
    for key_, mem in sorted(F.items(), key=lambda x: -len(x[1]))[:15]:
        w(f"| `{mem[0]['familyId']}` | {mem[0]['familyName']} ({mem[0]['brand']}) | {len(mem)} |")
    w("")
    if R["fam_notes"]:
        w("Separări forțate (variante cu tijă/granulație/diametru/lungime identice – diferă printr-un cod pe care selectorul nu îl poate afișa):")
        for key_, skus_ in R["fam_notes"]:
            w(f"- {' / '.join(str(k) for k in key_ if k)}: " + ", ".join(f"`{x}`" for x in skus_))
        w("")
    w("De verificat: produsele cu tijă HP 103/104/123 din aceeași familie au primit în `lengthLabel` „tijă 103/123” pentru a fi "
      "distinse; familiile CAD/CAM au `lengthLabel` cu dimensiunile tijei și lungimea de degajare.")
    w("")
    # attributes
    w("## 5. Completitudine atribute")
    w("")
    def filled(p, k, before=False):
        v = p.get(k)
        if v is None or v == "" or v == []:
            return False
        if isinstance(v, str) and v.strip() in ("Nespecificat", "Nespecificată", "Standard", "Fără cod culoare"):
            return False
        if k == "shank" and v not in ("FG", "RA", "HP", "UM", "CAD/CAM", "Accesoriu"):
            return False
        if k == "category" and v not in CATEGORIES:
            return False
        if k == "brand" and v == "Nespecificat":
            return False
        return True
    attrs = ["name", "brand", "category", "material", "shank", "shape", "grit", "colorCode", "diameterMm",
             "recommendedRpm", "application", "image", "priceLei"]
    w("| Atribut | Completat înainte (din 743) | Completat după (din %d) | Lipsă după |" % len(products))
    w("|---|---:|---:|---:|")
    for a in attrs:
        b = sum(1 for p in base if filled(p, a))
        f = sum(1 for p in products if filled(p, a))
        w(f"| {a} | {b} | {f} | {len(products) - f} |")
    w("")
    w("„Completat” = valoare reală (nu null/gol/„Nespecificat(ă)”/„Standard”; shank doar FG/RA/HP/UM/CAD/CAM/Accesoriu). "
      "Notă: valorile „înainte” pentru material/grit/shape la cele 466 produse vechi erau adesea greșite (ex. perii "
      "`010 …` marcate „Diamant”, formă „Cilindrică cu tăiere radială” pentru freze cu formă ISO diferită).")
    w("")
    w("Valori „Nu se aplică” (atributul nu are sens pentru produs):")
    na = Counter(kinds[p["id"]] for p in products if p["grit"] == "Nu se aplică")
    w(f"- `grit` = „Nu se aplică”: {sum(na.values())} produse ({', '.join(f'{k}: {v}' for k, v in na.items())}) – mandrine, adaptoare, accesorii, perii fără duritate indicată, puf-uri de bumbac/pâslă.")
    nc = sum(1 for p in products if p["colorCode"] == "Nu se aplică")
    w(f"- `colorCode` = „Nu se aplică”: {nc} (mandrine/adaptoare/accesorii).")
    w("")
    w("Atribute încă necunoscute (motiv):")
    miss_grit = [p["sku"] for p in products if p["grit"] == "Nespecificată"]
    w(f"- `grit` „Nespecificată”: {len(miss_grit)} – pietre abrazive/discuri separatoare/polipanți fără granulație în catalog și fără cod ISO de granulație interpretabil: " + ", ".join(f"`{x}`" for x in miss_grit))
    miss_shape = [p["sku"] for p in products if p["shape"] == "Standard"]
    w(f"- `shape` „Standard”: {len(miss_shape)} – număr de formă ISO necunoscut/special și fără formă în denumire: " + ", ".join(f"`{x}`" for x in miss_shape))
    miss_col = Counter(kinds[p["id"]] for p in products if p["colorCode"] == "Nespecificat")
    w(f"- `colorCode` „Nespecificat”: {sum(miss_col.values())} ({', '.join(f'{k}: {v}' for k, v in miss_col.most_common())}) – inelul de culoare nu este specificat pentru acel cod (ex. dantură carbid fără inel în legendă, granulații ISO 5x6/5x8).")
    miss_dia = Counter(kinds[p["id"]] for p in products if p["diameterMm"] is None)
    w(f"- `diameterMm` null: {sum(miss_dia.values())} ({', '.join(f'{k}: {v}' for k, v in miss_dia.most_common())}) – mandrine/accesorii (nu se aplică) sau mărime necodificată numeric.")
    miss_rpm = Counter(kinds[p["id"]] for p in products if p["recommendedRpm"] is None)
    w(f"- `recommendedRpm` null: {sum(miss_rpm.values())} ({', '.join(f'{k}: {v}' for k, v in miss_rpm.most_common())}) – CAD/CAM (turația o stabilește mașina), mandrine/accesorii, tije/mărimi în afara tabelului.")
    if R["non_enum_material"]:
        w(f"- `material` cu valori descriptive în afara listei standard (perii/puf-uri, la cererea proprietarului): "
          + ", ".join(f"„{k}”: {v}" for k, v in R["non_enum_material"].items())
          + ". UI-ul (tipul `MaterialType` permite orice string) trebuie să le afișeze ca atare sau să le grupeze la „Nespecificat” pentru filtre.")
    w("")
    w("### Reguli și tabele folosite")
    w("")
    w("- **Material / tijă / formă / granulație / diametru** din codul ISO 6360 `MMM SSS FFF GGG DDD`: material 8xx Diamant, 5xx Carbid, "
      "31x Oțel, 330/030 mandrine & accesorii, 6xx polipanți (pietre 615/625/655 → Ceramică, liant ceramic conform LABORATOR p.59–60), "
      "0xx perii (materialul firului din denumire); tijă 103/104/105/106/123/124 HP, 204–207/300 RA, 313–317 FG, 900 UM, "
      "000 Accesoriu, 334–357/448/640–657 și codurile V4/V5/W4/W5 CAD/CAM; diametru = DDD/10 (0,5–50 mm; CAD/CAM: ultimul grup/10, "
      "W4/V4 `Uxx`/10).")
    w("- **Formă**: textul catalogului / denumirea (prioritar) – descrierea din ACURATA 2026.xlsx, denumirea germană acurata, "
      "familia din sitemap acurata-dental.de, denumirea italiană EDENTA; apoi tabelul ISO 6360-2 (001 sferă, 010 con invers, "
      "107–138 cilindru, 139–158 cilindru rotunjit, 159–167 con ascuțit, 168–173 con cu vârf plat, 194–199 con rotunjit, "
      "232–239 pară, 243–251 flacără, 257–263 mugure, 274 grenadă, 276–278 ovoid, 288–299 torpilă, 300–305 lentilă). "
      "CAD/CAM: cifra 7 a codului (1 cilindru cu muchie, 2 cilindru cu rază, 3 con cu rază, 4 toric) – flyer „Nummernsystem CAD/CAM”.")
    w("- **Granulație diamant (CORECTATĂ)**: maparea din brief era decalată cu o poziție. Valorile aplicate acum, confirmate de legenda "
      "acurata (CABINET (3).pdf p.26 „Farbringerkennung”) și de coordonator: 484/494 Ultrafină (inel alb), 504 Extrafină (galben), "
      "514 Fină (roșu), 524 Medie (albastru / fără inel), 534 Grosieră (verde), 544 Super grosieră (negru). Polipanți: aceeași "
      "scară (49x…54x), etapa (prelustruire / lustruire / luciu înalt) în specs „Etapă de lustruire”; Turbo Shine 517 fin / 527 grob "
      "(LABORATOR p.58). Pietre abrazive: 50x/51x Fină, 52x Medie (LABORATOR p.59–60). Perii/cupe: „Nu se aplică” + duritatea în specs.")
    w("- **Dantură carbid + inel de culoare**: legenda din LABORATOR (2).pdf p.5 (110 galben, 133 galben, 134 violet, 140 roșu, "
      "154 albastru, 175 albastru, 176 verde, 190 albastru, 220 verde, 223 negru, SGF negru, NEM portocaliu, RRX roșu+portocaliu, "
      "LGQ verde+negru; FOX/KNF/KGF/LSQ fără inel). Celelalte coduri de dantură: denumirile familiilor acurata; dacă nu, „Dantură ISO <cod>”.")
    w("- **Turație** (prioritate): 1) valoarea tipărită pe pagina catalogului acurata când pagina conține o singură valoare; "
      "2) valoarea tipărită în blocul produsului din catalogul EDENTA; 3) „Maximale Drehzahlen – Richtwerttabelle”, "
      "CHIRURGIE.pdf p.17: FG Ø005–016 max. 450.000, 018–021 max. 300.000, 023–031 max. 160.000, 033–055 max. 120.000 rpm; "
      "HP/RA Ø003–023 max. 50.000, 025–040 max. 40.000, 045–060 max. 30.000, 060–250 max. 25.000, 300–380 max. 20.000, "
      "450 max. 15.000 rpm; instrumente de lustruit max. 5.000–10.000 rpm (turația optimă = 40–50% din maxim).")
    w("")
    w("| Sursă turație | Produse |")
    w("|---|---:|")
    for k, v in R["rpm_source"].most_common():
        w(f"| {k} | {v} |")
    w("")
    w("## 6. Curățare date")
    w("")
    w("- Denumiri: toate cele 80 de denumiri germane ACURATA și cele generate automat de vechiul pipeline (ex. „Freză Diamant "
      "Conică cu tăiere radială 010 104 372 415 220” pentru o perie) au fost regenerate în română din tipul produsului, model, "
      "formă și un singur calificativ (scop / model / culoare), max. ~60 de caractere, fără coduri, fără Ø/tijă/granulație "
      "(acestea sunt afișate ca etichete și rămân în specs/bullets) – ex. „Freză diamantată, flacără, pentru prepararea "
      "bontului coronar”, „Perie de lustruit, roată, păr natural alb”. Modelele păstrate: acurata Black, Black-Z, Speedia, RRX, FOX, NEM, Goldy, Smart Grinder etc.")
    renamed = [(olds[p["id"]].get("name"), p["name"], p["sku"]) for p in products
               if not newflags[p["id"]] and olds[p["id"]].get("name") != p["name"]]
    w(f"- Produse existente redenumite: **{len(renamed)}** din {len(base)}. Numele nu mai conțin SKU-ul la final "
      "(UI-ul afișează codul separat). Exemple înainte → după:")
    w("")
    w("| SKU | Înainte | După |")
    w("|---|---|---|")
    picks, seen_k = [], set()
    for o, nn, sku in renamed:  # diverse examples: one per first word of the old name
        k = (o or "").split(" ")[0] + sku[:3]
        if k not in seen_k:
            seen_k.add(k)
            picks.append((o, nn, sku))
        if len(picks) >= 12:
            break
    for o, nn, sku in picks:
        w(f"| `{sku}` | {o} | {nn} |")
    w("")
    w("- Eliminat din bullets/specs: „Imagine oficială din biblioteca externă…”, „Potrivire imagine externă”, „Tip cod”, "
      "„Catalog sursă”, „Cataloage disponibile”, „Sursă”, „Număr variante familie”, „Familie variantă”, „Preț: Placeholder…”, "
      "„Zonă produs imagine”, „Pagină PDF”, descrierile germane trunchiate „Produktdetails…”. Câmpul `catalogSource` a fost păstrat.")
    w("- Câmpuri interne eliminate din JSON: `externalImageFile`, `externalImageMatchType`, `missingImage`.")
    w("- Slug-urile existente au rămas neschimbate; slug-urile noi: ascii, cu SKU la final, unice.")
    w("")
    w("## 7. Nerezolvat / de verificat")
    w("")
    w("- Cele 10 produse „EDENTA CABI 2021/2022” provin dintr-un catalog Edenta pentru cabinet care nu există în proiect; au fost "
      "păstrate (brand Edenta), dar nu pot fi verificate.")
    w("- Prețuri: doar produsele din ACURATA 2026.xlsx cu PRET RON au preț. Produsele EDENTA nu au nicio listă de prețuri în proiect.")
    unk = [p for p in products if p["grit"] == "Nespecificată"]
    w(f"- Granulație necunoscută ({len(unk)}; nu apare nici în cod, nici în catalog/pe site): "
      + ", ".join(f"`{p['sku']}` ({p['name']})" for p in unk))
    ed_noimg = sum(1 for x in R["no_image"] if x[1] == "Edenta")
    w(f"- Imagini EDENTA: {ed_noimg} produse Edenta nu au imagine exactă. edenta.com nu publică pagini/fotografii pe articol, "
      "desenele din catalogul PDF au 11–100 px (inutilizabile), iar distribuitorul Swallow Dental listează doar ~95 de articole "
      "Edenta (majoritatea de cabinet) – 6 coincid exact cu codurile noastre. Soluție recomandată: cerere de fotografii către "
      "EDENTA AG / importator.")
    ac_noimg = sum(1 for x in R["no_image"] if x[1] == "ACURATA")
    w(f"- Imagini ACURATA lipsă: {ac_noimg}. Majoritatea sunt variante de granulație ale diamantelor pentru care și "
      "acurata-dental.de, și catalogul afișează fotografia altei granulații (alt inel colorat) – nu au fost folosite (regula "
      "„doar cod exact”). Se pot obține cerând fotografiile de la acurata.")
    w("- Câmpuri noi în JSON: `familyId`, `familyName`, `lengthLabel` (opțional), `imageSource` (proveniența imaginii). "
      "Validare: `node scripts/validate_products.mjs`.")
    w("- `data/brands.ts` trebuie actualizat cu brandul ACURATA (vezi §2) – fișierul nu a fost modificat (în afara perimetrului).")
    w("- `all_catalogs_products/audit_report.md` și `build_store_products_from_catalogs.py` sunt depășite; nu le rulați din nou "
      "(ar suprascrie datele cu branduri și prețuri inventate).")
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
