// ---------------------------------------------------------------------------
// Weather Poster — p5.js entry point.
//
// Module load order (see index.html): config, state, net, geocode, weather,
// basemap, poster, then this file.
// ---------------------------------------------------------------------------

let resizeTimer = null;
let weatherTimer = null;

function preload() {
    // Staatliches (SIL Open Font License) — textToPoints() needs a real font
    // file, so this cannot come from the webfont kit used for the HTML chrome.
    state.font = loadFont(
        'fonts/Staatliches.ttf',
        () => { /* loaded */ },
        (error) => {
            // Without this callback a 404 here throws inside preload() and the
            // whole sketch renders nothing at all.
            console.error('Could not load fonts/Staatliches.ttf — falling back to a system font.', error);
            state.font = null;
            state.fontFailed = true;
        }
    );
}

function setup() {
    // Parent the canvas to <body> explicitly. Left to itself p5 drops it into
    // #container, where it paints over the controls instead of behind them.
    createCanvas(windowWidth, windowHeight).parent(document.body);
    textAlign(LEFT, BASELINE);
    if (state.font) textFont(state.font);

    describe(
        'A full-screen generative poster: the name of a place in large white type over '
        + 'a grayscale satellite image, tinted by the local temperature and blown sideways '
        + 'by the local wind. The current reading is printed along the bottom edge.'
    );

    wireControls();
    requestGeolocation();

    // One refresh loop for every entry path. Open-Meteo's `current` block
    // carries interval: 900, so polling faster than this only burns requests.
    weatherTimer = setInterval(refreshWeather, CONFIG.WEATHER_REFRESH_MS);
}

function wireControls() {
    const searchInput = document.getElementById('citySearch');
    const searchButton = document.getElementById('searchButton');
    const form = document.getElementById('searchForm');

    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const cityName = searchInput.value.trim();
            if (cityName) searchCity(cityName);
        });
    }

    // Keep the canvas keyboard shortcuts from firing while typing.
    if (searchInput) {
        searchInput.addEventListener('keydown', (e) => e.stopPropagation());
    }

    document.querySelectorAll('[data-step]').forEach((el) => {
        el.addEventListener('click', () => stepLocation(Number(el.dataset.step)));
    });

    if (searchButton) searchButton.setAttribute('type', 'submit');
}

function draw() {
    const time = millis() / 1000;

    drawBackdrop();
    drawTrendGradient(time);

    if (!state.textReady) {
        push();
        drawingContext.shadowColor = 'rgba(0, 0, 0, 0.8)';
        drawingContext.shadowBlur = 12;
        fill(255);
        noStroke();
        textSize(24);
        textAlign(CENTER, CENTER);
        text(state.locationText, width / 2, height / 2);
        pop();
        return;
    }

    drawWindTrails(time);
    drawPosterType();
    drawReadout();
}

// --- Location handling -----------------------------------------------------

function requestGeolocation() {
    if (!navigator.geolocation) {
        state.locationText = "NO LOCATION";
        updateStatus("Geolocation is not supported by this browser — search for a city instead.");
        return;
    }

    navigator.geolocation.getCurrentPosition(onLocationSuccess, onLocationError, {
        timeout: CONFIG.FETCH_TIMEOUT_MS,
    });
}

async function onLocationSuccess(position) {
    state.lat = position.coords.latitude;
    state.lon = position.coords.longitude;
    state.locationIndex = 0;

    locations[0].lat = state.lat;
    locations[0].lon = state.lon;

    updateStatus("Getting location name…");

    try {
        state.locationText = await reverseGeocode(state.lat, state.lon);
        locations[0].name = state.locationText;
        state.locationResolved = true;
    } catch (error) {
        console.error("Geocoding error:", error);
        state.locationText = "UNKNOWN LOCATION";
        state.locationResolved = true;
        updateStatus("Could not look up the name of your location.");
    }

    updateBasemap();
    await fetchWeather();
    layoutType();
    publishStatus();
}

function onLocationError(error) {
    console.warn("Geolocation error:", error);
    // Index 0 stays inactive; stepLocation() skips it while lat/lon are null.
    state.locationText = "NO LOCATION";
    state.locationResolved = true;
    state.locationIndex = locations.length > 1 ? 1 : 0;
    updateStatus("Location access denied — search for a city, or use ← / → for presets.");
    if (locations.length > 1) loadPreset(1);
}

