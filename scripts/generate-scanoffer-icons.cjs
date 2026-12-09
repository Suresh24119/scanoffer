const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const OUTPUT_DIR = path.join(__dirname, '..', 'assets', 'images');
const EXPORT_SIZE = 1024;
const ANTIALIAS = 2;
const CLEAR = { r: 0, g: 0, b: 0, a: 0 };

function color(hex) {
  const value = hex.replace('#', '');
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
    a: 255,
  };
}

function setPixel(png, x, y, fill) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const index = (y * png.width + x) * 4;
  png.data[index] = fill.r;
  png.data[index + 1] = fill.g;
  png.data[index + 2] = fill.b;
  png.data[index + 3] = fill.a;
}

function fillBackground(png, fill) {
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) setPixel(png, x, y, fill);
  }
}

function roundRect(png, x, y, width, height, radius, fill) {
  const left = Math.max(0, Math.floor(x));
  const right = Math.min(png.width, Math.ceil(x + width));
  const top = Math.max(0, Math.floor(y));
  const bottom = Math.min(png.height, Math.ceil(y + height));
  for (let py = top; py < bottom; py += 1) {
    for (let px = left; px < right; px += 1) {
      const sampleX = px + 0.5;
      const sampleY = py + 0.5;
      const nearestX = Math.max(x + radius, Math.min(sampleX, x + width - radius));
      const nearestY = Math.max(y + radius, Math.min(sampleY, y + height - radius));
      if ((sampleX - nearestX) ** 2 + (sampleY - nearestY) ** 2 <= radius ** 2) {
        setPixel(png, px, py, fill);
      }
    }
  }
}

function fillPolygon(png, points, fill) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.max(0, Math.floor(Math.min(...xs)));
  const right = Math.min(png.width, Math.ceil(Math.max(...xs)));
  const top = Math.max(0, Math.floor(Math.min(...ys)));
  const bottom = Math.min(png.height, Math.ceil(Math.max(...ys)));
  for (let py = top; py < bottom; py += 1) {
    for (let px = left; px < right; px += 1) {
      const sx = px + 0.5;
      const sy = py + 0.5;
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        const intersects = (yi > sy) !== (yj > sy)
          && sx < ((xj - xi) * (sy - yi)) / (yj - yi) + xi;
        if (intersects) inside = !inside;
      }
      if (inside) setPixel(png, px, py, fill);
    }
  }
}

function drawMark(png, { scale = 1, foreground, cutout, accent, sparkle }) {
  const unit = (png.width / 64) * scale;
  const offset = (png.width - unit * 64) / 2;
  const rect = (x, y, width, height, radius, fill) => {
    roundRect(png, offset + x * unit, offset + y * unit, width * unit, height * unit, radius * unit, fill);
  };

  for (const [x, y] of [[7, 12], [39, 12], [7, 43]]) {
    rect(x, y, 18, 18, 3, foreground);
    rect(x + 4, y + 4, 10, 10, 1.5, cutout);
    rect(x + 7, y + 7, 4, 4, 0.8, foreground);
  }

  for (const [x, y] of [[30, 15], [30, 22], [31, 43], [39, 43], [47, 43], [31, 51], [39, 51], [47, 51]]) {
    rect(x, y, 4, 4, 1, foreground);
  }

  rect(7, 30.25, 50, 3.5, 1.75, accent);
  const star = [[32, 5], [33.2, 7.5], [36, 8.7], [33.2, 9.9], [32, 12.4], [30.8, 9.9], [28, 8.7], [30.8, 7.5]];
  fillPolygon(png, star.map(([x, y]) => [offset + x * unit, offset + y * unit]), sparkle);
}

function downsample(source, size) {
  const target = new PNG({ width: size, height: size });
  const ratio = source.width / size;
  const area = ratio * ratio;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let alpha = 0;
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let sy = 0; sy < ratio; sy += 1) {
        for (let sx = 0; sx < ratio; sx += 1) {
          const index = (((y * ratio + sy) * source.width) + (x * ratio + sx)) * 4;
          const a = source.data[index + 3] / 255;
          alpha += a;
          red += source.data[index] * a;
          green += source.data[index + 1] * a;
          blue += source.data[index + 2] * a;
        }
      }
      const out = (y * size + x) * 4;
      target.data[out + 3] = Math.round((alpha / area) * 255);
      if (alpha > 0) {
        target.data[out] = Math.round(red / alpha);
        target.data[out + 1] = Math.round(green / alpha);
        target.data[out + 2] = Math.round(blue / alpha);
      }
    }
  }
  return target;
}

function render({ size = EXPORT_SIZE, background = null, scale = 1, foreground, cutout, accent, sparkle }) {
  const png = new PNG({ width: size * ANTIALIAS, height: size * ANTIALIAS });
  if (background) fillBackground(png, color(background));
  drawMark(png, {
    scale,
    foreground: color(foreground),
    cutout: cutout ? color(cutout) : CLEAR,
    accent: color(accent),
    sparkle: color(sparkle),
  });
  return downsample(png, size);
}

function write(name, png) {
  fs.writeFileSync(path.join(OUTPUT_DIR, name), PNG.sync.write(png));
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const emerald = '#003527';
const mint = '#6CF8BB';
const paleBlue = '#9AD2FF';

write('icon.png', render({ background: emerald, foreground: '#FFFFFF', cutout: emerald, accent: mint, sparkle: paleBlue }));
write('favicon.png', render({ size: 256, background: emerald, foreground: '#FFFFFF', cutout: emerald, accent: mint, sparkle: paleBlue }));
write('splash-icon.png', render({ foreground: '#006C49', accent: '#39C78B', sparkle: paleBlue }));
write('notification-icon.png', render({ size: 96, scale: 0.62, foreground: '#FFFFFF', accent: '#FFFFFF', sparkle: '#FFFFFF' }));
write('android-icon-foreground.png', render({ scale: 0.72, foreground: '#FFFFFF', accent: mint, sparkle: paleBlue }));
write('android-icon-background.png', render({ background: emerald, foreground: emerald, cutout: emerald, accent: emerald, sparkle: emerald }));
write('android-icon-monochrome.png', render({ scale: 0.72, foreground: '#FFFFFF', accent: '#FFFFFF', sparkle: '#FFFFFF' }));
