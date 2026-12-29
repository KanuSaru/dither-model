// Saves what a model shows as a PNG: its own pixels, made bigger without blurring.

/**
 * Pure: `w`×`h` RGBA pixels to (`w`·`scale`)×(`h`·`scale`). Lit pixels take `ink` (or keep
 * their color), the rest `background` (or stay transparent). Colors are [r, g, b, a], 0–255.
 */
export function scalePixels(src, w, h, scale, ink = null, background = null) {
  const W = w * scale;
  const out = new Uint8ClampedArray(W * h * scale * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const c = src[i + 3] > 0 ? ink ?? [src[i], src[i + 1], src[i + 2], src[i + 3]] : background;
      if (!c) continue;
      for (let dy = 0; dy < scale; dy++) {
        let o = ((y * scale + dy) * W + x * scale) * 4;
        for (let dx = 0; dx < scale; dx++, o += 4) {
          out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = c[3];
        }
      }
    }
  }
  return out;
}

/** Any CSS color as [r, g, b, a], the way the browser reads it. */
function cssColor(css) {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data];
}

/**
 * A PNG of what `canvas` (a model's canvas) shows right now.
 * @param {HTMLCanvasElement} canvas
 * @param {{ scale?: number, ink?: string, background?: string }} [opts]
 * @returns {Promise<Blob>}
 */
export function snapshot(canvas, { scale = 1, ink, background } = {}) {
  const s = Math.max(1, Math.min(16, Math.round(scale) || 1)); // whole pixels only, so it stays crisp
  const { width: w, height: h } = canvas;
  const src = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  const out = Object.assign(document.createElement("canvas"), { width: w * s, height: h * s });
  const ctx = out.getContext("2d");
  const img = ctx.createImageData(out.width, out.height);
  img.data.set(scalePixels(src, w, h, s, ink ? cssColor(ink) : null, background ? cssColor(background) : null));
  ctx.putImageData(img, 0, 0);
  return new Promise((ok, fail) =>
    out.toBlob((blob) => (blob ? ok(blob) : fail(new Error("dither-model: the browser couldn't make the PNG"))), "image/png"),
  );
}
