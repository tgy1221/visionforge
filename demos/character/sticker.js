// Turning the sticker canvas into a PNG file (no three.js, unit-tested). Older Safari and some in-app browsers have
// no canvas.toBlob, and a few return null from it; both fall back to toDataURL.

function fromDataUrl(url) {
  const [head, data = ''] = url.split(',');
  if (!data) throw new Error('the canvas gave an empty picture');
  const bin = atob(data);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return new Blob([out], { type: /^data:([^;,]+)/.exec(head)?.[1] ?? 'image/png' });
}

export function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => {
    const viaDataUrl = () => {
      try {
        resolve(fromDataUrl(canvas.toDataURL(type)));
      } catch (err) {
        reject(err);
      }
    };
    if (typeof canvas.toBlob !== 'function') return viaDataUrl();
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : viaDataUrl()), type);
    } catch {
      viaDataUrl();
    }
  });
}

// A white edge round the figure, like a printed sticker: the figure's shape in white, drawn a few pixels out in every
// direction, then the figure on top. `src` is a canvas or image with a transparent background.
export function outline(ctx, src, size, width) {
  const shape = document.createElement('canvas');
  shape.width = shape.height = size;
  const g = shape.getContext('2d');
  g.drawImage(src, 0, 0, size, size);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, size, size);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.drawImage(shape, Math.cos(a) * width, Math.sin(a) * width);
  }
  ctx.drawImage(src, 0, 0, size, size);
}
