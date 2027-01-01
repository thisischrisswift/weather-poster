// ---------------------------------------------------------------------------
// Type layout and the drawing of each poster layer.
// ---------------------------------------------------------------------------

function mod(n, m) {
    return ((n % m) + m) % m;
}

// --- Type ------------------------------------------------------------------

// Wrap `text` into lines at `size`. Returns null if any single word still
// overflows, which tells the caller to try a smaller size.
function wrapAtSize(words, size, maxW) {
    if (state.font) textFont(state.font);
    textSize(size);
    const lines = [];
    let current = '';

    for (const word of words) {
        const test = current.length > 0 ? `${current} ${word}` : word;
        if (textWidth(test) <= maxW) {
            current = test;
            continue;
        }
        if (current.length > 0) lines.push(current);
        if (textWidth(word) > maxW) return null;  // unbreakable at this size
        current = word;
    }

    if (current.length > 0) lines.push(current);
    return lines;
}

function layoutType() {
    const words = state.locationText.split(/\s+/).filter(Boolean);
    if (words.length === 0) return;

    const maxW = width * CONFIG.TYPE_BOX_W;
    const maxH = height * CONFIG.TYPE_BOX_H;

    let size = CONFIG.TYPE_MAX_SIZE;
    let wrapped = null;

    // Shrink until the block fits both the width and the height of the box.
    while (size >= CONFIG.TYPE_MIN_SIZE) {
        const candidate = wrapAtSize(words, size, maxW);
        if (candidate) {
            const blockHeight = candidate.length * size * CONFIG.TYPE_LINE_HEIGHT;
            if (blockHeight <= maxH) {
                wrapped = candidate;
                break;
            }
        }
        size -= CONFIG.TYPE_SIZE_STEP;
    }

    // Floor: accept overflow rather than render nothing.
    if (!wrapped) {
        size = CONFIG.TYPE_MIN_SIZE;
        wrapped = wrapAtSize(words, size, maxW) || [state.locationText];
    }

    state.typeSize = size;
    if (state.font) textFont(state.font);
    textSize(size);

    const lineHeight = size * CONFIG.TYPE_LINE_HEIGHT;
    const startY = (height - wrapped.length * lineHeight) / 2 + size * 0.8;

    state.typeLayerKeyWanted = `${state.locationText}|${size}|${width}x${height}`;

    state.lines = wrapped.map((lineText, i) => {
        const x = (width - textWidth(lineText)) / 2;
        const y = startY + i * lineHeight;
        return {
            text: lineText,
            x,
            y,
            // No outline points without a real font file, so the wind
            // trails simply do not draw in the fallback case.
            points: state.font
                ? state.font.textToPoints(lineText, x, y, size, {
                    sampleFactor: CONFIG.TYPE_SAMPLE_FACTOR,
                    simplifyThreshold: 0,
                })
                : [],
        };
    });

    state.textReady = true;
}

// --- Trend gradient --------------------------------------------------------

function invalidateGradient() {
    state.gradientKey = null;
}

// Build the trend gradient once into an offscreen buffer and scroll it, rather
// than filling one rect per pixel row on every frame.
function ensureGradient() {
    const w = state.weather;
    const key = [w.temp, w.forecastTemp, w.trend > 0, height].join('|');
    if (state.gradientKey === key && state.gradient) return;

    const res = CONFIG.GRADIENT_RES;
    const buffer = state.gradient && state.gradient.height === res
        ? state.gradient
        : createGraphics(1, res);

    const currentColor = temperatureToColor(w.temp);
    const forecastColor = temperatureToColor(w.forecastTemp);
    const warming = w.trend > 0;

    buffer.noStroke();
    for (let r = 0; r < res; r++) {
        // Triangle ramp rather than a straight one, so the first and last rows
        // match and the buffer tiles. A linear ramp leaves a hard edge that
        // scrolls across the poster every few seconds.
        const t = r / res;
        const inter = t < 0.5 ? t * 2 : (1 - t) * 2;
        const c = warming
            ? lerpColor(forecastColor, currentColor, inter)
            : lerpColor(currentColor, forecastColor, inter);
        buffer.fill(red(c), green(c), blue(c), CONFIG.GRADIENT_ALPHA);
        buffer.rect(0, r, 1, 1);
    }

    state.gradient = buffer;
    state.gradientKey = key;
}

function drawTrendGradient(time) {
    const trend = state.weather.trend;
    if (!state.weather.loaded) return;

    blendMode(OVERLAY);

    if (Math.abs(trend) <= CONFIG.TREND_DEADZONE) {
        // Stable: one flat wash with a slow pulse, not 1000 identical rects.
        const c = temperatureToColor(state.weather.temp);
        const pulse = prefersReducedMotion() ? 1 : (Math.sin(time * 2) + 1) / 2;
        noStroke();
        fill(red(c), green(c), blue(c), CONFIG.GRADIENT_ALPHA * (0.85 + 0.15 * pulse));
        rect(0, 0, width, height);
        blendMode(BLEND);
        return;
    }

    ensureGradient();

    // Warming scrolls the gradient up, cooling scrolls it down.
    const travel = prefersReducedMotion() ? 0 : time * CONFIG.GRADIENT_SPEED;
    const shift = trend > 0 ? travel : -travel;
    const offset = mod(-shift, height);

    image(state.gradient, 0, offset - height, width, height);
    image(state.gradient, 0, offset, width, height);

    blendMode(BLEND);
}

// --- Layers ----------------------------------------------------------------

