let locationText = "Loading...";
// posterWidth and posterHeight are now dynamic
let textSizeValue = 100;
let padding = 40;
let font;

let points = [];
let windSpeed = 0;
let windDirection = 0; // degrees, 0 = North, 90 = East
let temperature = 0; // current temperature in Celsius
let forecastTemperature = 0; // temperature 3 hours from now in Celsius
let temperatureTrend = 0; // positive = warming, negative = cooling
let latitude, longitude;
let weatherLoaded = false;
let textReady = false;
let backgroundImage;

let lines = [];
let linePositions = [];

// Preset locations for testing/demonstration
let presetLocations = [
    { name: "User Location", lat: null, lon: null }, // Will be filled with actual location
    { name: "TEST - WARMING", lat: 40.7128, lon: -74.0060, fakeWeather: { temp: -15, forecast: 25, trend: 40 } }, // Extreme warming
    { name: "TEST - COOLING", lat: 51.5074, lon: -0.1278, fakeWeather: { temp: 30, forecast: -10, trend: -40 } }, // Extreme cooling
    { name: "BENGALURU, INDIA", lat: 12.9716, lon: 77.5946 },
    { name: "SÃO PAULO, BRAZIL", lat: -23.5505, lon: -46.6333 },
    { name: "GRANADA, SPAIN", lat: 37.1773, lon: -3.5986 },
    { name: "WELLINGTON, NEW ZEALAND", lat: -41.2865, lon: 174.7762 },
    { name: "TORONTO, CANADA", lat: 43.6532, lon: -79.3832 },
    { name: "VANCOUVER, CANADA", lat: 49.2827, lon: -123.1207 }
];
let currentLocationIndex = 0;

function preload() {
    // Attempt to load the font. If it fails, p5 might throw an error.
    // We will try to provide a fallback or the user needs to provide the file.
    font = loadFont('fonts/Futura.otf');
}

function setup() {
    createCanvas(windowWidth, windowHeight);
    // Canvas is now positioned by CSS

    textFont(font);
    textAlign(LEFT, BASELINE);

    // Set up city search
    let searchInput = document.getElementById('citySearch');
    let searchButton = document.getElementById('searchButton');

    if (searchButton) {
        searchButton.addEventListener('click', () => {
            let cityName = searchInput.value.trim();
            if (cityName) {
                searchCity(cityName);
            }
        });
    }

    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                let cityName = searchInput.value.trim();
                if (cityName) {
                    searchCity(cityName);
                }
            }
        });
    }

    // Request geolocation
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            onLocationSuccess,
            onLocationError
        );
    } else {
        locationText = "Geolocation not supported";
        updateStatus("Geolocation not supported");
    }
}

