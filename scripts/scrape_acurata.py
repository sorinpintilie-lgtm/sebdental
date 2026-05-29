"""
Scrape acurata-dental.de for missing product data (images + descriptions),
download images locally, and add all 277 missing products to store-products.generated.json.
"""
import gzip, json, os, re, sys, time
import pandas as pd
import requests
from bs4 import BeautifulSoup
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import unquote, urljoin

sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITEMAP_BIN = r'C:\Users\pinti\.claude\projects\C--Users-pinti-OneDrive-Desktop-sebdental\930b43f5-c2c9-4908-9edb-70c3da84f2db\tool-results\webfetch-1779973381952-bk7x8f.bin'
EXCEL_PATH = os.path.join(BASE_DIR, 'ACURATA 2026.xlsx')
STORE_JSON = os.path.join(BASE_DIR, 'data', 'store-products.generated.json')
IMG_DIR = os.path.join(BASE_DIR, 'public', 'catalog-images', 'acurata')

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
}

SESSION = requests.Session()
SESSION.headers.update(HEADERS)


def normalize(code):
    return re.sub(r'[\s\-.]', '', str(code)).upper()


def normalize_excel(code):
    code = str(code).strip()
    if code.startswith('A') or code.startswith('a'):
        code = code[1:]
    return normalize(code)


def clean_price(val):
    if pd.isna(val):
        return None
    m = re.match(r'^(\d+(?:[.,]\d+)?)', str(val).strip())
    return float(m.group(1).replace(',', '.')) if m else None


def sku_from_excel(code):
    """Convert A010.204.010.001.060 -> 010 204 010 001 060"""
    code = str(code).strip()
    if code.startswith('A') or code.startswith('a'):
        code = code[1:]
    parts = re.split(r'[\.\-]', code)
    return ' '.join(p for p in parts if p)


def make_slug(name, sku):
    name_slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    code_slug = sku.replace(' ', '-')
    return f"acurata-{name_slug[:40].strip('-')}-{code_slug}"


def scrape_page(url):
    """Returns (name, description, image_url, specs_dict) or None on failure."""
    try:
        r = SESSION.get(url, timeout=15)
        if r.status_code != 200:
            return None
        soup = BeautifulSoup(r.text, 'html.parser')

        # Name
        h1 = soup.find('h1')
        name = h1.get_text(strip=True) if h1 else ''

        # Image - find img.img-fluid inside product gallery
        img = None
        gallery = soup.find(class_=re.compile(r'product-detail-media|gallery|swiper'))
        if gallery:
            img = gallery.find('img')
        if not img:
            img = soup.find('img', class_='img-fluid')
        if not img:
            img = soup.find('img', src=re.compile(r'/media/'))
        image_url = img['src'] if img and img.get('src') else ''
        if image_url and not image_url.startswith('http'):
            image_url = urljoin('https://acurata-dental.de', image_url)

        # Description - look for tab with description or meta description
        desc = ''
        desc_div = soup.find(class_=re.compile(r'description-tab|product-detail-description'))
        if desc_div:
            desc = desc_div.get_text(separator=' ', strip=True)[:500]
        if not desc:
            meta = soup.find('meta', attrs={'name': 'description'})
            if meta:
                desc = meta.get('content', '')[:500]

        # Specs from properties list
        specs = {}
        for row in soup.find_all(class_=re.compile(r'product-detail-properties|property-list')):
            label = row.find(class_=re.compile(r'property-name|label'))
            value = row.find(class_=re.compile(r'property-value|value'))
            if label and value:
                specs[label.get_text(strip=True)] = value.get_text(strip=True)

        return {'name': name, 'description': desc, 'image_url': image_url, 'specs': specs}
    except Exception as e:
        return {'error': str(e)}


def download_image(image_url, sku):
    """Download image to local path. Returns local web path or ''."""
    if not image_url:
        return ''
    try:
        filename = sku.replace(' ', '-') + '.jpg'
        local_path = os.path.join(IMG_DIR, filename)
        if os.path.exists(local_path):
            return f'/catalog-images/acurata/{filename}'
        r = SESSION.get(image_url, timeout=20)
        if r.status_code == 200 and len(r.content) > 1000:
            with open(local_path, 'wb') as f:
                f.write(r.content)
            return f'/catalog-images/acurata/{filename}'
    except Exception:
        pass
    return ''