async function loadPreset(index) {
    const location = locations[index];
    if (!location) return;

    // Index 0 is only real once geolocation has filled it in.
    if (location.lat == null || location.lon == null) {
        updateStatus("Your location is not available — search for a city instead.");
        return;
    }

    state.locationIndex = index;
    state.lat = location.lat;
    state.lon = location.lon;
    state.locationText = location.name;
    state.locationResolved = true;
    state.textReady = false;
    state.basemap = null;

    updateStatus(`Loading ${state.locationText}…`);

    updateBasemap();
    await fetchWeather();
    layoutType();
    publishStatus();
}

function stepLocation(delta) {
    const count = locations.length;
    if (count === 0) return;

    // Walk past any preset without usable coordinates (i.e. index 0 before
    // geolocation resolves), rather than fetching weather for `null`.
    let index = state.locationIndex < 0 ? (delta > 0 ? -1 : 0) : state.locationIndex;
    for (let i = 0; i < count; i++) {
        index = mod(index + delta, count);
        const candidate = locations[index];
        if (candidate.lat != null && candidate.lon != null) {
            loadPreset(index);
            return;
        }
    }
    updateStatus("No presets available.");
}

async function searchCity(cityName) {
    updateStatus(`Searching for ${cityName}…`);
    state.textReady = false;

    try {
        const hit = await forwardGeocode(cityName);

        if (!hit) {
            updateStatus(`No match for "${cityName}". Try a different spelling.`);
            state.textReady = state.locationResolved;
            return;
        }

        state.lat = hit.lat;
        state.lon = hit.lon;
        state.locationText = hit.name;
        state.locationResolved = true;
        state.locationIndex = -1;   // no longer on a preset
        state.basemap = null;

        updateStatus(`Loading ${state.locationText}…`);

        updateBasemap();
        await fetchWeather();
        layoutType();
        publishStatus();

        document.getElementById('citySearch').value = '';
    } catch (error) {
        console.error("City search error:", error);
        updateStatus(`Could not reach the geocoder — ${error.message}`);
        state.textReady = state.locationResolved;
    }
}

async function refreshWeather() {
    if (!hasCoords() && !(locations[state.locationIndex] || {}).fakeWeather) return;
    await fetchWeather();
    publishStatus();
}

// --- Input -----------------------------------------------------------------

function keyPressed() {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;

    if (key === 'n' || key === 'N' || keyCode === RIGHT_ARROW) {
        stepLocation(1);
        return false;
    }
    if (key === 'p' || key === 'P' || keyCode === LEFT_ARROW) {
        stepLocation(-1);
        return false;
    }
}

// Touch equivalent of the arrow keys, since the presets were keyboard-only.
let touchStartX = null;

function touchStarted() {
    if (touches.length === 1) touchStartX = touches[0].x;
}

function touchEnded() {
    if (touchStartX == null) return;
    const dx = (touches.length ? touches[0].x : mouseX) - touchStartX;
    touchStartX = null;
    if (Math.abs(dx) > 60) stepLocation(dx < 0 ? 1 : -1);
}

function windowResized() {
    // Dragging a window corner, or a mobile address bar collapsing, fires this
    // many times a second — and a full relayout re-samples every glyph outline.
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        resizeCanvas(windowWidth, windowHeight);
        invalidateGradient();
        if (state.locationResolved) layoutType();
        updateBasemap();   // the export is sized to the canvas
    }, CONFIG.RESIZE_DEBOUNCE_MS);
}

// --- Status line -----------------------------------------------------------

function updateStatus(message) {
    const el = document.getElementById("status");
    if (el) el.textContent = message;
}

function publishStatus() {
    const w = state.weather;
    if (!w.loaded) {
        updateStatus(`${state.locationText} — ${w.error ? `weather unavailable (${w.error})` : 'loading weather…'}`);
        return;
    }
    const mph = (w.windSpeed * CONFIG.KMH_TO_MPH).toFixed(1);
    updateStatus(
        `${state.locationText} | ${w.temp.toFixed(1)}°C → ${w.forecastTemp.toFixed(1)}°C | Wind: ${mph} mph`
    );
}
