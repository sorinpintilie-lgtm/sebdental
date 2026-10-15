"""
Last-resort exact-code images for EDENTA products.

edenta.com has no per-article pages (only category pages without article photos) and the
EDENTA catalog PDF embeds drawings of only ~50-100 px. The UK distributor Swallow Dental
(swallowdental.co.uk, Magento) sells EDENTA articles with one page per Edenta order number
(e.g. "354.524.220HP"). This script lists every EDENTA article on that site, opens each page,
and keeps the photo only when the page's article number (add-to-cart `sku`) equals an Edenta
order number from our catalog AND the photo file name contains that same number.

Polite: one connection, sequential, 0.8 s pause, cache in scripts/edenta_distributor_cache.json.
Output images: public/catalog-images/edenta/<order>.jpg (max 1200 px, JPEG q82).
"""
import io
import json
import re
import sys
import time
from pathlib import Path

import requests
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog_lib as L  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
ROOT = L.ROOT
CACHE = ROOT / "scripts" / "edenta_distributor_cache.json"
IMG_DIR = ROOT / "public" / "catalog-images" / "edenta"
BASE = "https://www.swallowdental.co.uk"
S = requests.Session()
S.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) sebdental-catalog-sync"})
DELAY = 0.8


def onorm(s):
    return re.sub(r"[^0-9A-Z]", "", str(s).upper())


def main():
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {"listing": [], "pages": {}}
    orders = {}
    for code, info in L.extract_edenta_codes().items():
        if info.get("order"):
            orders.setdefault(onorm(info["order"]), code)
    print("edenta order numbers known:", len(orders))
    if not cache["listing"]:
        links = []
        for page in range(1, 8):
            time.sleep(DELAY)
            t = S.get(f"{BASE}/catalogsearch/result/index/", params={"q": "edenta", "product_list_limit": "48", "p": page}, timeout=60).text
            new = [u for u in dict.fromkeys(re.findall(r'href="(https://www\.swallowdental\.co\.uk/[a-z0-9\-]+\.html)"[^>]*class="product-item-link', t))]
            if not new:
                new = [u for u in dict.fromkeys(re.findall(r'href="(https://www\.swallowdental\.co\.uk/edenta[a-z0-9\-]*\.html)"', t))]
            fresh = [u for u in new if u not in links]
            if not fresh:
                break
            links += fresh
        cache["listing"] = links
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
    print("product pages:", len(cache["listing"]))
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    for i, url in enumerate(cache["listing"], 1):
        if url in cache["pages"]:
            continue
        rec = {}
        try:
            time.sleep(DELAY)
            t = S.get(url, timeout=60).text
            m = re.search(r'sku="([^"]+)"\s*\n?\s*action="[^"]*checkout/cart', t)
            sku = m.group(1) if m else None
            img = re.search(r'og:image" content="([^"]+)"', t)
            rec = {"sku": sku, "og_image": img.group(1) if img else None}
            if sku and onorm(sku) in orders and img and onorm(sku).lower() in onorm(img.group(1).split("/")[-1]).lower():
                time.sleep(DELAY)
                r = S.get(img.group(1), timeout=60)
                if r.status_code == 200 and len(r.content) > 2000:
                    im = Image.open(io.BytesIO(r.content)).convert("RGB")
                    im.thumbnail((1200, 1200))
                    name = L.safe_image_name(sku, ".jpg")
                    im.save(IMG_DIR / name, "JPEG", quality=82, optimize=True)
                    rec["file"] = f"public/catalog-images/edenta/{name}"
                    rec["iso"] = orders[onorm(sku)]
        except Exception as e:
            rec["error"] = str(e)[:200]
        cache["pages"][url] = rec
        if i % 20 == 0:
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
            print(i, "pages; images:", sum(1 for v in cache["pages"].values() if v.get("file")))
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
    print("done; images:", sum(1 for v in cache["pages"].values() if v.get("file")))


if __name__ == "__main__":
    main()
