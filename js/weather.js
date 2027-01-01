// ---------------------------------------------------------------------------
// Open-Meteo. Free, no API key.
// ---------------------------------------------------------------------------

const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';

const FORECAST_HOURS_AHEAD = 3;

function weatherURL(lat, lon) {
    const params = new URLSearchParams({
        latitude: lat,
        longitude: lon,
        current: 'temperature_2m,wind_speed_10m,wind_direction_10m',
        hourly: 'temperature_2m',
        temperature_unit: 'celsius',
        wind_speed_unit: 'kmh',
        // `timezone=auto` makes hourly.time local to the *place*, which is what
        // lets us line it up against current.time. Without it the API answers
        // in GMT while the browser clock is elsewhere.
        timezone: 'auto',
        // Two days, so looking 3 hours ahead still lands inside the array
        // during the last hours of the local day.
        forecast_days: '2',
    });
    return `${OPEN_METEO}?${params}`;
}

// Find the temperature FORECAST_HOURS_AHEAD from the observation time by
// matching timestamps, rather than by arithmetic on the browser's clock.
function forecastTempFrom(data, fallback) {
    const hourly = data.hourly;
    if (!hourly || !Array.isArray(hourly.time)) return fallback;

    const currentHourStamp = `${data.current.time.slice(0, 13)}:00`;
    const i = hourly.time.indexOf(currentHourStamp);
    if (i === -1) return fallback;

    // `?? fallback` rather than `|| fallback`: an exact 0.0 °C forecast is a
    // real value, and `||` would discard it as "no change".
    return hourly.temperature_2m[i + FORECAST_HOURS_AHEAD] ?? fallback;
}

async function fetchWeather() {
    const location = locations[state.locationIndex];

    // Synthetic data for the ?debug=1 presets.
    if (location && location.fakeWeather) {
        const fake = location.fakeWeather;
        Object.assign(state.weather, {
            loaded: true,
            error: null,
            windSpeed: 25,
            windDir: 90,
            temp: fake.temp,
            forecastTemp: fake.forecastTemp,
            trend: fake.trend,
        });
        invalidateGradient();
        return;
    }

    if (!hasCoords()) {
        state.weather.error = 'No coordinates';
        return;
    }

    updateStatus("Getting weather data…");

    try {
        const data = await fetchJSON(weatherURL(state.lat, state.lon));

        if (!data.current) throw new Error('Response had no `current` block');

        const temp = data.current.temperature_2m;
        const forecastTemp = forecastTempFrom(data, temp);

        Object.assign(state.weather, {
            loaded: true,
            error: null,
            windSpeed: data.current.wind_speed_10m,
            windDir: data.current.wind_direction_10m,
            temp,
            forecastTemp,
            trend: forecastTemp - temp,
        });

        invalidateGradient();
    } catch (error) {
        console.error("Weather error:", error);
        // Leave the previous reading in place if we had one; a stale
        // temperature is better than silently rendering a confident 0.0 °C.
        state.weather.error = error.message;
        if (!state.weather.loaded) {
            Object.assign(state.weather, {
                temp: 0, forecastTemp: 0, trend: 0, windSpeed: 0, windDir: 0,
            });
        }
    }
}

function degreesToCardinal(degrees) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return directions[Math.round(degrees / 45) % 8];
}

// Map temperature (°C) to a colour across a darkened ROYGBIV spectrum.
// Each stop clears 4.5:1 against white on its own; see CONFIG.TYPE_SHADOW_*
// for how that is held once the satellite layer is composited on top.
function temperatureToColor(temp) {
    const stops = [
        { at: -50, color: [75, 25, 130] },   // dark purple
        { at: -25, color: [50, 0, 90] },     // darker indigo
        { at: 0, color: [0, 70, 120] },      // dark blue
        { at: 15, color: [0, 100, 60] },     // dark teal
        { at: 25, color: [120, 100, 0] },    // dark gold
        { at: 32, color: [150, 75, 0] },     // dark orange
        { at: 40, color: [140, 35, 0] },     // dark red
    ];

    if (temp <= stops[0].at) return color(...stops[0].color);
    const last = stops[stops.length - 1];
    if (temp >= last.at) return color(...last.color);

    for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i];
        const b = stops[i + 1];
        if (temp < b.at) {
            const t = map(temp, a.at, b.at, 0, 1);
            return lerpColor(color(...a.color), color(...b.color), t);
        }
    }
    return color(...last.color);
}
