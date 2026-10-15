"""
Download code-exact product images from acurata-dental.de for catalog codes that
have no image anywhere in the local image libraries.

Politeness: one connection, sequential requests, >= 0.6 s pause between requests,
product pages are streamed and closed as soon as <head> (og:image) has been read.
An image is accepted only when the og:image file name equals the product code
(e.g. ".../500 204 001 SQ 018.jpg" for 500 204 001 SQ 018) -> code-exact.

Results are cached in scripts/acurata_web_cache.json so reruns never refetch.
Images are saved to public/catalog-images/acurata/<code-dashed>.jpg (same
convention as scripts/scrape_acurata.py).

Usage: python scripts/fetch_acurata_images.py [--limit N]
"""
import gzip
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import unquote

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog_lib as L  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
ROOT = L.ROOT
CACHE = ROOT / "scripts" / "acurata_web_cache.json"
SITEMAP_CACHE = ROOT / "scripts" / "acurata_sitemap_codes.json"
IMG_DIR = ROOT / "public" / "catalog-images" / "acurata"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) sebdental-catalog-sync (contact: shop owner)"}
DELAY = 0.6
S = requests.Session()
S.headers.update(UA)


def load_sitemap() -> dict:
    if SITEMAP_CACHE.exists():
        return json.loads(SITEMAP_CACHE.read_text(encoding="utf-8"))
    idx = S.get("https://acurata-dental.de/sitemap.xml", timeout=30).text
    sm = {}
    for loc in re.findall(r"<loc>(.*?)</loc>", idx):
        time.sleep(DELAY)
        c = S.get(loc, timeout=60).content
        try:
            c = gzip.decompress(c)
        except OSError:
            pass
        for u in re.findall(r"<loc>(.*?)</loc>", c.decode("utf-8")):
            last = unquote(u.rstrip("/").split("/")[-1])
            n = L.norm(last)
            if re.match(r"^[0-9A-Z]{9,}$", n):
                sm.setdefault(n, u)
    SITEMAP_CACHE.write_text(json.dumps(sm, indent=0, sort_keys=True), encoding="utf-8")
    return sm


def read_head(url: str) -> str:
    with S.get(url, timeout=30, stream=True) as r:
        if r.status_code != 200:
            return ""
        buf = b""
        for chunk in r.iter_content(16384):
            buf += chunk
            if b"</head>" in buf or len(buf) > 400_000:
                break
        return buf.decode("utf-8", "replace")


def meta(html: str, prop: str) -> str:
    m = re.search(r'<meta\s+(?:property|name)="%s"\s+content="([^"]*)"' % re.escape(prop), html, re.S)
    return m.group(1).strip() if m else ""


def wanted_codes() -> list:
    xl = L.load_xlsx()
    codes = set()
    for pdf in L.ACURATA_PDFS:
        codes |= {L.norm(c) for c in L.extract_acurata_codes(pdf, set(xl))}
    store = L.load_json("data/store-products.before-normalize.json") or L.load_json("data/store-products.generated.json")
    codes |= {L.norm(p["sku"]) for p in store}
    codes |= {n for n, r in xl.items() if r["price"] is not None}
    idx = L.build_image_index()
    return sorted(c for c in codes if c not in idx)


def main():
    limit = None
    if "--limit" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--limit") + 1])
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    sm = load_sitemap()
    wanted = wanted_codes()
    todo = [c for c in wanted if c in sm and (c not in cache or (not cache[c].get("file") and not cache[c].get("full_scan")))]
    if limit:
        todo = todo[:limit]
    print(f"codes to fetch: {len(todo)}")
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    for i, n in enumerate(todo, 1):
        url = sm[n]
        rec = cache.get(n) or {"url": url}
        try:
            if rec.get("og_image") is not None and not rec.get("file"):
                # second pass: the og:image was another size; scan the whole page gallery
                time.sleep(DELAY)
                full = S.get(url, timeout=40).text
                rec["full_scan"] = True
                for u in dict.fromkeys(re.findall(r"https://acurata-dental\.de/media/[^\"'\s]+?\.(?:jpg|jpeg|png|webp)", full)):
                    fname = unquote(u.split("/")[-1])
                    if L.image_code_from_filename(fname) == n:
                        time.sleep(DELAY)
                        r = S.get(u, timeout=30)
                        if r.status_code == 200 and len(r.content) > 1000:
                            name = L.safe_image_name(fname.rsplit(".", 1)[0], "." + fname.rsplit(".", 1)[-1])
                            (IMG_DIR / name).write_bytes(r.content)
                            rec["file"] = f"public/catalog-images/acurata/{name}"
                            rec["exact"] = True
                        break
                cache[n] = rec
                continue
            time.sleep(DELAY)
            html = read_head(url)
            img = meta(html, "og:image")
            rec["title"] = meta(html, "og:title")
            rec["description"] = meta(html, "og:description")
            rec["og_image"] = img
            fname = unquote(img.split("?")[0].split("/")[-1]) if img else ""
            exact = bool(fname) and L.image_code_from_filename(fname) == n
            rec["exact"] = exact
            if exact:
                time.sleep(DELAY)
                r = S.get(img.split("?")[0].replace(" ", "%20"), timeout=30)
                if r.status_code == 200 and len(r.content) > 1000 and r.headers.get("content-type", "").startswith("image"):
                    sku_dashed = L.safe_image_name(fname.rsplit(".", 1)[0], "." + fname.rsplit(".", 1)[-1])
                    (IMG_DIR / sku_dashed).write_bytes(r.content)
                    rec["file"] = f"public/catalog-images/acurata/{sku_dashed}"
        except Exception as e:  # network hiccup: record and continue
            rec["error"] = str(e)[:200]
        cache[n] = rec
        if i % 25 == 0 or i == len(todo):
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
            print(f"  {i}/{len(todo)} done, images: {sum(1 for v in cache.values() if v.get('file'))}")
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")


if __name__ == "__main__":
    main()
