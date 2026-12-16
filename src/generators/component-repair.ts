export type ComponentRepair = 'text-style' | 'text-height' | 'skeleton-height';

export function skeletonHeightRepair(node: SceneNode): boolean {
  const parent = node.parent;
  return !!(parent && parent.type === 'COMPONENT'
    && parent.getPluginData('owner') === 'decision-den-component-library'
    && parent.parent?.type === 'COMPONENT_SET' && parent.parent.name === 'Skeleton'
    && /(?:^|,\s*)Type=(Text|Card|Table-row)(?:,|$)/.test(parent.name)
    && parent.layoutMode !== 'NONE' && parent.layoutSizingVertical !== 'HUG'
    && !('layoutPositioning' in node && node.layoutPositioning === 'ABSOLUTE'));
}

export function textRepairs(node: SceneNode): ComponentRepair[] {
  if (node.type !== 'TEXT' || node.hasMissingFont || node.visible === false) return [];
  let parent: BaseNode | null = node.parent;
  while (parent && parent.type !== 'PAGE') {
    if (parent.type === 'INSTANCE') return [];
    parent = parent.parent;
  }
  const repairs: ComponentRepair[] = [];
  if (node.textStyleId === '' && node.getPluginData('dd-intended-text-style')) repairs.push('text-style');
  const container = node.parent;
  if (node.textAutoResize === 'NONE' && node.characters.trim() && node.layoutPositioning !== 'ABSOLUTE'
    && container && 'layoutMode' in container && container.layoutMode === 'VERTICAL'
    && container.layoutSizingVertical === 'HUG') repairs.push('text-height');
  return repairs;
}

export async function repairComponentText(node: SceneNode, repair: ComponentRepair): Promise<boolean> {
  // Re-evaluate the live node; the displayed report can be stale.
  if (repair === 'skeleton-height') {
    if (!skeletonHeightRepair(node)) return false;
    const parent = node.parent as ComponentNode;
    parent.layoutSizingVertical = 'HUG';
    return true;
  }
  if (node.type !== 'TEXT' || !textRepairs(node).includes(repair)) return false;
  if (repair === 'text-style') {
    const style = await figma.getStyleByIdAsync(node.getPluginData('dd-intended-text-style'));
    if (!style || style.type !== 'TEXT') return false;
    await figma.loadFontAsync(style.fontName);
    await node.setTextStyleIdAsync(style.id);
  } else {
    const fonts = node.getRangeAllFontNames(0, node.characters.length);
    for (const font of fonts) await figma.loadFontAsync(font);
    node.textAutoResize = 'HEIGHT';
  }
  return true;
}
