// ---------------------------------------------------------------------------
// Nominatim (OpenStreetMap) forward and reverse geocoding.
//
// Nominatim's usage policy allows at most 1 request per second and asks for an
// identifying Referer, which the browser supplies automatically from the
// Pages origin. We only geocode on an explicit user action, so the rate limit
// is never a concern in practice.
// ---------------------------------------------------------------------------

const NOMINATIM = 'https://nominatim.openstreetmap.org';

async function reverseGeocode(lat, lon) {
    const data = await fetchJSON(
        `${NOMINATIM}/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`
    );
    return normalizeLocationName(data);
}

async function forwardGeocode(cityName) {
    const data = await fetchJSON(
        `${NOMINATIM}/search?q=${encodeURIComponent(cityName)}&format=json&limit=1&addressdetails=1`
    );

    if (!Array.isArray(data) || data.length === 0) return null;

    const result = data[0];
    return {
        lat: parseFloat(result.lat),
        lon: parseFloat(result.lon),
        name: normalizeLocationName(result),
    };
}

// Collapse a Nominatim address into "CITY, STATE" or "CITY, COUNTRY".
function normalizeLocationName(nominatimData) {
    const address = nominatimData && nominatimData.address;
    if (!address) return "UNKNOWN LOCATION";

    const city = address.city
        || address.town
        || address.village
        || address.municipality
        || address.hamlet
        || address.suburb
        || address.county;

    // Not address['ISO3166-2-lvl4']: where Nominatim has no readable region
    // name it returns a bare subdivision code, and "TROMSØ, NO-55, NORWAY" is
    // not a poster. Better to name the country alone.
    const state = [address.state, address.province, address.region]
        .find((value) => value && !/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(value));

    const country = address.country;

    const parts = [];
    if (city) parts.push(city);
    if (state) parts.push(US_STATE_ABBREVIATIONS[state] || state);
    // US and Canadian states are recognisable on their own; naming the country
    // as well just eats type space.
    if (country && !(state && (country === "United States" || country === "Canada"))) {
        parts.push(country);
    }

    return parts.join(", ").toUpperCase() || "UNKNOWN LOCATION";
}

const US_STATE_ABBREVIATIONS = {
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
    "Wisconsin": "WI", "Wyoming": "WY", "District of Columbia": "DC",
};
