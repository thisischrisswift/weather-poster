# Weather Poster

A generative poster that renders the current weather of a place as colour,
motion and wind-blown type. Built with [p5.js](https://p5js.org/).

**Live:** <https://thisischrisswift.github.io/weather-poster/>

## How it reads

| Weather | Poster |
| --- | --- |
| Temperature | Background colour, across a darkened violet → red spectrum |
| 3-hour trend | A gradient that scrolls up when warming, down when cooling, and holds steady when flat |
| Wind speed | How far the type's outline points are dragged from the letterforms |
| Wind direction | Which way they are dragged (meteorological convention: the wind comes *from* the reported bearing) |
| Place | A grayscale satellite view of the location, screen-blended over the temperature colour |

## Running locally

The font and the sketch modules are loaded over HTTP, so opening `index.html`
from the filesystem will not work — you need a local server.

```bash
python3 -m http.server
```

Then open <http://localhost:8000>.

Add `?debug=1` to the URL to append two synthetic presets with extreme warming
and cooling trends, for checking the gradient animation without waiting on real
weather.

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
js/poster.js      type layout and the drawing of each layer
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

- Type: [Staatliches](https://fonts.google.com/specimen/Staatliches), SIL Open
  Font License 1.1 — see [`fonts/OFL.txt`](fonts/OFL.txt)
- Weather data: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Geocoding: [Nominatim](https://nominatim.org/) / © OpenStreetMap contributors (ODbL)
- Satellite imagery: Esri World Imagery

## Licence

Code is MIT, see [LICENSE](LICENSE). The bundled font and the upstream data
each carry their own terms, listed above.
