// ---------------------------------------------------------------------------
// Tunable constants. Everything that used to be a magic number lives here.
// ---------------------------------------------------------------------------

const CONFIG = {
    // Type. Futura PT comes from the Adobe Fonts kit loaded in index.html, so
    // no font binary is redistributed with this repo. That rules out
    // opentype-based outline extraction (p5's textToPoints), which is why the
    // wind trails sample the rendered glyphs instead — see sampleTypeOutline().
    TYPE_FAMILY: 'futura-pt',
    // The kit carries a real 400 and 700 for this family, so neither weight is
    // synthesised. The poster sets 400: Futura PT Bold is wide enough that it
    // forces a smaller size to fit, which shortens the glyph contours and so
    // thins out the very trails the piece is built on. The small readout stays
    // at 700, where thin strokes would disappear against the imagery.
    TYPE_WEIGHT: 400,
    READOUT_WEIGHT: 700,
    TYPE_FALLBACK: 'futura-pt, "Futura", "Avenir Next", system-ui, sans-serif',

    // Type layout
    TYPE_MAX_SIZE: 300,
    TYPE_MIN_SIZE: 20,
    TYPE_SIZE_STEP: 5,
    TYPE_LINE_HEIGHT: 1.1,
    TYPE_BOX_W: 0.8,           // fraction of canvas width the type may occupy
    TYPE_BOX_H: 0.8,
    // Outline sampling: the glyphs are stroked into an offscreen buffer and
    // the opaque pixels are read back on a grid.
    //
    // The stroke weight is deliberately NOT tied to the grid step. A 1 px
    // stroke lying on a horizontal edge spreads across two pixel rows at
    // roughly half alpha each, which falls under the threshold below — so
    // every flat top and bottom in the face dropped out entirely and those
    // letters grew no trails. At 2 px the centre of the band is fully opaque
    // whatever its sub-pixel position.
    OUTLINE_STROKE_WEIGHT: 2,
    OUTLINE_SAMPLE_STEP: 1,
    OUTLINE_ALPHA_THRESHOLD: 128,
    // Density is set as a fraction of the contour rather than as a flat
    // count, because what decides whether the trails read as lines or as a
    // wash is their spacing along the contour, which a fixed count cannot
    // hold as the type size changes.
    //
    // Sampling a 2 px stroke band on a 1 px grid yields roughly two samples
    // per pixel of contour, so keeping one in three gives about one trail
    // every 1.5 px. Measured at 1900x1150: one in two washes out, one in
    // three reads as lines, one in four reads as a coarse comb. Lower this
    // for denser hatching, raise it for a sparser one.
    OUTLINE_KEEP_ONE_IN: 3,
    // Safety ceiling for very large canvases, to bound the frame cost.
    OUTLINE_MAX_POINTS_ABS: 16000,

    // The poster name carries no shadow, outline or scrim. It is deliberately
    // not treated as something that must be read easily: the viewer already
    // knows which place they are looking at, so the name is a given rather
    // than information to decode. A contrast device also fought the piece's
    // own effect, since the trails break the letterform edge regardless.
    // The small readout is different — see READOUT_SHADOW_*.

    // The readout does have to be read, and it is set small over arbitrary
    // imagery, so it keeps a tight shadow.
    READOUT_SHADOW_BLUR: 8,
    READOUT_SHADOW_ALPHA: 0.8,

    // Wind
    WIND_MAX_KMH: 50,          // maps to WIND_MAX_DISPLACEMENT px
    WIND_MAX_DISPLACEMENT: 200,
    // Trail lengths above are in pixels at this canvas height, and are scaled
    // from it. Without that a given wind drew the same 23 px streak whether
    // the type was 145 px or 275 px tall, so on a large display the trails
    // shrank to a fringe around the letters instead of reading as a gesture
    // across them.
    WIND_SCALE_REFERENCE_H: 768,
    WIND_TURBULENCE: 0.3,      // fraction of displacement
    WIND_NOISE_SCALE: 0.01,
    // The turbulence field is precomputed on this grid each frame and sampled
    // bilinearly, rather than calling noise() twice per trail. p5's Perlin
    // was costing nineteen times as much as drawing the lines themselves, so
    // it, not the stroking, was what capped the number of trails. The noise
    // feature size is 1 / WIND_NOISE_SCALE = 100 px, so a 24 px grid still
    // samples each feature about four times.
    NOISE_CELL_PX: 24,
    WIND_NOISE_SPEED: 0.5,
    // Per-point length variation, as a fraction of the base trail length.
    // Without it every source on a flat edge travels exactly the same
    // distance, so a horizontal top produces a uniform band that reads as a
    // smudge, while curves and diagonals — whose sources sit at varying
    // heights — overlap and read strongly. This is why flat letter tops
    // looked like they grew no trails at all.
    WIND_LENGTH_VARIATION: 0.75,
    // Trails are drawn one pixel apart, so at high density they overlap into
    // a flat wash and stop reading as lines at all. Per-line alpha is scaled
    // down as density rises, holding the total ink roughly constant: more
    // lines make the texture finer rather than heavier. Measured against the
    // density the profile alphas were originally tuned at.
    TRAIL_REFERENCE_DENSITY_PER_MPX: 5300,
    TRAIL_ALPHA_FLOOR: 0.3,
    KMH_TO_MPH: 0.621371,

    // Trend gradient
    TREND_DEADZONE: 0.5,       // |trend| below this counts as "stable"
    GRADIENT_SPEED: 50,        // px per second
    GRADIENT_ALPHA: 150,
    GRADIENT_RES: 256,         // rows in the cached gradient buffer
    STABLE_PULSE_PX: 20,

    // Precipitation. `precipitation` is millimetres in the last hour; the
    // useful range is roughly 0-10 with a very long tail, so it is mapped
    // logarithmically and clamped, or a thunderstorm pegs the effect and every
    // ordinary shower looks identical.
    PRECIP_SCALE_MM: 10,
    FLASH_MIN_GAP_S: 2.5,
    FLASH_DURATION_S: 0.12,

    // Fog. Visibility in metres; below FOG_FULL_M the imagery is gone.
    FOG_CLEAR_M: 20000,
    FOG_FULL_M: 300,
    FOG_GRAY: 178,
    FOG_MAX_ZOOM: 0.3,   // bbox shrinks to this fraction at full fog

    // Basemap (Esri World Imagery export)
    BASEMAP_HALF_HEIGHT_DEG: 0.05,   // ~5.5 km above and below centre
    // Measured against the Esri export: requests at or below 1536 px return in
    // about two seconds, while 1792 px and above take fifteen to twenty. The
    // cliff is sharp and repeatable, so stay under it and let the image scale
    // up — it is grayscale, screen-blended and often half-hidden by fog.
    BASEMAP_MAX_PX: 1536,
    BASEMAP_TINT_ALPHA: 190,         // damps how much SCREEN lightens the base
    BASEMAP_MAX_ABS_LAT: 85,         // keep cos(lat) away from zero

    // Network
    WEATHER_REFRESH_MS: 15 * 60 * 1000,  // Open-Meteo's `current` interval is 900 s
    FETCH_TIMEOUT_MS: 12000,
    FONT_TIMEOUT_MS: 4000,
    RESIZE_DEBOUNCE_MS: 150,

    // Chrome
    PADDING: 40,
    NARROW_CANVAS_PX: 600,
    STEPPER_CLEARANCE_PX: 56,
};

