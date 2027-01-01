# Deployment

The site is static — HTML, CSS and JS, with no font binaries and no build step
for the GitHub Pages copy. There are no API keys: Open-Meteo, Nominatim and the
Esri imagery export are all reached unauthenticated from the browser.

Futura PT comes from an Adobe Fonts kit, which is **domain-locked**. Any host
this is published to must be added under that kit at fonts.adobe.com, or the
page quietly falls back to the system font stack. Currently required:

- `thisischrisswift.github.io`
- `christopherswift.work`

## GitHub Pages

Pages is configured to serve the repository root of `main`:

**Settings → Pages → Source:** Deploy from a branch · `main` · `/ (root)`

Publishing is then just:

```bash
git push
```

Pages rebuilds within a minute or two.

## christopherswift.work/weather-poster

A second copy is published under christopherswift.work, built by
`build_site.py` into `../control-site/weather-poster/` alongside the other
sub-projects. Run it before deploying `control-site`:

```bash
python3 build_site.py
```

It stamps every asset URL with its content hash, because the zone caches JS for
four hours while revalidating HTML on every visit — without the stamp a
returning visitor can pair new markup with an old script.

## Requirements for any other host

- Serve over **HTTPS**. The Geolocation API is only available in a secure
  context, so on plain HTTP the poster falls back to the preset locations.
- Allow `use.typekit.net` if a Content-Security-Policy is in play; that is
  where the type comes from.
- No server-side configuration, redirects or headers are otherwise required.

## Troubleshooting

**The poster shows "NO LOCATION".**
Geolocation was denied or timed out. Search for a city, or use ← / →. Check the
site is being served over HTTPS.

**The background is a flat colour with no satellite image.**
The Esri export endpoint refused or timed out — the browser console will say
which. This is an undocumented endpoint and can change without notice; the
poster is designed to keep working without it.

**"Weather unavailable" in the status line.**
Open-Meteo is unreachable or rate-limiting. The last good reading stays on
screen, marked `(last known)`.

**The type is not Futura.**
The Adobe Fonts kit did not load — most often because the host is not listed in
the kit's allowed domains. The layout waits up to 4 s for the kit and then
proceeds with the fallback stack, so the poster still renders.

**Nothing renders at all.**
p5 itself did not load — check the Subresource Integrity hash in `index.html`
still matches the pinned version on cdnjs.