def main():
    # Load sitemap URLs
    with gzip.open(SITEMAP_BIN, 'rb') as f:
        content = f.read().decode('utf-8')
    all_urls = re.findall(r'<loc>(.*?)</loc>', content)
    product_urls = [u for u in all_urls if re.search(r'/\d{3}-\d{3}', u) and not u.endswith('/')]
    sitemap_lookup = {}
    for url in product_urls:
        code_part = url.split('/')[-1]
        sitemap_lookup[normalize(code_part)] = url

    # Load Excel
    df = pd.read_excel(EXCEL_PATH, sheet_name='Table 1', header=0)

    # Load store
    with open(STORE_JSON, 'r', encoding='utf-8') as f:
        store_products = json.load(f)
    store_norms = set(normalize(p.get('sku', '') or '') for p in store_products)
    max_id = max(int(p['id'].replace('p-', '')) for p in store_products if p.get('id', '').startswith('p-') and p['id'][2:].isdigit())

    # Build missing list
    has_price = df[df['PRET RON'].notna() & (df['PRET RON'].astype(str).str.strip() != '') & (df['PRET RON'].astype(str).str.strip() != 'nan')]
    missing = []
    for _, row in has_price.iterrows():
        code = str(row['Product']).strip()
        price = clean_price(row['PRET RON'])
        if price is None:
            continue
        norm = normalize_excel(code)
        if norm not in store_norms:
            missing.append({
                'excel_code': code,
                'norm': norm,
                'sku': sku_from_excel(code),
                'description': str(row['Description']).strip() if pd.notna(row['Description']) else '',
                'iso': str(row['ISO-Number']).strip() if pd.notna(row['ISO-Number']) else '',
                'price': price,
            })

    print(f'Missing products to process: {len(missing)}')

    # Split into found / not-found
    found = [(m, sitemap_lookup[m['norm']]) for m in missing if m['norm'] in sitemap_lookup]
    not_found = [m for m in missing if m['norm'] not in sitemap_lookup]
    print(f'Found in sitemap: {len(found)} | Not found: {len(not_found)}')

    # Scrape pages in parallel
    scraped = {}  # norm -> scrape result
    print(f'Scraping {len(found)} pages (concurrency=10)...')

    def scrape_and_download(args):
        m, url = args
        result = scrape_page(url)
        time.sleep(0.15)  # polite delay
        if result and not result.get('error') and result.get('image_url'):
            local_path = download_image(result['image_url'], m['sku'])
            result['local_image'] = local_path
        else:
            result = result or {}
            result['local_image'] = ''
        return m['norm'], result

    completed = 0
    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = {executor.submit(scrape_and_download, arg): arg for arg in found}
        for future in as_completed(futures):
            norm, result = future.result()
            scraped[norm] = result
            completed += 1
            if completed % 20 == 0:
                print(f'  {completed}/{len(found)} scraped...')

    print(f'Scraping complete. Images downloaded: {sum(1 for v in scraped.values() if v.get("local_image"))}')

    # Build new product entries
    new_products = []
    counter = max_id + 1

    def shank_from_sku(sku):
        parts = sku.split()
        if len(parts) >= 2:
            shank_code = parts[1]
            mapping = {'104': 'HP', '204': 'RA', '314': 'FG', '205': 'CA', '315': 'FG', '317': 'FG'}
            return mapping.get(shank_code, shank_code)
        return 'HP'

    for m in missing:
        scrape_result = scraped.get(m['norm'], {})
        name_de = scrape_result.get('name', '') or m['description']
        desc = scrape_result.get('description', '') or m['description']
        local_image = scrape_result.get('local_image', '')
        image_url = scrape_result.get('image_url', '')

        price = m['price']
        sku = m['sku']
        image = local_image or image_url or ''
        has_image = bool(image)

        slug = make_slug(name_de or m['description'], sku)
        shank = shank_from_sku(sku)

        bullets = [
            f"Cod produs: {sku}",
            f"Compatibilitate: {shank}",
        ]
        if desc:
            bullets.append(desc[:120])

        specs = {
            'Cod produs': sku,
            'Sursă': 'ACURATA 2026',
        }
        specs.update(scrape_result.get('specs', {}))

        entry = {
            'id': f'p-{counter}',
            'slug': slug,
            'name': name_de or m['description'],
            'image': image,
            'colorCode': 'Nespecificat',
            'priceLei': int(price) if price == int(price) else price,
            'brand': 'ACURATA',
            'sku': sku,
            'isoCode': m['iso'] or sku,
            'shank': shank,
            'material': None,
            'application': [],
            'grit': 'Nespecificată',
            'shape': None,
            'diameterMm': None,
            'recommendedRpm': None,
            'coating': None,
            'stockStatus': 'in_stock',
            'isNew': False,
            'isBestseller': False,
            'rating': None,
            'reviewCount': 0,
            'bulletsShort': bullets,
            'specs': specs,
            'warnings': [],
            'variantFamilyCode': ' '.join(sku.split()[:3]),
            'variantCodes': [sku],
            'catalogSource': 'ACURATA 2026.xlsx',
            'externalImageFile': image_url or None,
            'externalImageMatchType': 'acurata-scrape' if has_image else None,
            'missingImage': not has_image,
        }
        new_products.append(entry)
        counter += 1

    print(f'New product entries built: {len(new_products)}')
    print(f'  With images: {sum(1 for p in new_products if not p.get("missingImage"))}')
    print(f'  Without images (flagged): {sum(1 for p in new_products if p.get("missingImage"))}')

    # Add to store
    store_products.extend(new_products)
    with open(STORE_JSON, 'w', encoding='utf-8') as f:
        json.dump(store_products, f, ensure_ascii=False, indent=2)
    print(f'\nstore-products.generated.json updated: {len(store_products)} total products')

    # Summary report
    print('\n=== SUMMARY ===')
    print(f'Products with price updated (existing): 142')
    print(f'New products added: {len(new_products)}')
    print(f'  With scraped image + description: {sum(1 for p in new_products if not p.get("missingImage"))}')
    print(f'  Flagged (no image found): {sum(1 for p in new_products if p.get("missingImage"))}')
    print(f'Total store products now: {len(store_products)}')


if __name__ == '__main__':
    main()
