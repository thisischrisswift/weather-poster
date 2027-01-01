# Deployment

The site is static — HTML, CSS, JS and one font file. There is no build step
and there are no API keys: Open-Meteo, Nominatim and the Esri imagery export
are all reached unauthenticated from the browser.

## GitHub Pages

Pages is configured to serve the repository root of `main`:

**Settings → Pages → Source:** Deploy from a branch · `main` · `/ (root)`

Publishing is then just:

```bash
git push
```

Pages rebuilds within a minute or two.

## Requirements for any other host

- Serve over **HTTPS**. The Geolocation API is only available in a secure
  context, so on plain HTTP the poster falls back to the preset locations.
- Serve `fonts/Staatliches.ttf` with a normal font MIME type and permissive
  CORS — p5's `loadFont()` fetches it, and `textToPoints()` needs the parsed
  outlines.
- No server-side configuration, redirects or headers are required.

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

**Nothing renders at all.**
Usually `fonts/Staatliches.ttf` failing to load. The sketch logs that and falls
back to a system font, so a blank page points instead at p5 itself not
loading — check the Subresource Integrity hash in `index.html` still matches
the pinned version on cdnjs.
