export function effectivelyVisible(node: SceneNode, root: ComponentNode): boolean {
  let current: BaseNode | null = node;
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    if ('visible' in current && !current.visible) return false;
    if ('opacity' in current && current.opacity === 0) return false;
    if (current === root) break;
    current = current.parent;
  }
  return true;
}

export function inactiveContent(node: SceneNode, root: ComponentNode): boolean {
  let current: BaseNode | null = node;
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    if ((current.type === 'INSTANCE' || current.type === 'COMPONENT') && /(?:^|,\s*)State=Disabled(?:,|$)/.test(current.name)) return true;
    if (current === root) break;
    current = current.parent;
  }
  return false;
}

export function contrastThreshold(fontSize: unknown, weight: unknown): number {
  return typeof fontSize === 'number' && (fontSize >= 24 || (fontSize >= 56 / 3 && typeof weight === 'number' && weight >= 700)) ? 3 : 4.5;
}

export function targetSizeStatus(width: number, height: number): 'review-spacing' | 'recommend-larger' | 'sufficient' {
  if (width < 24 || height < 24) return 'review-spacing';
  return width < 44 || height < 44 ? 'recommend-larger' : 'sufficient';
}

export function compositeColor(foreground: RGB, background: RGB, opacity: number): RGB {
  return { r: foreground.r * opacity + background.r * (1 - opacity), g: foreground.g * opacity + background.g * (1 - opacity), b: foreground.b * opacity + background.b * (1 - opacity) };
}

export function renderedTextColors(node: SceneNode, root: ComponentNode, names: ReadonlyMap<string, string>, colors: ReadonlyMap<string, RGB>, foregroundPaint: 'fills' | 'strokes' = 'fills', defaultSurface?: RGB): { foreground: RGB; background: RGB } | undefined {
  const read = (node: SceneNode, property: 'fills' | 'strokes' = 'fills') => {
    const value = (node as SceneNode & Partial<Record<'fills' | 'strokes', readonly Paint[] | typeof figma.mixed>>)[property];
    if (!Array.isArray(value)) return undefined;
    const paints = value.filter((fill: Paint) => fill.visible !== false);
    if (!paints.length) return null;
    if (paints.length !== 1 || paints[0].type !== 'SOLID') return undefined;
    const paint = paints[0] as SolidPaint;
    if (paint.blendMode && paint.blendMode !== 'NORMAL') return undefined;
    const id = paint.boundVariables?.color?.id;
    const color = id ? colors.get(names.get(id) ?? '') : paint.color;
    return color ? { color, opacity: paint.opacity ?? 1 } : undefined;
  };
  const foreground = read(node, foregroundPaint);
  if (!foreground) return undefined;
  const layers: Array<{ color: RGB; opacity: number }> = [];
  let current: BaseNode | null = node === root ? null : node.parent;
  let opaque = false;
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    // Group compositing and blending need a rendered inspection, not a guessed ratio.
    if ('opacity' in current && current.opacity !== 1) return undefined;
    if ('blendMode' in current && !['NORMAL', 'PASS_THROUGH'].includes(current.blendMode)) return undefined;
    if (!opaque) {
      const layer = current.type === 'GROUP' ? null : read(current as SceneNode);
      if (layer === undefined) return undefined;
      if (layer) { layers.push(layer); opaque = layer.opacity === 1; }
    }
    if (current === root) break;
    current = current.parent;
  }
  let background = opaque ? layers.pop()?.color : defaultSurface;
  if (!background) return undefined;
  for (let index = layers.length - 1; index >= 0; index--) background = compositeColor(layers[index].color, background, layers[index].opacity);
  if ('blendMode' in node && !['NORMAL', 'PASS_THROUGH'].includes(node.blendMode)) return undefined;
  return { foreground: compositeColor(foreground.color, background, foreground.opacity * ('opacity' in node ? node.opacity : 1)), background };
}