function draw() {
    let time = millis() / 1000;

    // Get colors for current and forecast temperatures
    let currentTempColor = temperatureToColor(temperature);
    let forecastTempColor = temperatureToColor(forecastTemperature);

    // Calculate animated gradient shift
    // The gradient moves up (warming) or down (cooling)
    let gradientShift = 0;
    if (temperatureTrend > 0.5) {
        // Warming: gradient moves upward (cycles bottom to top)
        gradientShift = (time * 50) % height; // Pixels per second
    } else if (temperatureTrend < -0.5) {
        // Cooling: gradient moves downward (cycles top to bottom)
        gradientShift = -(time * 50) % height;
    } else {
        // Stable: subtle pulse
        gradientShift = sin(time * 2) * 20;
    }

    // Draw animated vertical gradient background
    noStroke();

    // Always show the weather color background first (loads immediately)
    background(temperatureToColor(temperature));

    // Then overlay the satellite image if it's loaded
    if (backgroundImage) {
        // Draw the grayscale image using SCREEN blend mode
        // This makes black pixels transparent (showing the background color)
        // and white pixels remain white.
        blendMode(SCREEN);
        noTint(); // Ensure no tint is active
        image(backgroundImage, 0, 0, width, height);
        blendMode(BLEND); // Reset blend mode
    }

    // Add animated gradient overlay to show temperature trend
    // This creates the pulsing effect that moves up or down
    if (weatherLoaded && temperatureTrend !== 0) {
        // Use a subtle overlay blend mode
        blendMode(OVERLAY);

        for (let y = 0; y < height; y++) {
            // Add gradient shift to create movement
            let adjustedY = (y + gradientShift + height) % height;
            let inter = adjustedY / height; // 0 at top, 1 at bottom

            let c;
            if (temperatureTrend > 0.5) {
                // Warming: gradient moves upward (cold at bottom → warm at top)
                c = lerpColor(forecastTempColor, currentTempColor, inter);
            } else if (temperatureTrend < -0.5) {
                // Cooling: gradient moves downward (warm at top → cold at bottom)
                c = lerpColor(currentTempColor, forecastTempColor, inter);
            } else {
                // Small trend: subtle uniform tint
                c = currentTempColor;
            }

            // Make it more visible - increased opacity
            fill(red(c), green(c), blue(c), 150); // Increased alpha for visibility
            rect(0, y, width, 1);
        }

        blendMode(BLEND); // Reset blend mode
    }

    if (!textReady) {
        // Show loading text
        fill(255);
        noStroke();
        textSize(24);
        textAlign(CENTER, CENTER);
        text(locationText, width / 2, height / 2);
        textAlign(LEFT, BASELINE);
        return;
    }

    // Convert wind direction to movement direction
    // Meteorological convention: windDirection is where wind comes FROM
    let windRad = radians(windDirection);

    // Calculate displaced positions for blown set
    let blownPoints = [];
    for (let i = 0; i < points.length; i++) {
        let pt = points[i];

        // Calculate sustained displacement based on wind
        let noiseVal = noise(pt.x * 0.01, pt.y * 0.01, time * 0.5);
        let displacement = map(windSpeed, 0, 50, 0, 200);

        // Add turbulence for variation
        let turbulence = map(noiseVal, 0, 1, -1, 1) * displacement * 0.3;

        // Wind FROM direction blows TO opposite direction
        let offsetX = -sin(windRad) * displacement + turbulence;
        let offsetY = cos(windRad) * displacement + turbulence;

        blownPoints.push({
            x: pt.x + offsetX,
            y: pt.y + offsetY
        });
    }

    // Draw connection lines between static and blown points (thin, transparent)
    stroke(255, 100); // Semi-transparent
    strokeWeight(0.5);
    for (let i = 0; i < points.length; i++) {
        line(points[i].x, points[i].y, blownPoints[i].x, blownPoints[i].y);
    }

    // Draw filled white text instead of particles
    fill(255); // White fill
    noStroke();
    textFont(font);
    textSize(textSizeValue);
    textAlign(LEFT, BASELINE);

    for (let i = 0; i < lines.length; i++) {
        text(lines[i], linePositions[i].x, linePositions[i].y);
    }

    // Display weather info and location controls
    push();
    textSize(12);
    textAlign(LEFT, BOTTOM);
    let windSpeedMph = windSpeed * 0.621371;
    let windDir = degreesToCardinal(windDirection);
    let trendStr = temperatureTrend > 0.5 ? "↑" : temperatureTrend < -0.5 ? "↓" : "→";
    text(`Now: ${temperature.toFixed(1)}°C → 3hr: ${forecastTemperature.toFixed(1)}°C ${trendStr} | Wind: ${windSpeedMph.toFixed(1)} mph from ${windDir}`, padding, height - padding);

    // Show location controls
    textAlign(RIGHT, BOTTOM);
    text(`[←/→] Location ${currentLocationIndex + 1}/${presetLocations.length}`, width - padding, height - padding);
    pop();
}

function windowResized() {
    console.log(`Resizing to ${windowWidth}x${windowHeight}`);
    resizeCanvas(windowWidth, windowHeight);
    if (locationText) {
        generatePoints();
    }
}

