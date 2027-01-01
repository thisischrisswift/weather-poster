// ---------------------------------------------------------------------------
// Type layout and the drawing of each poster layer.
// ---------------------------------------------------------------------------

function mod(n, m) {
    return ((n % m) + m) % m;
}

// Futura PT is delivered by the Adobe Fonts kit, so it is a CSS family rather
// than a parsed font object. p5 can draw with it, but cannot extract outlines
// from it — see sampleTypeOutline().
function applyPosterFont(target, size, weight = CONFIG.TYPE_WEIGHT) {
    target.textFont(CONFIG.TYPE_FALLBACK);
    target.textStyle(weight >= 600 ? BOLD : NORMAL);
    target.textSize(size);
}

// --- Type ------------------------------------------------------------------

// Wrap `text` into lines at `size`. Returns null if any single word still
// overflows, which tells the caller to try a smaller size.
function wrapAtSize(words, size, maxW) {
    applyPosterFont(window, size);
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
    applyPosterFont(window, size);

    const lineHeight = size * CONFIG.TYPE_LINE_HEIGHT;
    const startY = (height - wrapped.length * lineHeight) / 2 + size * 0.8;

    state.lines = wrapped.map((lineText, i) => ({
        text: lineText,
        x: (width - textWidth(lineText)) / 2,
        y: startY + i * lineHeight,
    }));

    sampleTypeOutline();
    state.textReady = true;
}

