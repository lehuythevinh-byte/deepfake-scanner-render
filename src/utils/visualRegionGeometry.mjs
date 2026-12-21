const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Convert normalized 0..1000 coordinates to CSS percentages on the rendered image box. */
export function visualRegionPercentBox(region) {
  const x = Number(region?.x), y = Number(region?.y);
  const width = Number(region?.width), height = Number(region?.height);
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  const left = clamp(x, 0, 1000);
  const top = clamp(y, 0, 1000);
  const right = clamp(x + width, left, 1000);
  const bottom = clamp(y + height, top, 1000);
  if (right <= left || bottom <= top) return null;
  return {
    left: left / 10,
    top: top / 10,
    width: (right - left) / 10,
    height: (bottom - top) / 10,
  };
}

/** Return the same box in displayed CSS pixels; the image and overlay must share a box. */
export function visualRegionDisplayRect(region, displayWidth, displayHeight) {
  const width = Number(displayWidth), height = Number(displayHeight);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  const box = visualRegionPercentBox(region);
  if (!box) return null;
  return {
    left: box.left * width / 100,
    top: box.top * height / 100,
    width: box.width * width / 100,
    height: box.height * height / 100,
  };
}