function generatePoints() {
    // Split text into words for multi-line display
    let words = locationText.split(' ');

    // Constraints
    let maxW = width * 0.8;
    let maxH = height * 0.8;

    // Start with a large font size and scale down until it fits
    textSizeValue = 300; // Max font size
    let minTextSize = 20;

    lines = [];

    // Iteratively reduce text size until it fits both width and height
    while (textSizeValue >= minTextSize) {
        textSize(textSizeValue);
        lines = [];
        let currentLine = '';
        let fitsWidth = true;

        // Word wrapping logic
        for (let i = 0; i < words.length; i++) {
            let word = words[i];
            let testLine = currentLine + (currentLine.length > 0 ? ' ' : '') + word;
            let testWidth = textWidth(testLine);

            if (testWidth > maxW) {
                // Line is too long
                if (currentLine.length > 0) {
                    // Push current line and start new one
                    lines.push(currentLine);
                    currentLine = word;
                    // Check if the single word is too long
                    if (textWidth(currentLine) > maxW) {
                        // Even a single word is too long, need to break it or reduce size
                        // For now, we assume we just need to reduce size
                        fitsWidth = false;
                        break;
                    }
                } else {
                    // Single word is too long
                    fitsWidth = false;
                    break;
                }
            } else {
                currentLine = testLine;
            }
        }
        if (currentLine.length > 0) {
            lines.push(currentLine);
        }

        if (!fitsWidth) {
            textSizeValue -= 5;
            continue;
        }

        // Check height
        let lineHeight = textSizeValue * 1.1;
        let totalHeight = lines.length * lineHeight;

        if (totalHeight <= maxH) {
            // Fits both width and height!
            break;
        }

        textSizeValue -= 5;
    }

    // Calculate line height and total height
    let lineHeight = textSizeValue * 1.1;
    let totalHeight = lines.length * lineHeight;

    // Calculate starting Y to center all lines vertically
    let startY = (height - totalHeight) / 2 + textSizeValue * 0.8;

    // Calculate positions for each line (centered horizontally)
    linePositions = [];
    points = [];

    for (let i = 0; i < lines.length; i++) {
        let lineWidth = textWidth(lines[i]);
        let x = (width - lineWidth) / 2;
        let y = startY + i * lineHeight;

        linePositions.push({ x: x, y: y });

        // Generate points for this line
        // Smaller sampleFactor = more points (0.05 = high detail)
        // Larger sampleFactor = fewer points (0.5 = low detail)
        let sampleFactor = 0.5;

        // console.log(`Line ${i}: "${lines[i]}" - sampleFactor: ${sampleFactor}, textSize: ${textSizeValue}`);

        let linePoints = font.textToPoints(lines[i], x, y, textSizeValue, {
            sampleFactor: sampleFactor,
            simplifyThreshold: 0
        });

        // console.log(`  Generated ${linePoints.length} points`);

        points = points.concat(linePoints);
    }

    textReady = true;
    let windSpeedMph = windSpeed * 0.621371;
    updateStatus(`${locationText} | ${temperature.toFixed(1)}°C → ${forecastTemperature.toFixed(1)}°C | Wind: ${windSpeedMph.toFixed(1)} mph`);
}

async function onLocationSuccess(position) {
    latitude = position.coords.latitude;
    longitude = position.coords.longitude;

    // Store user location in preset array
    presetLocations[0].lat = latitude;
    presetLocations[0].lon = longitude;

    updateStatus("Getting location name...");

    try {
        // Use Nominatim for reverse geocoding
        const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            {
                headers: {
                    'Accept': 'application/json'
                }
            }
        );

        const data = await response.json();

        // Normalize the location name
        locationText = normalizeLocationName(data);

        // Store formatted location name
        presetLocations[0].name = locationText;

        // Fetch background image
        updateBackgroundImage();

        // Now fetch weather data
        await fetchWeather();

        // Generate points after we have both location and weather
        generatePoints();

        // Update weather every 60 seconds
        setInterval(async () => {
            await fetchWeather();
            console.log('Weather updated');
        }, 60000);

    } catch (error) {
        console.error("Geocoding error:", error);
        locationText = "ERROR";
        updateStatus("Could not get location name");
    }
}

// Load a preset location by index
async function loadLocation(index) {
    currentLocationIndex = index;
    textReady = false;

    let location = presetLocations[index];
    latitude = location.lat;
    longitude = location.lon;
    locationText = location.name;

    updateStatus(`Loading ${locationText}...`);

    // Fetch weather first to ensure we have coordinates if needed (though we should have them from loadLocation)
    await fetchWeather();

    // Update background with current coordinates
    updateBackgroundImage();

    generatePoints();
}