// Preset locations. Index 0 is filled in from the Geolocation API; it stays
// inactive (lat/lon null) until that resolves or is denied.
const PRESET_LOCATIONS = [
    { name: "YOUR LOCATION", lat: null, lon: null },
    { name: "BENGALURU, INDIA", lat: 12.9716, lon: 77.5946 },
    { name: "SÃO PAULO, BRAZIL", lat: -23.5505, lon: -46.6333 },
    { name: "GRANADA, SPAIN", lat: 37.1773, lon: -3.5986 },
    { name: "WELLINGTON, NEW ZEALAND", lat: -41.2865, lon: 174.7762 },
    { name: "TORONTO, CANADA", lat: 43.6532, lon: -79.3832 },
    { name: "VANCOUVER, CANADA", lat: 49.2827, lon: -123.1207 },
];

// Synthetic presets for checking the warming/cooling animation. They are only
// appended when the page is loaded with ?debug=1 so they never appear in the
// published poster's rotation.
const DEBUG_LOCATIONS = [
    { name: "TEST WARMING", lat: 40.7128, lon: -74.0060,
      fakeWeather: { temp: -15, forecastTemp: 25, trend: 40 } },
    { name: "TEST COOLING", lat: 51.5074, lon: -0.1278,
      fakeWeather: { temp: 30, forecastTemp: -10, trend: -40 } },
    { name: "TEST RAIN", lat: 47.6062, lon: -122.3321,
      fakeWeather: { temp: 11, forecastTemp: 10, trend: -1, weatherCode: 63,
                     precipitation: 4.5, windSpeed: 22, windDir: 200 } },
    { name: "TEST SNOW", lat: 60.1699, lon: 24.9384,
      fakeWeather: { temp: -6, forecastTemp: -8, trend: -2, weatherCode: 73,
                     precipitation: 2.5, windSpeed: 12, windDir: 315 } },
    { name: "TEST FOG", lat: 37.7749, lon: -122.4194,
      fakeWeather: { temp: 13, forecastTemp: 13, trend: 0, weatherCode: 45,
                     precipitation: 0, visibility: 400, windSpeed: 6, windDir: 270 } },
    { name: "TEST STORM", lat: 25.7617, lon: -80.1918,
      fakeWeather: { temp: 28, forecastTemp: 24, trend: -4, weatherCode: 95,
                     precipitation: 9, windSpeed: 45, windDir: 130 } },
];

