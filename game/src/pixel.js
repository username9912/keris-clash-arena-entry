// Pixel drawing helpers for the low-res world buffer (320x180,
// upscaled x4 nearest to 1280x720). Every coordinate is snapped
// to a whole pixel and every shape is built from filled 1px
// rects, so edges stay hard and colours stay exact palette
// tones: no antialiasing, no blends, no new colours.

export const LOW_W = 640;
export const LOW_H = 360;
export const LOW_GROUND = 306; // FIELD.groundY 612 / 4
export const PIXEL_SCALE = 2;

const R = Math.round;

export function makePixel(ctx) {
  function px(x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(R(x), R(y), 1, 1);
  }

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(R(x), R(y), R(w), R(h));
  }

  // Bresenham line, 1px.
  function line(x0, y0, x1, y1, color) {
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = color;
    for (;;) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // Thick line: squares of half-width w stepped along the line.
  function thickLine(x0, y0, x1, y1, w, color) {
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1);
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    ctx.fillStyle = color;
    const size = w * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      const x = R(x0 + ((x1 - x0) * i) / steps);
      const y = R(y0 + ((y1 - y0) * i) / steps);
      ctx.fillRect(x - w, y - w, size, size);
    }
  }

  function disc(cx, cy, r, color) {
    cx = R(cx); cy = R(cy); r = R(r);
    ctx.fillStyle = color;
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
    }
  }

  function ellipse(cx, cy, rx, ry, color) {
    cx = R(cx); cy = R(cy); rx = R(rx); ry = R(ry);
    ctx.fillStyle = color;
    for (let y = -ry; y <= ry; y++) {
      const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))));
      ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
    }
  }

  function ellipseOutline(cx, cy, rx, ry, color) {
    cx = R(cx); cy = R(cy); rx = R(rx); ry = R(ry);
    ctx.fillStyle = color;
    for (let a = 0; a < Math.PI * 2; a += 0.06) {
      ctx.fillRect(R(cx + Math.cos(a) * rx), R(cy + Math.sin(a) * ry), 1, 1);
    }
  }

  // Scanline polygon fill from [x, y] points.
  function poly(points, color) {
    const pts = points.map(([x, y]) => [R(x), R(y)]);
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    ctx.fillStyle = color;
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if (y1 === y2) continue;
        if (y >= Math.min(y1, y2) && y < Math.max(y1, y2)) {
          xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = R(xs[i]);
        const x1 = R(xs[i + 1]);
        ctx.fillRect(x0, y, Math.max(1, x1 - x0), 1);
      }
    }
  }

  function polyOutline(points, color) {
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i];
      const [x2, y2] = points[(i + 1) % points.length];
      line(x1, y1, x2, y2, color);
    }
  }

  // Checker dither between two tones over a rect (light pools,
  // gradient band edges, vignette).
  function ditherRect(x, y, w, h, color, density = 0.5) {
    x = R(x); y = R(y); w = R(w); h = R(h);
    ctx.fillStyle = color;
    const step = density >= 0.5 ? 2 : 3;
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x + ((yy - y) % step); xx < x + w; xx += step) {
        ctx.fillRect(xx, yy, 1, 1);
      }
    }
  }

  function ditherDisc(cx, cy, r, color, density = 0.5) {
    cx = R(cx); cy = R(cy); r = R(r);
    ctx.fillStyle = color;
    const step = density >= 0.5 ? 2 : 3;
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      for (let x = -half + ((y + r) % step); x <= half; x += step) {
        ctx.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }

  return { px, rect, line, thickLine, disc, ellipse, ellipseOutline, poly, polyOutline, ditherRect, ditherDisc };
}
