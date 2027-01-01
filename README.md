# Weather Poster

A generative poster that renders the current weather of a place as colour,
motion and wind-blown type. Built with [p5.js](https://p5js.org/).

**Live:** <https://thisischrisswift.github.io/weather-poster/>

## How it reads

Weather acts **on** the letterforms. Nothing gets its own icon.

| Weather | Poster |
| --- | --- |
| Temperature | Background colour, across a darkened violet → red spectrum |
| 3-hour trend | A gradient that scrolls up when warming, down when cooling, and holds steady when flat |
| Wind speed | How far trails are dragged off the letterform contours |
| Wind direction | Which way they are dragged (meteorological convention: the wind comes *from* the reported bearing) |
| Precipitation | The character of those same trails — see below |
| Visibility | How much of the place you can see |
| Place | A grayscale satellite view, screen-blended over the temperature colour |

### Precipitation

Rather than falling particles laid over the top, precipitation bends the trails
that already stream off the type. One field, read four ways:

| Condition | Trails |
| --- | --- |
| Drizzle | Short and faint — barely more than a fuzz on the glyph edge |
| Rain | Long, straight, hard; the type is being rained *through* |
| Snow | Slow, wide and curling. Snow drifts where rain falls |
| Thunderstorm | As rain but more violent, with an occasional brief flash |

Intensity comes from `precipitation` (mm in the last hour) on a logarithmic
scale: the useful range is roughly 0–10 mm with a very long tail, so a linear
map would let one downpour peg the effect and make every ordinary shower look
identical.

Wind slants precipitation but never lifts it — the descent has a floor, or
heavy rain in a headwind cancels out and reads as no rain at all.

### Fog

Fog is not precipitation. It is a loss of **visibility**, so it is drawn by
taking information away rather than by adding anything:

- the satellite imagery fades out,
- contrast collapses toward a flat mid-grey,
- and the bounding box of the imagery request closes in, because at 300 m
  visibility you cannot see the far side of the city, so the poster does not
  show it.

At full fog the ground is gone entirely and the type floats on flat colour.
Driven by `visibility` on a log scale, with a floor forced by WMO codes 45/48,
since reported visibility can lag the observation.

## Running locally

The font and the sketch modules are loaded over HTTP, so opening `index.html`
from the filesystem will not work — you need a local server.

```bash
python3 -m http.server
```

Then open <http://localhost:8000>.

Add `?debug=1` to the URL to append six synthetic presets — extreme warming and
cooling, plus rain, snow, fog and thunderstorm — for checking each treatment
without waiting for the real thing.

## Controls

- **Search** — type a city name and press Enter.
- **← / →** or **p / n** — cycle the preset locations. On a touch screen, swipe
  horizontally or use the on-screen arrows.

Your own location appears as the first preset once the browser grants
geolocation permission; if it is denied, the rotation simply skips it.

## Structure

```
index.html        markup and script order
style.css         UI chrome
sketch.js         p5 lifecycle, input, location handling
js/config.js      tunable constants and preset locations
js/state.js       all mutable sketch state
js/net.js         fetch wrapper with status checks and timeouts
js/geocode.js     Nominatim forward/reverse geocoding
js/weather.js     Open-Meteo, temperature→colour mapping
js/basemap.js     Esri World Imagery export, bounding-box maths
js/poster.js      type layout, outline sampling, and each drawn layer
                  (layer order: backdrop, trend gradient, trails, type, readout)
build_site.py     builds the christopherswift.work/weather-poster copy
```

## Notes and caveats

- **Satellite imagery** comes from Esri's `World_Imagery/MapServer/export`
  endpoint. It needs no key today, but it is not a documented public API for
  third-party use — if it stops answering, the poster falls back to the flat
  temperature colour and says so in the status line.
- **Nominatim** asks for no more than 1 request per second. Geocoding only
  happens on an explicit user action, so this stays well inside the policy.
- **Weather refreshes every 15 minutes.** Open-Meteo reports an `interval` of
  900 seconds on its `current` block, so polling faster returns the same values.
- **Type legibility.** Each stop in the temperature palette clears 4.5:1
  against white on its own, but the screen-blended satellite layer can only
  lighten it. Contrast is held locally by a shadow under the type rather than by
  the background colour alone.

## Credits

- Type: Futura PT, served by an [Adobe Fonts](https://fonts.adobe.com/) kit.
  No font binary is redistributed here — web delivery is what the kit licenses.
- Weather data: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Geocoding: [Nominatim](https://nominatim.org/) / © OpenStreetMap contributors (ODbL)
- Satellite imagery: Esri World Imagery

## Licence

Code is MIT, see [LICENSE](LICENSE). The bundled font and the upstream data
each carry their own terms, listed above.
