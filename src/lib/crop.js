const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Crops a screenshot to an area given in CSS pixels. */
export async function crop(dataUrl, area, format, quality) {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const scale = bitmap.width / area.viewportWidth;
  const x = Math.round(area.x * scale);
  const y = Math.round(area.y * scale);
  const width = Math.max(1, Math.round((area.x + area.width) * scale) - x);
  const height = Math.max(1, Math.round((area.y + area.height) * scale) - y);

  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d').drawImage(bitmap, -x, -y);
  return toDataUrl(await canvas.convertToBlob({ type: `image/${format}`, quality: quality / 100 }));
}
