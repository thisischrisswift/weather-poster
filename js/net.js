// ---------------------------------------------------------------------------
// One fetch wrapper, so every network call gets a status check and a timeout.
// `fetch` only rejects on a transport failure, so an HTTP 429 from Nominatim
// would otherwise sail through and fail later as a JSON parse or index error.
// ---------------------------------------------------------------------------

async function fetchJSON(url, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONFIG.FETCH_TIMEOUT_MS);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
            headers: { Accept: 'application/json', ...(options.headers || {}) },
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status} ${response.statusText} for ${new URL(url).host}`);
        }

        return await response.json();
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error(`Timed out after ${CONFIG.FETCH_TIMEOUT_MS} ms`);
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}
