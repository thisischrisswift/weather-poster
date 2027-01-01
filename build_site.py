"""Build the christopherswift.work/weather-poster copy of Weather Poster.

Like Darning Loom, the source page is already a complete HTML document, so
there is no artifact wrapper to add. This script copies the page, the
stylesheet and the eight scripts into ../control-site/weather-poster, stamps
every local asset URL with its content hash, and adds the page metadata the
GitHub Pages copy does not need.

The zone lets browsers cache .css and .js for four hours but rechecks HTML on
every visit, so without the stamp a returning visitor can pair new markup with
an old script. control-site is the folder deployed to christopherswift.work
(Cloudflare Pages), so this goes live with the next deploy of that folder.

Note: the type comes from a domain-locked Adobe Fonts kit. christopherswift.work
must be listed in that kit at fonts.adobe.com or the page falls back to the
system font stack.

Run from anywhere:  python3 build_site.py
"""
import hashlib
import pathlib
import shutil

SRC = pathlib.Path(__file__).resolve().parent
OUT = SRC.parent / "control-site" / "weather-poster"

# Order matters: these are classic scripts sharing one global scope, and
# config.js defines the constants the rest read at load time.
SCRIPTS = [
    "js/config.js",
    "js/state.js",
    "js/net.js",
    "js/geocode.js",
    "js/weather.js",
    "js/basemap.js",
    "js/poster.js",
    "sketch.js",
]

DESCRIPTION = (
    "Weather Poster: the current weather of any place, drawn as a poster. Temperature "
    "sets the colour, the three-hour trend scrolls a gradient up or down, and wind and "
    "precipitation drag trails off the letterforms — rain falls straight and hard, snow "
    "drifts, fog takes the ground away. Search a city or use your own location."
)

# Type blown off a baseline, over a temperature field.
FAVICON = (
    "data:image/svg+xml,"
    "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
    "%3Crect width='64' height='64' fill='%23004678'/%3E"
    "%3Cg stroke='%23ffffff' stroke-width='3' stroke-linecap='round'%3E"
    "%3Cpath d='M14 14h22M25 14v34'/%3E"
    "%3C/g%3E"
    "%3Cg stroke='%23ffffff' stroke-width='2' opacity='.55'%3E"
    "%3Cpath d='M34 20l12 9M34 30l12 9M34 40l12 9'/%3E"
    "%3C/g%3E"
    "%3C/svg%3E"
)

META = f"""<meta name="description" content="{DESCRIPTION}">
<meta property="og:title" content="Weather Poster">
<meta property="og:description" content="{DESCRIPTION}">
<meta property="og:type" content="website">
<meta property="og:url" content="https://christopherswift.work/weather-poster/">
<link rel="icon" href="{FAVICON}">
"""


def fingerprint(path):
    return hashlib.sha1(path.read_bytes()).hexdigest()[:10]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "js").mkdir(exist_ok=True)

    shutil.copy2(SRC / "style.css", OUT / "style.css")
    for name in SCRIPTS:
        shutil.copy2(SRC / name, OUT / name)

    page = (SRC / "index.html").read_text(encoding="utf-8")

    stamped = [f'style.css?v={fingerprint(OUT / "style.css")}']
    replacements = [(
        '<link rel="stylesheet" href="style.css">',
        f'<link rel="stylesheet" href="{stamped[0]}">',
    )]
    for name in SCRIPTS:
        url = f'{name}?v={fingerprint(OUT / name)}'
        stamped.append(url)
        replacements.append((
            f'<script src="{name}"></script>',
            f'<script src="{url}"></script>',
        ))

    for old, new in replacements:
        assert page.count(old) == 1, f"index.html no longer loads {old}"
        page = page.replace(old, new)

    # The metadata goes just before </head>.
    assert page.count("</head>") == 1
    page = page.replace("</head>", META + "</head>")

    (OUT / "index.html").write_text(page, encoding="utf-8")

    print(f"Built {OUT}")
    for url in stamped:
        print(f"  {url}")


if __name__ == "__main__":
    main()
