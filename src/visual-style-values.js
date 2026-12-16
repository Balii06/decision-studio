// Shared by the plugin generator and the illustrative UI preview.
export function visualCornerRadius(value, corners) {
  if (value === 0 || value >= 100) return value;
  return corners === 'sharp' ? 0 : corners === 'rounded' ? Math.min(24, Math.round(value * 1.5)) : value;
}