// The wind trails stream from points on the letterform contours. With a
// webfont there is no font file to parse, so the glyphs are stroked into an
// offscreen buffer and the opaque pixels are read back on a grid. Stroking
// rather than filling gives the contour instead of the solid interior, and the
// stroke weight matches the grid step so the band cannot fall between samples.
function sampleTypeOutline() {
    const step = CONFIG.OUTLINE_SAMPLE_STEP;

    const buffer = createGraphics(width, height);
    buffer.pixelDensity(1);   // keep the pixel array 1:1 with canvas coordinates
    buffer.clear();
    buffer.noFill();
    buffer.stroke(255);
    buffer.strokeWeight(CONFIG.OUTLINE_STROKE_WEIGHT);
    applyPosterFont(buffer, state.typeSize);
    buffer.textAlign(LEFT, BASELINE);

    for (const line_ of state.lines) {
        buffer.text(line_.text, line_.x, line_.y);
    }

    buffer.loadPixels();
    const px = buffer.pixels;
    const points = [];

    for (let y = 0; y < height; y += step) {
        const row = y * width;
        for (let x = 0; x < width; x += step) {
            if (px[(row + x) * 4 + 3] > CONFIG.OUTLINE_ALPHA_THRESHOLD) points.push({ x, y });
        }
    }

    buffer.remove();

    // Very long place names at a large size can sample into the tens of
    // thousands; thin evenly rather than let the frame cost run away.
    if (points.length > CONFIG.OUTLINE_MAX_POINTS) {
        const keep = Math.ceil(points.length / CONFIG.OUTLINE_MAX_POINTS);
        state.points = points.filter((_, i) => i % keep === 0);
    } else {
        state.points = points;
    }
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

// Thunder: a brief, irregular flash. Derived from the clock so it needs no
// state, and suppressed entirely under reduced motion.
function lightningFlash(time) {
    if (state.weather.condition.kind !== 'thunderstorm') return 0;
    if (prefersReducedMotion()) return 0;

    const slot = Math.floor(time / CONFIG.FLASH_MIN_GAP_S);
    // noise() keeps the rhythm irregular; most slots produce no strike at all.
    const roll = noise(slot * 13.37);
    if (roll < 0.62) return 0;

    const into = time - slot * CONFIG.FLASH_MIN_GAP_S;
    if (into > CONFIG.FLASH_DURATION_S) return 0;
    return 1 - into / CONFIG.FLASH_DURATION_S;
}

function drawBackdrop(time) {
    background(temperatureToColor(state.weather.temp));

    const fog = fogAmount();

    if (state.basemap) {
        // SCREEN makes the imagery's dark pixels transparent over the
        // temperature colour. Tinting caps how far it can lighten the base,
        // and fog fades the imagery out entirely.
        push();
        blendMode(SCREEN);
        tint(255, CONFIG.BASEMAP_TINT_ALPHA * (1 - fog));
        image(state.basemap, 0, 0, width, height);
        pop();
        blendMode(BLEND);
    }

    // Fog is not precipitation, it is a loss of visibility — so it is drawn by
    // taking information away: the ground fades, contrast collapses toward a
    // flat mid-grey, and updateBasemap() tightens the bounding box to match
    // how far you could actually see.
    if (fog > 0.01) {
        push();
        noStroke();
        fill(CONFIG.FOG_GRAY, CONFIG.FOG_GRAY, CONFIG.FOG_GRAY, 200 * fog);
        rect(0, 0, width, height);
        pop();
    }

    const flash = lightningFlash(time);
    if (flash > 0) {
        push();
        noStroke();
        fill(255, 255, 255, 200 * flash);
        rect(0, 0, width, height);
        pop();
    }
}

function drawWindTrails(time) {
    const w = state.weather;
    const profile = precipProfile(w.condition.kind);
    const intensity = precipIntensity();

    const windRad = radians(w.windDir);
    const displacement = map(
        constrain(w.windSpeed, 0, CONFIG.WIND_MAX_KMH),
        0, CONFIG.WIND_MAX_KMH,
        0, CONFIG.WIND_MAX_DISPLACEMENT
    ) * profile.lengthMul;

    // How far precipitation drags a trail straight down.
    const fall = profile.fall * intensity;
    if (displacement <= 0 && fall <= 0) return;

    // Meteorological convention: windDir is where the wind comes FROM, so the
    // type is pushed the opposite way. Precipitation adds a downward term, so
    // rain slants with the wind instead of replacing it.
    const baseX = -Math.sin(windRad) * displacement;
    let baseY = Math.cos(windRad) * displacement + fall;

    // Wind slants precipitation; it does not lift it. Summing the two vectors
    // naively lets a southerly cancel the fall exactly, and heavy rain in a
    // headwind then reads as no rain at all. Keep a floor under the descent.
    if (fall > 0) baseY = Math.max(baseY, fall * 0.4);

    const turbScale = (displacement * CONFIG.WIND_TURBULENCE + fall * 0.25) * profile.spread;
    const curl = profile.curl * intensity * TWO_PI;
    const ns = CONFIG.WIND_NOISE_SCALE;
    const nt = prefersReducedMotion() ? 0 : time * CONFIG.WIND_NOISE_SPEED;

    // Thousands of separate line() calls each carry p5's full state setup.
    // Batching every trail into one path and stroking once is several times
    // cheaper for the same result.
    // Long trails overlap heavily, so they need fewer sources to read as a
    // continuous field. Striding keeps the total drawn length roughly bounded
    // and stops a violent storm from costing three times a calm day.
    const reach = Math.hypot(baseX, baseY) + turbScale;
    const stride = constrain(Math.round(reach / 120), 1, 3);

    const ctx = drawingContext;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${profile.alpha})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();

    for (let i = 0; i < state.points.length; i += stride) {
        const pt = state.points[i];
        // Two independent noise lookups. Reusing one value for both axes
        // pinned every gust to the same 45° diagonal.
        const nx = noise(pt.x * ns, pt.y * ns, nt);
        const ny = noise(pt.x * ns + 1000, pt.y * ns + 1000, nt);

        // Vary each trail's length as well as its direction. Reusing nx for
        // this costs no extra noise lookup.
        const len = 1 + (nx * 2 - 1) * CONFIG.WIND_LENGTH_VARIATION;
        let dx = baseX * len + (nx * 2 - 1) * turbScale;
        let dy = baseY * len + (ny * 2 - 1) * turbScale;

        // Snow drifts where rain falls: rotate each trail off the fall line by
        // a noise-driven angle, so the field curls instead of streaking.
        if (curl > 0.02) {
            // Derived from the two lookups already taken rather than a third:
            // noise() is the hot path here, and nx - ny is decorrelated enough
            // to read as drift.
            const a = (nx - ny) * curl;
            const cosA = Math.cos(a);
            const sinA = Math.sin(a);
            const rx = dx * cosA - dy * sinA;
            dy = dx * sinA + dy * cosA;
            dx = rx;
        }

        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + dx, pt.y + dy);
    }

    ctx.stroke();
    ctx.restore();
}

