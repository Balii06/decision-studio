import { visualCornerRadius } from './visual-style-values';
export interface VisualStyle {
  density: 'compact' | 'comfortable' | 'spacious';
  corners: 'sharp' | 'soft' | 'rounded';
}

export function normalizeVisualStyle(value: unknown, pro: boolean): VisualStyle {
  const candidate = (value && typeof value === 'object' ? value : {}) as Partial<VisualStyle>;
  return {
    density: pro && (candidate.density === 'compact' || candidate.density === 'spacious') ? candidate.density : 'comfortable',
    corners: pro && (candidate.corners === 'sharp' || candidate.corners === 'rounded') ? candidate.corners : 'soft',
  };
}

export function styledGeometry(value: number, kind: 'spacing' | 'radius', style: VisualStyle): number {
  if (value === 0) return 0;
  if (kind === 'radius') {
    // Full rounding represents pills and circles, not a decorative corner choice.
    if (value >= 100) return value;
    return visualCornerRadius(value, style.corners);
  }
  return style.density === 'compact' ? Math.max(1, Math.round(value * 0.75))
    : style.density === 'spacious' ? Math.round(value * 1.25) : value;
}
