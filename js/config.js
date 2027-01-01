// ---------------------------------------------------------------------------
// Tunable constants. Everything that used to be a magic number lives here.
// ---------------------------------------------------------------------------

const CONFIG = {
    // Type layout
    TYPE_MAX_SIZE: 300,
    TYPE_MIN_SIZE: 20,
    TYPE_SIZE_STEP: 5,
    TYPE_LINE_HEIGHT: 1.1,
    TYPE_BOX_W: 0.8,           // fraction of canvas width the type may occupy
    TYPE_BOX_H: 0.8,
    TYPE_SAMPLE_FACTOR: 0.5,   // textToPoints density: lower = more points

    // Type legibility. The base palette clears 4.5:1 against white on its own,
    // but the SCREEN-blended satellite layer can only lighten it, so contrast
    // is guaranteed locally by a shadow under the type rather than by the
    // background colour alone. See drawPosterType().
    TYPE_SHADOW_BLUR: 28,
    TYPE_SHADOW_ALPHA: 0.85,

    // Wind
    WIND_MAX_KMH: 50,          // maps to WIND_MAX_DISPLACEMENT px
    WIND_MAX_DISPLACEMENT: 200,
    WIND_TURBULENCE: 0.3,      // fraction of displacement
    WIND_NOISE_SCALE: 0.01,
    WIND_NOISE_SPEED: 0.5,
    KMH_TO_MPH: 0.621371,

    // Trend gradient
    TREND_DEADZONE: 0.5,       // |trend| below this counts as "stable"
    GRADIENT_SPEED: 50,        // px per second
    GRADIENT_ALPHA: 150,
    GRADIENT_RES: 256,         // rows in the cached gradient buffer
    STABLE_PULSE_PX: 20,

    // Basemap (Esri World Imagery export)
    BASEMAP_HALF_HEIGHT_DEG: 0.05,   // ~5.5 km above and below centre
    BASEMAP_MAX_PX: 2048,            // Esri export caps out around 4096
    BASEMAP_TINT_ALPHA: 190,         // damps how much SCREEN lightens the base
    BASEMAP_MAX_ABS_LAT: 85,         // keep cos(lat) away from zero

    // Network
    WEATHER_REFRESH_MS: 15 * 60 * 1000,  // Open-Meteo's `current` interval is 900 s
    FETCH_TIMEOUT_MS: 12000,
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
    { name: "TEST — WARMING", lat: 40.7128, lon: -74.0060, fakeWeather: { temp: -15, forecastTemp: 25, trend: 40 } },
    { name: "TEST — COOLING", lat: 51.5074, lon: -0.1278, fakeWeather: { temp: 30, forecastTemp: -10, trend: -40 } },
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
