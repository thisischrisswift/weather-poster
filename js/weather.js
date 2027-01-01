// ---------------------------------------------------------------------------
// Open-Meteo. Free, no API key.
// ---------------------------------------------------------------------------

const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';

const FORECAST_HOURS_AHEAD = 3;

function weatherURL(lat, lon) {
    const params = new URLSearchParams({
        latitude: lat,
        longitude: lon,
        current: 'temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code,cloud_cover',
        hourly: 'temperature_2m,visibility',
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

// Read an hourly series at the observation hour.
function hourlyNow(data, field) {
    const hourly = data.hourly;
    if (!hourly || !Array.isArray(hourly.time) || !hourly[field]) return null;
    const i = hourly.time.indexOf(`${data.current.time.slice(0, 13)}:00`);
    return i === -1 ? null : hourly[field][i];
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
            windSpeed: fake.windSpeed ?? 25,
            windDir: fake.windDir ?? 90,
            temp: fake.temp,
            forecastTemp: fake.forecastTemp,
            trend: fake.trend,
            precipitation: fake.precipitation ?? 0,
            weatherCode: fake.weatherCode ?? 0,
            cloudCover: fake.cloudCover ?? 0,
            visibility: fake.visibility ?? CONFIG.FOG_CLEAR_M,
            condition: describeWeatherCode(fake.weatherCode ?? 0),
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
        const code = data.current.weather_code ?? 0;

        Object.assign(state.weather, {
            loaded: true,
            error: null,
            windSpeed: data.current.wind_speed_10m,
            windDir: data.current.wind_direction_10m,
            temp,
            forecastTemp,
            trend: forecastTemp - temp,
            precipitation: data.current.precipitation ?? 0,
            weatherCode: code,
            cloudCover: data.current.cloud_cover ?? 0,
            visibility: hourlyNow(data, 'visibility') ?? CONFIG.FOG_CLEAR_M,
            condition: describeWeatherCode(code),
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
// Each stop clears 4.5:1 against white on its own. That margin is not held
// once the SCREEN-blended satellite layer is composited on top, which can only
// lighten the result — over snow or bright desert the name can approach white
// on white. This is accepted deliberately: the name is not treated as
// information that has to be read. The small readout, which does, keeps a
// shadow of its own.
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


// --- Derived quantities ----------------------------------------------------

// Rain rates are very long-tailed: a drizzle and a downpour differ by two
// orders of magnitude. Compress logarithmically so ordinary weather still
// moves the needle.
function precipIntensity() {
    const mm = Math.max(0, state.weather.precipitation || 0);
    if (mm <= 0) return 0;
    return constrain(Math.log1p(mm) / Math.log1p(CONFIG.PRECIP_SCALE_MM), 0, 1);
}

// 0 = clear air, 1 = cannot see the far side of the street. The fog weather
// codes force a floor, because reported visibility can lag the observation.
function fogAmount() {
    const w = state.weather;
    if (!w.loaded) return 0;

    const v = constrain(w.visibility ?? CONFIG.FOG_CLEAR_M, CONFIG.FOG_FULL_M, CONFIG.FOG_CLEAR_M);
    // Log scale: the difference between 300 m and 2 km matters far more than
    // between 15 km and 20 km.
    const byVisibility = 1 - (Math.log(v / CONFIG.FOG_FULL_M)
        / Math.log(CONFIG.FOG_CLEAR_M / CONFIG.FOG_FULL_M));

    const floor = w.condition && w.condition.kind === 'fog' ? 0.65 : 0;
    return constrain(Math.max(byVisibility, floor), 0, 1);
}