// Drawn straight, not through a cached layer. The layer existed to avoid
// re-rasterising the shadow every frame; with the shadow gone it saves about
// 0.06 ms and costs a full-canvas buffer, so it is not worth keeping.
function drawPosterType() {
    push();
    fill(255);
    noStroke();
    applyPosterFont(window, state.typeSize);
    textAlign(LEFT, BASELINE);
    for (const line_ of state.lines) {
        text(line_.text, line_.x, line_.y);
    }
    pop();
}

function drawReadout() {
    push();
    drawingContext.shadowColor = `rgba(0, 0, 0, ${CONFIG.READOUT_SHADOW_ALPHA})`;
    drawingContext.shadowBlur = CONFIG.READOUT_SHADOW_BLUR;
    fill(255);
    noStroke();
    applyPosterFont(window, 12, CONFIG.READOUT_WEIGHT);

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

// Four encodings is past what reads without a key, so the condition is also
// named in words. The image can be evocative while the text stays exact.
// The satellite export can take a couple of seconds, and until now a slow or
// failed request was completely silent — the poster just sat on flat colour
// with no way to tell whether anything was coming. A caption and a sweeping
// rule under the readout say which it is.
function drawImageryStatus() {
    if (!state.basemapLoading && !state.basemapFailed) return;

    // Drawn straight from draw(), not from drawReadout(): the readout only
    // appears once the type is laid out, and the first imagery request is
    // in flight well before that.
    const crowded = hasTouchStepper() || width < CONFIG.NARROW_CANVAS_PX;
    const y = height - CONFIG.PADDING - (crowded ? CONFIG.STEPPER_CLEARANCE_PX : 0) + 14;
    const label = state.basemapFailed ? 'SATELLITE IMAGERY UNAVAILABLE' : 'LOADING SATELLITE IMAGERY';

    push();
    drawingContext.shadowColor = `rgba(0, 0, 0, ${CONFIG.READOUT_SHADOW_ALPHA})`;
    drawingContext.shadowBlur = CONFIG.READOUT_SHADOW_BLUR;
    applyPosterFont(window, 10, CONFIG.READOUT_WEIGHT);
    textAlign(LEFT, BOTTOM);
    fill(255, state.basemapFailed ? 150 : 200);
    noStroke();
    text(label, CONFIG.PADDING, y);

    if (state.basemapLoading) {
        const w = textWidth(label);
        const track = y + 4;
        noStroke();
        fill(255, 60);
        rect(CONFIG.PADDING, track, w, 1);

        // A short bar sweeping the width of the caption. Under reduced motion
        // it simply rests full-width rather than animating.
        fill(255, 190);
        if (prefersReducedMotion()) {
            rect(CONFIG.PADDING, track, w, 1);
        } else {
            const span = w * 0.35;
            const t = (millis() / 900) % 1;
            rect(CONFIG.PADDING + (w - span) * (1 - Math.cos(t * TWO_PI)) / 2, track, span, 1);
        }
    }
    pop();
}

function weatherReadout() {
    const w = state.weather;
    if (!w.loaded) return w.error ? `WEATHER UNAVAILABLE - ${w.error}` : 'WEATHER LOADING';

    const mph = w.windSpeed * CONFIG.KMH_TO_MPH;
    const trend = w.trend > CONFIG.TREND_DEADZONE ? 'RISING'
        : w.trend < -CONFIG.TREND_DEADZONE ? 'FALLING' : 'STEADY';

    const parts = [
        `NOW ${w.temp.toFixed(1)}°C`,
        `3HR ${w.forecastTemp.toFixed(1)}°C ${trend}`,
        `WIND ${mph.toFixed(1)} MPH FROM ${degreesToCardinal(w.windDir)}`,
    ];

    if (w.condition.label) parts.push(w.condition.label);
    if (w.precipitation > 0) parts.push(`${w.precipitation.toFixed(1)} MM`);
    if (w.error) parts.push('LAST KNOWN');

    return parts.join('  /  ');
}

function locationReadout() {
    if (state.locationIndex < 0) return 'SEARCHED  /  [<] [>] PRESETS';
    return `[<] [>] LOCATION ${state.locationIndex + 1}/${locations.length}`;
}