const DEBUG_MODE = new URLSearchParams(window.location.search).get('debug') === '1';

// Honour the OS "reduce motion" setting: the gradient scroll and the wind
// turbulence both animate continuously, which is exactly what that setting
// asks us not to do.
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
function prefersReducedMotion() {
    return reducedMotionQuery.matches;
}

// Touch devices get the on-screen stepper instead of the arrow keys, and it
// sits in the bottom-right corner where the canvas readout would otherwise be.
const coarsePointerQuery = window.matchMedia('(hover: none) and (pointer: coarse)');
function hasTouchStepper() {
    return coarsePointerQuery.matches;
}

const locations = DEBUG_MODE
    ? PRESET_LOCATIONS.concat(DEBUG_LOCATIONS)
    : PRESET_LOCATIONS.slice();

// ---------------------------------------------------------------------------
// Weather conditions
// ---------------------------------------------------------------------------

// WMO weather codes, as Open-Meteo reports them in `current.weather_code`.
function describeWeatherCode(code) {
    const table = {
        0: ['clear', 'CLEAR'],
        1: ['clear', 'MAINLY CLEAR'],
        2: ['cloud', 'PARTLY CLOUDY'],
        3: ['cloud', 'OVERCAST'],
        45: ['fog', 'FOG'],
        48: ['fog', 'FREEZING FOG'],
        51: ['drizzle', 'LIGHT DRIZZLE'],
        53: ['drizzle', 'DRIZZLE'],
        55: ['drizzle', 'HEAVY DRIZZLE'],
        56: ['drizzle', 'FREEZING DRIZZLE'],
        57: ['drizzle', 'FREEZING DRIZZLE'],
        61: ['rain', 'LIGHT RAIN'],
        63: ['rain', 'RAIN'],
        65: ['rain', 'HEAVY RAIN'],
        66: ['rain', 'FREEZING RAIN'],
        67: ['rain', 'FREEZING RAIN'],
        71: ['snow', 'LIGHT SNOW'],
        73: ['snow', 'SNOW'],
        75: ['snow', 'HEAVY SNOW'],
        77: ['snow', 'SNOW GRAINS'],
        80: ['rain', 'LIGHT SHOWERS'],
        81: ['rain', 'SHOWERS'],
        82: ['rain', 'VIOLENT SHOWERS'],
        85: ['snow', 'SNOW SHOWERS'],
        86: ['snow', 'HEAVY SNOW SHOWERS'],
        95: ['thunderstorm', 'THUNDERSTORM'],
        96: ['thunderstorm', 'THUNDERSTORM, HAIL'],
        99: ['thunderstorm', 'THUNDERSTORM, HAIL'],
    };
    const [kind, label] = table[code] || ['clear', ''];
    return { kind, label };
}

// How each condition bends the trails that stream off the letterforms.
//   fall      px of downward travel at full intensity
//   spread    turbulence multiplier
//   curl      how far a trail may rotate away from the fall line (turns)
//   alpha     stroke opacity
//   lengthMul scales the wind-driven part of the trail
const PRECIP_PROFILES = {
    clear:        { fall: 0,   spread: 1.0, curl: 0,    alpha: 0.39, lengthMul: 1.0 },
    cloud:        { fall: 0,   spread: 1.0, curl: 0,    alpha: 0.39, lengthMul: 1.0 },
    fog:          { fall: 0,   spread: 1.6, curl: 0.05, alpha: 0.22, lengthMul: 0.7 },
    // Barely more than a fuzz on the glyph edge.
    drizzle:      { fall: 45,  spread: 1.3, curl: 0.02, alpha: 0.30, lengthMul: 0.5 },
    // Straight, fast, hard — the type is being rained through.
    rain:         { fall: 190, spread: 0.6, curl: 0.01, alpha: 0.55, lengthMul: 1.2 },
    // Snow drifts where rain falls: slow, wide, curling.
    snow:         { fall: 70,  spread: 2.4, curl: 0.22, alpha: 0.78, lengthMul: 0.9 },
    thunderstorm: { fall: 230, spread: 0.8, curl: 0.01, alpha: 0.62, lengthMul: 1.4 },
};

function precipProfile(kind) {
    return PRECIP_PROFILES[kind] || PRECIP_PROFILES.clear;
}
