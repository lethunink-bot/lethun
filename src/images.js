/* Shrinks big photos/illustrations before upload so they stay under the
   4 MB limit while keeping enough pixels for print (about 300 dpi). */
export async function prepareImage(file, maxSide = 3000) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose a picture file.');
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  const bitmap = await loadBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const needsResize = scale < 1 || file.size > 3.8 * 1024 * 1024;
  if (!needsResize) return file;
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const keepPng = file.type === 'image/png' && (await hasTransparency(bitmap));
  if (!keepPng) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  for (const q of [0.92, 0.85, 0.75, 0.65]) {
    const blob = await new Promise((r) => canvas.toBlob(r, keepPng ? 'image/png' : 'image/jpeg', q));
    if (blob && blob.size < 3.9 * 1024 * 1024) return new File([blob], renameExt(file.name, keepPng ? 'png' : 'jpg'), { type: blob.type });
    if (keepPng) break;
  }
  if (maxSide > 1600) return prepareImage(file, Math.round(maxSide * 0.75));
  throw new Error('This picture is too large. Please try a smaller file.');
}

function renameExt(name, ext) {
  return (name || 'image').replace(/\.[^.]+$/, '') + '.' + ext;
}

async function loadBitmap(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch {}
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that picture.'));
    img.src = URL.createObjectURL(file);
  });
}

async function hasTransparency(bitmap) {
  const c = document.createElement('canvas');
  const s = 64;
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, s, s);
  const d = ctx.getImageData(0, 0, s, s).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}
