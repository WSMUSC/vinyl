import { pickDeterministicPalette } from './vinylThemes';

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h, s, l];
}

function darken([r, g, b], factor = 0.52) {
  return [r * factor, g * factor, b * factor];
}

function lighten([r, g, b], amount = 0.25) {
  return [
    r + (255 - r) * amount,
    g + (255 - g) * amount,
    b + (255 - b) * amount,
  ];
}

function colorDist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Extracts a rich 3-color vinyl palette [deepShade, primaryVibrant, secondaryAccent]
 * directly from an album cover image URL or data URL.
 */
export function extractCoverColors(imageUrl, fallbackSeed = '') {
  if (!imageUrl) {
    return Promise.resolve(pickDeterministicPalette(fallbackSeed));
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const finishFallback = () => resolve(pickDeterministicPalette(fallbackSeed));
    const timer = setTimeout(finishFallback, 4500);

    img.onerror = () => {
      clearTimeout(timer);
      finishFallback();
    };

    img.onload = () => {
      clearTimeout(timer);
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Quantize pixels into coarse buckets and score by vibrancy + frequency
        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const [, s, l] = rgbToHsl(r, g, b);
          // Skip near-pure black and blown-out white
          if (l < 0.08 || l > 0.93) continue;

          const key = `${r >> 5},${g >> 5},${b >> 5}`;
          const entry = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0, sat: 0 };
          entry.r += r;
          entry.g += g;
          entry.b += b;
          entry.sat += s;
          entry.count += 1;
          buckets.set(key, entry);
        }

        if (buckets.size === 0) {
          finishFallback();
          return;
        }

        const ranked = Array.from(buckets.values())
          .map((b) => {
            const avg = [b.r / b.count, b.g / b.count, b.b / b.count];
            const avgSat = b.sat / b.count;
            // Favor saturated, reasonably prevalent colors
            const score = b.count * (0.45 + avgSat * 2.4);
            return { avg, score };
          })
          .sort((a, b) => b.score - a.score);

        const primary = ranked[0].avg;
        const secondaryObj = ranked.find((c) => colorDist(c.avg, primary) > 65);
        const secondary = secondaryObj ? secondaryObj.avg : lighten(primary, 0.28);
        const deep = darken(primary, 0.48);

        resolve([
          rgbToHex(...deep),
          rgbToHex(...primary),
          rgbToHex(...secondary),
        ]);
      } catch {
        // Canvas tainted by CORS — fall back gracefully
        finishFallback();
      }
    };

    img.src = imageUrl;
  });
}
