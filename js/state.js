// ---------------------------------------------------------------------------
// All mutable state for the sketch, in one place.
// ---------------------------------------------------------------------------

const state = {
    // Place
    lat: null,
    lon: null,
    locationText: "LOADING",
    locationIndex: 0,        // index into `locations`, or -1 for a searched city
    locationResolved: false, // true once we have a real place name to set

    // Weather
    weather: {
        loaded: false,
        error: null,
        temp: 0,
        forecastTemp: 0,
        trend: 0,
        windSpeed: 0,      // km/h
        windDir: 0,        // degrees, direction the wind comes FROM
    },

    // Typography
    font: null,
    fontFailed: false,
    typeSize: CONFIG.TYPE_MAX_SIZE,
    lines: [],              // [{ text, x, y, points: [{x, y}] }]
    textReady: false,

    // Layers
    basemap: null,
    typeLayer: null,        // cached p5.Graphics holding the shadowed type
    typeLayerKey: null,
    typeLayerKeyWanted: null,
    gradient: null,         // cached p5.Graphics for the trend overlay
    gradientKey: null,      // invalidation key for the above
};

function hasCoords() {
    return state.lat != null && state.lon != null;
}