// Search for a city by name
async function searchCity(cityName) {
    updateStatus(`Searching for ${cityName}...`);
    textReady = false;

    try {
        // Use Nominatim for forward geocoding (search)
        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cityName)}&format=json&limit=1&addressdetails=1`,
            {
                headers: {
                    'Accept': 'application/json'
                }
            }
        );

        const data = await response.json();

        if (data.length === 0) {
            updateStatus(`City "${cityName}" not found. Try again.`);
            textReady = true;
            return;
        }

        // Get first result
        let result = data[0];
        latitude = parseFloat(result.lat);
        longitude = parseFloat(result.lon);

        // Normalize the location name
        locationText = normalizeLocationName(result);

        updateStatus(`Loading ${locationText}...`);

        // Fetch weather and generate points
        await fetchWeather();

        // Update background with new coordinates from search
        updateBackgroundImage();

        generatePoints();

        // Clear search input
        document.getElementById('citySearch').value = '';

    } catch (error) {
        console.error("City search error:", error);
        updateStatus("Could not search for city. Try again.");
    }
}

// Keyboard controls to cycle through locations
function keyPressed() {
    // Don't trigger if typing in search box
    if (document.activeElement === document.getElementById('citySearch')) {
        return;
    }

    if (key === 'n' || key === 'N' || keyCode === RIGHT_ARROW) {
        // Next location
        let nextIndex = (currentLocationIndex + 1) % presetLocations.length;
        loadLocation(nextIndex);
    } else if (key === 'p' || key === 'P' || keyCode === LEFT_ARROW) {
        // Previous location
        let prevIndex = (currentLocationIndex - 1 + presetLocations.length) % presetLocations.length;
        loadLocation(prevIndex);
    }
}

async function fetchWeather() {
    updateStatus("Getting weather data...");

    // Check if current location has fake weather data (for testing)
    const currentLocation = presetLocations[currentLocationIndex];
    if (currentLocation && currentLocation.fakeWeather) {
        console.log("Using fake weather data for testing");
        windSpeed = 25; // Moderate wind for effect
        windDirection = 90; // East
        temperature = currentLocation.fakeWeather.temp;
        forecastTemperature = currentLocation.fakeWeather.forecast;
        temperatureTrend = currentLocation.fakeWeather.trend;

        console.log(`FAKE Weather - Current: ${temperature}°C, Forecast: ${forecastTemperature}°C, Trend: ${temperatureTrend}°C (${temperatureTrend > 0 ? '↑ WARMING' : '↓ COOLING'})`);

        weatherLoaded = true;
        return;
    }

    try {
        // Use Open-Meteo API (free, no API key required)
        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,wind_speed_10m,wind_direction_10m&hourly=temperature_2m&forecast_days=1&temperature_unit=celsius`
        );

        const data = await response.json();

        windSpeed = data.current.wind_speed_10m;
        windDirection = data.current.wind_direction_10m;
        temperature = data.current.temperature_2m;

        // Calculate temperature trend from hourly forecast
        // Get temp 3 hours from now
        const currentHour = new Date().getHours();
        forecastTemperature = data.hourly.temperature_2m[currentHour + 3] || temperature;
        temperatureTrend = forecastTemperature - temperature;

        console.log(`Current: ${temperature}°C, Forecast (3hr): ${forecastTemperature}°C, Trend: ${temperatureTrend > 0 ? '↑' : temperatureTrend < 0 ? '↓' : '→'}`);

        weatherLoaded = true;

    } catch (error) {
        console.error("Weather error:", error);
        windSpeed = 0;
        windDirection = 0;
        temperature = 0;
        forecastTemperature = 0;
        temperatureTrend = 0;
    }
}

function onLocationError(error) {
    console.error("Geolocation error:", error);
    locationText = "NO LOCATION";
    forecastTemperature = 0;
    updateStatus("Location access denied or unavailable");
}

function updateStatus(message) {
    let el = document.getElementById("status");
    if (el) el.textContent = message;
}

function normalizeLocationName(nominatimData) {
    // Extract structured address components
    const address = nominatimData.address;

    console.log("Normalizing location with address data:", address);

    if (!address) {
        console.warn("No address data found");
        return "UNKNOWN LOCATION";
    }

    // Get city name (try multiple fields in priority order)
    const city = address.city ||
        address.town ||
        address.village ||
        address.municipality ||
        address.hamlet ||
        address.county ||
        address.suburb;

    // Get state/province (try multiple fields)
    const state = address.state ||
        address.province ||
        address.region ||
        address['ISO3166-2-lvl4']; // Sometimes Nominatim uses this

    // Get country
    const country = address.country;

    console.log(`Extracted - City: ${city}, State: ${state}, Country: ${country}`);

    // Build the location string
    let parts = [];

    // Always try to include some locality name
    if (city) {
        parts.push(city);
    }

    if (state) {
        // Try to get state abbreviation if in US/Canada
        const stateAbbr = getStateAbbreviation(state);
        parts.push(stateAbbr || state);
    }

    if (country && country !== "United States" && country !== "Canada") {
        // Only include country if it's not US/Canada (to keep it cleaner)
        parts.push(country);
    }

    const result = parts.join(", ").toUpperCase();
    console.log(`Normalized location: ${result}`);

    return result || "UNKNOWN LOCATION";
}

