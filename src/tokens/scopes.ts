// Figma rule: ALL_FILLS is exclusive — it cannot be combined with
// FRAME_FILL, SHAPE_FILL, or TEXT_FILL.

const EXCLUSIVE_FILL_SCOPES: VariableScope[] = ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'];

export function normalizeColorScopes(scopes: VariableScope[]): VariableScope[] {
  if (scopes.includes('ALL_FILLS')) {
    return scopes.filter((scope) => !EXCLUSIVE_FILL_SCOPES.includes(scope));
  }
  return scopes;
}

export const PRIMITIVE_COLOR_SCOPES: VariableScope[] = [
  'FRAME_FILL',
  'SHAPE_FILL',
  'STROKE_COLOR',
  'TEXT_FILL',
  'EFFECT_COLOR',
];

export const FRAME_FILL_SCOPE: VariableScope[] = ['FRAME_FILL'];
export const SURFACE_SCOPES: VariableScope[] = ['ALL_FILLS'];
export const TEXT_FILL_SCOPE: VariableScope[] = ['TEXT_FILL'];
export const STROKE_SCOPE: VariableScope[] = ['STROKE_COLOR'];
export const ACTION_SCOPES: VariableScope[] = ['ALL_FILLS'];
export const STATUS_BG_SCOPES: VariableScope[] = ['ALL_FILLS'];
export const STATUS_ICON_SCOPES: VariableScope[] = ['ALL_FILLS', 'STROKE_COLOR'];
export const CONTENT_ON_COLOR_SCOPES: VariableScope[] = ['TEXT_FILL', 'SHAPE_FILL', 'STROKE_COLOR'];
export const FOCUS_SCOPES: VariableScope[] = ['STROKE_COLOR', 'EFFECT_COLOR'];

export const FONT_FAMILY_SCOPE: VariableScope[] = ['FONT_FAMILY'];
export const FONT_SIZE_SCOPE: VariableScope[] = ['FONT_SIZE'];
export const LINE_HEIGHT_SCOPE: VariableScope[] = ['LINE_HEIGHT'];
export const LETTER_SPACING_SCOPE: VariableScope[] = ['LETTER_SPACING'];
export const FONT_WEIGHT_SCOPE: VariableScope[] = ['FONT_WEIGHT'];
export const CORNER_RADIUS_SCOPE: VariableScope[] = ['CORNER_RADIUS'];
export const OPACITY_SCOPE: VariableScope[] = ['OPACITY'];

export function scopeLabel(scopes: VariableScope[]): string {
  const labels: Record<VariableScope, string> = {
    ALL_SCOPES: 'All Scopes',
    TEXT_CONTENT: 'Text Content',
    CORNER_RADIUS: 'Corner Radius',
    WIDTH_HEIGHT: 'Width & Height',
    GAP: 'Gap',
    ALL_FILLS: 'Fill',
    FRAME_FILL: 'Frame Fill',
    SHAPE_FILL: 'Shape Fill',
    TEXT_FILL: 'Text Fill',
    STROKE_COLOR: 'Stroke',
    STROKE_FLOAT: 'Stroke Weight',
    EFFECT_FLOAT: 'Effect',
    EFFECT_COLOR: 'Effect Color',
    OPACITY: 'Opacity',
    FONT_FAMILY: 'Font Family',
    FONT_STYLE: 'Font Style',
    FONT_WEIGHT: 'Font Weight',
    FONT_SIZE: 'Font Size',
    LINE_HEIGHT: 'Line Height',
    LETTER_SPACING: 'Letter Spacing',
    PARAGRAPH_SPACING: 'Paragraph Spacing',
    PARAGRAPH_INDENT: 'Paragraph Indent',
  };

  return scopes.map((scope) => labels[scope]).join(', ');
}
