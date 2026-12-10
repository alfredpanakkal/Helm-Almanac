#!/usr/bin/env python3
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public")
DIST = os.path.join(ROOT, "dist")
BASE = "https://almanac.helmology.com"
errors, warnings = [], []

def walk(d):
    for dp, _, fns in os.walk(d):
        for fn in fns:
            yield os.path.join(dp, fn)

# 1. legacy domain references in served content (source pages, app code, build output)
legacy = []
for d in [ROOT, DIST]:
    for f in walk(d):
        if ".git/" in f or os.sep + "docs" in f or os.sep + "scripts" in f or os.sep + "node_modules" in f: continue
        if not f.endswith((".html", ".xml", ".txt", ".js", ".ts", ".tsx", ".json", ".jsonc")): continue
        try: t = open(f, encoding="utf-8", errors="ignore").read()
        except Exception: continue
        if "helmalmanac.vercel.app" in t: legacy.append(f)
if legacy: errors.append(f"legacy domain refs: {legacy}")

# 2. collect public html pages
pages = {}
for f in walk(PUB):
    if f.endswith("index.html"):
        p = "/" + os.path.relpath(os.path.dirname(f), PUB).replace(os.sep, "/")
        p = "" if p == "/." else (p if p.endswith("/") else p + "/")
        if p == "//": p = "/"
        pages[p] = f
pages["/"] = os.path.join(ROOT, "index.html")

titles, descs = {}, {}
for p, f in pages.items():
    t = open(f, encoding="utf-8").read()
    titles[p] = re.search(r"<title>(.*?)</title>", t).group(1)
    descs[p] = re.search(r'name="description" content="([^"]+)"', t).group(1)
    # canonical
    m = re.search(r'rel="canonical" href="([^"]+)"', t)
    if not m: errors.append(f"{p}: no canonical")
    elif m.group(1) != BASE + (p if p != "/" else "/"): errors.append(f"{p}: canonical {m.group(1)} != {BASE}{p}")
    # og:url
    m = re.search(r'property="og:url" content="([^"]+)"', t)
    if not m or m.group(1) != BASE + (p if p != "/" else "/"): errors.append(f"{p}: og:url mismatch: {m and m.group(1)}")
    # json-ld parses
    for ld in re.findall(r'<script type="application/ld\+json">(.*?)</script>', t, re.S):
        try: json.loads(ld)
        except Exception as e: errors.append(f"{p}: invalid JSON-LD: {e}")
    if 'type="application/ld+json"' not in t: errors.append(f"{p}: no JSON-LD")

dup_t = [t for t in set(titles.values()) if list(titles.values()).count(t) > 1]
dup_d = [d for d in set(descs.values()) if list(descs.values()).count(d) > 1]
if dup_t: errors.append(f"duplicate titles: {dup_t}")
if dup_d: errors.append(f"duplicate descriptions: {dup_d}")

# 3. sitemap
sm = open(os.path.join(PUB, "sitemap.xml"), encoding="utf-8").read()
sm_urls = re.findall(r"<loc>(.*?)</loc>", sm)
for u in sm_urls:
    p = u[len(BASE):] or "/"
    if p not in pages: errors.append(f"sitemap URL not a page: {u}")
for p in pages:
    if BASE + p not in sm_urls: errors.append(f"page missing from sitemap: {p}")
if len(sm_urls) != len(set(sm_urls)): errors.append("duplicate sitemap URLs")
lastmods = set(re.findall(r"<lastmod>(.*?)</lastmod>", sm))
if not lastmods or any(not re.match(r"\d{4}-\d{2}-\d{2}$", x) for x in lastmods): errors.append(f"bad lastmod: {lastmods}")

# 4. robots
rb = open(os.path.join(PUB, "robots.txt"), encoding="utf-8").read()
if "Sitemap: " + BASE + "/sitemap.xml" not in rb: errors.append("robots.txt sitemap line wrong")
if "helmalmanac.vercel.app" in rb: errors.append("robots.txt legacy domain")

# 5. internal links
hrefs = set()
for p, f in pages.items():
    t = open(f, encoding="utf-8").read()
    body = t.split("<body")[1]
    for h in re.findall(r'href="([^"]+)"', body):
        if h.startswith("http") and BASE not in h: continue
        if h.startswith("mailto"): continue
        hrefs.add((p, h))
        if h.startswith("/"):
            target = h.split("#")[0]
            if target == "": target = "/"
            if not target.endswith("/") and "." not in os.path.basename(target): target += "/"
            full = os.path.join(PUB, target.lstrip("/"))
            if not (os.path.isfile(full) or os.path.isfile(os.path.join(full, "index.html")) or os.path.isfile(os.path.join(PUB, target.rstrip("/"))) or (target == "/" and os.path.isfile(os.path.join(ROOT, "index.html")))):
                errors.append(f"broken internal link on {p}: {h}")

# 6. trailing-slash consistency on canonicals (checked above) + og image exists
for f in ["og-image.png", "favicon.svg"]:
    if not os.path.isfile(os.path.join(PUB, f)): errors.append(f"missing {f}")

# 7. dist contains all public pages (built)
dist_pages = [f for f in walk(DIST) if f.endswith("index.html")]
if len(dist_pages) < len(pages): errors.append(f"dist has {len(dist_pages)} pages, public has {len(pages)}")

print(f"pages: {len(pages)}, sitemap URLs: {len(sm_urls)}, internal hrefs checked: {len(hrefs)}")
for w in warnings: print("WARN:", w)
if errors:
    for e in errors: print("ERROR:", e)
    sys.exit(1)
print("ALL SEO CHECKS PASSED")