function updateBackgroundImage() {
    if (!latitude || !longitude) return;

    // Use ESRI World Imagery Export API
    // Calculate bounding box (approx 0.1 degrees width/height for city view)
    // 0.1 deg is roughly 11km, good for a city view
    let delta = 0.05;
    let minLon = longitude - delta;
    let maxLon = longitude + delta;
    let minLat = latitude - delta;
    let maxLat = latitude + delta;

    // Construct URL
    let url = `https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export?bbox=${minLon},${minLat},${maxLon},${maxLat}&bboxSR=4326&size=${width},${height}&f=image`;

    console.log(`Fetching satellite background: ${url}`);

    loadImage(url, (img) => {
        // Convert to grayscale immediately for the monotone effect
        img.filter(GRAY);
        backgroundImage = img;
        console.log("Background image loaded and filtered");
    }, (err) => {
        console.error("Failed to load background image", err);
        backgroundImage = null; // Fallback to gradient
    });
}

// Convert degrees to cardinal direction
function degreesToCardinal(degrees) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(degrees / 45) % 8;
    return directions[index];
}

// Map temperature (Celsius) to color using ROYGBIV spectrum
// -50°C (Violet/Indigo) to 40°C+ (Red)
// Colors are darkened for ADA compliance (white text contrast)
function temperatureToColor(temp) {
    // Temperature ranges (Celsius):
    // All colors darkened to ensure 4.5:1 contrast ratio with white text

    if (temp < -50) {
        return color(75, 25, 130); // Dark Purple
    } else if (temp < -25) {
        let t = map(temp, -50, -25, 0, 1);
        return lerpColor(color(75, 25, 130), color(50, 0, 90), t); // Dark Purple to Darker Indigo
    } else if (temp < 0) {
        let t = map(temp, -25, 0, 0, 1);
        return lerpColor(color(50, 0, 90), color(0, 70, 120), t); // Darker Indigo to Dark Blue
    } else if (temp < 15) {
        let t = map(temp, 0, 15, 0, 1);
        return lerpColor(color(0, 70, 120), color(0, 100, 60), t); // Dark Blue to Dark Teal
    } else if (temp < 25) {
        let t = map(temp, 15, 25, 0, 1);
        return lerpColor(color(0, 100, 60), color(120, 100, 0), t); // Dark Teal to Dark Gold
    } else if (temp < 32) {
        let t = map(temp, 25, 32, 0, 1);
        return lerpColor(color(120, 100, 0), color(150, 75, 0), t); // Dark Gold to Dark Orange
    } else if (temp < 40) {
        let t = map(temp, 32, 40, 0, 1);
        return lerpColor(color(150, 75, 0), color(140, 35, 0), t); // Dark Orange to Dark Red
    } else {
        return color(140, 35, 0); // Dark Red
    }
}

// US State abbreviations
function getStateAbbreviation(stateName) {
    const states = {
        "Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR",
        "California": "CA", "Colorado": "CO", "Connecticut": "CT", "Delaware": "DE",
        "Florida": "FL", "Georgia": "GA", "Hawaii": "HI", "Idaho": "ID",
        "Illinois": "IL", "Indiana": "IN", "Iowa": "IA", "Kansas": "KS",
        "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD",
        "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS",
        "Missouri": "MO", "Montana": "MT", "Nebraska": "NE", "Nevada": "NV",
        "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY",
        "North Carolina": "NC", "North Dakota": "ND", "Ohio": "OH", "Oklahoma": "OK",
        "Oregon": "OR", "Pennsylvania": "PA", "Rhode Island": "RI", "South Carolina": "SC",
        "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX", "Utah": "UT",
        "Vermont": "VT", "Virginia": "VA", "Washington": "WA", "West Virginia": "WV",
        "Wisconsin": "WI", "Wyoming": "WY", "District of Columbia": "DC"
    };
    return states[stateName] || null;
}
