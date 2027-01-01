// ---------------------------------------------------------------------------
// Satellite backdrop from Esri's World Imagery export endpoint.
//
// NOTE ON THE DEPENDENCY: this endpoint is not a documented open API for
// third-party apps. It works without a key today, but it can start refusing
// requests at any time, which is why a failure here is surfaced in the status
// line rather than swallowed — the poster still renders from the temperature
// colour alone.
// ---------------------------------------------------------------------------

const ESRI_EXPORT =
    'https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export';

// Monotonic token so a slow response for an old place can't overwrite a newer
// one (easy to trigger by holding the arrow keys).
let basemapRequestToken = 0;

function basemapURL(lat, lon, pxWidth, pxHeight) {
    // A degree of longitude is only cos(latitude) as wide on the ground as a
    // degree of latitude, and the canvas is rarely square. Correct for both,
    // or the imagery arrives stretched — badly so away from the equator.
    const clampedLat = constrain(lat, -CONFIG.BASEMAP_MAX_ABS_LAT, CONFIG.BASEMAP_MAX_ABS_LAT);
    const latDelta = CONFIG.BASEMAP_HALF_HEIGHT_DEG;
    const lonDelta = latDelta * (pxWidth / pxHeight) / Math.cos(radians(clampedLat));

    const minLon = lon - lonDelta;
    const maxLon = lon + lonDelta;
    const minLat = constrain(clampedLat - latDelta, -90, 90);
    const maxLat = constrain(clampedLat + latDelta, -90, 90);

    const params = new URLSearchParams({
        bbox: `${minLon},${minLat},${maxLon},${maxLat}`,
        bboxSR: '4326',
        imageSR: '4326',
        size: `${Math.round(pxWidth)},${Math.round(pxHeight)}`,
        format: 'jpg',
        f: 'image',
    });

    return `${ESRI_EXPORT}?${params}`;
}

function basemapPixelSize() {
    // Keep the request proportional to the canvas but bounded, so a 5K display
    // does not ask for a 5000 px JPEG on every resize.
    const scale = Math.min(1, CONFIG.BASEMAP_MAX_PX / Math.max(width, height));
    return { w: Math.max(1, width * scale), h: Math.max(1, height * scale) };
}

function updateBasemap() {
    if (!hasCoords()) return;

    const token = ++basemapRequestToken;
    const { w, h } = basemapPixelSize();
    const url = basemapURL(state.lat, state.lon, w, h);

    loadImage(
        url,
        (img) => {
            if (token !== basemapRequestToken) return; // superseded
            try {
                img.filter(GRAY);
            } catch (error) {
                // filter() reads pixels, which needs CORS headers on the image.
                console.warn("Could not desaturate basemap:", error);
            }
            state.basemap = img;
        },
        (error) => {
            if (token !== basemapRequestToken) return;
            console.error("Failed to load satellite basemap", error);
            state.basemap = null; // fall back to the flat temperature colour
        }
    );
}