function drawBackdrop() {
    background(temperatureToColor(state.weather.temp));

    if (!state.basemap) return;

    // SCREEN makes the imagery's dark pixels transparent over the temperature
    // colour. Tinting caps how far it can lighten the base.
    push();
    blendMode(SCREEN);
    tint(255, CONFIG.BASEMAP_TINT_ALPHA);
    image(state.basemap, 0, 0, width, height);
    pop();
    blendMode(BLEND);
}

function drawWindTrails(time) {
    const { windSpeed, windDir } = state.weather;
    const windRad = radians(windDir);

    const displacement = map(
        constrain(windSpeed, 0, CONFIG.WIND_MAX_KMH),
        0, CONFIG.WIND_MAX_KMH,
        0, CONFIG.WIND_MAX_DISPLACEMENT
    );
    if (displacement <= 0) return;

    // Meteorological convention: windDir is where the wind comes FROM, so the
    // type is pushed the opposite way.
    const baseX = -Math.sin(windRad) * displacement;
    const baseY = Math.cos(windRad) * displacement;
    const turbScale = displacement * CONFIG.WIND_TURBULENCE;
    const ns = CONFIG.WIND_NOISE_SCALE;
    const nt = prefersReducedMotion() ? 0 : time * CONFIG.WIND_NOISE_SPEED;

    // Thousands of separate line() calls each carry p5's full state setup.
    // Batching every trail into one path and stroking once is several times
    // cheaper for the same result.
    const ctx = drawingContext;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.39)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();

    for (const line_ of state.lines) {
        for (const pt of line_.points) {
            // Two independent noise lookups. Reusing one value for both axes
            // pinned every gust to the same 45° diagonal.
            const nx = noise(pt.x * ns, pt.y * ns, nt);
            const ny = noise(pt.x * ns + 1000, pt.y * ns + 1000, nt);
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(
                pt.x + baseX + (nx * 2 - 1) * turbScale,
                pt.y + baseY + (ny * 2 - 1) * turbScale
            );
        }
    }

    ctx.stroke();
    ctx.restore();
}

// The type never changes between frames, but the shadow that keeps it legible
// is expensive to rasterise. Render it once into a layer and blit that.
function ensureTypeLayer() {
    if (state.typeLayer
        && state.typeLayerKey === state.typeLayerKeyWanted
        && state.typeLayer.width === width
        && state.typeLayer.height === height) {
        return;
    }

    const layer = createGraphics(width, height);
    layer.clear();
    layer.drawingContext.shadowColor = `rgba(0, 0, 0, ${CONFIG.TYPE_SHADOW_ALPHA})`;
    layer.drawingContext.shadowBlur = CONFIG.TYPE_SHADOW_BLUR;
    layer.drawingContext.shadowOffsetX = 0;
    layer.drawingContext.shadowOffsetY = 0;
    layer.fill(255);
    layer.noStroke();
    if (state.font) layer.textFont(state.font);
    layer.textSize(state.typeSize);
    layer.textAlign(LEFT, BASELINE);

    for (const line_ of state.lines) {
        layer.text(line_.text, line_.x, line_.y);
    }

    if (state.typeLayer) state.typeLayer.remove();
    state.typeLayer = layer;
    state.typeLayerKey = state.typeLayerKeyWanted;
}

function drawPosterType() {
    ensureTypeLayer();
    image(state.typeLayer, 0, 0);
}

function drawReadout() {
    const w = state.weather;
    push();
    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.8)';
    drawingContext.shadowBlur = 8;
    fill(255);
    noStroke();
    if (state.font) textFont(state.font);
    textSize(12);

    // On a narrow or touch screen the on-screen stepper occupies the
    // bottom-right corner, so the readout moves clear of it and the location
    // counter is dropped — the buttons already say what it said.
    const crowded = hasTouchStepper() || width < CONFIG.NARROW_CANVAS_PX;
    const baseline = height - CONFIG.PADDING - (crowded ? CONFIG.STEPPER_CLEARANCE_PX : 0);

    textAlign(LEFT, BOTTOM);
    text(weatherReadout(), CONFIG.PADDING, baseline);

    if (!crowded) {
        textAlign(RIGHT, BOTTOM);
        text(locationReadout(), width - CONFIG.PADDING, height - CONFIG.PADDING);
    }
    pop();
}

// Canvas text is drawn in one font with no per-character fallback, and
// Staatliches has no arrow or bullet glyphs — anything outside its character
// set renders as a tofu box. Keep these strings ASCII plus the degree sign.
function weatherReadout() {
    const w = state.weather;
    if (!w.loaded) return w.error ? `WEATHER UNAVAILABLE - ${w.error}` : 'WEATHER LOADING';

    const mph = w.windSpeed * CONFIG.KMH_TO_MPH;
    const trend = w.trend > CONFIG.TREND_DEADZONE ? 'RISING'
        : w.trend < -CONFIG.TREND_DEADZONE ? 'FALLING' : 'STEADY';
    const stale = w.error ? '  /  LAST KNOWN' : '';

    return `NOW ${w.temp.toFixed(1)}°C  /  3HR ${w.forecastTemp.toFixed(1)}°C ${trend}`
        + `  /  WIND ${mph.toFixed(1)} MPH FROM ${degreesToCardinal(w.windDir)}${stale}`;
}

function locationReadout() {
    if (state.locationIndex < 0) return 'SEARCHED  /  [<] [>] PRESETS';
    return `[<] [>] LOCATION ${state.locationIndex + 1}/${locations.length}`;
}
