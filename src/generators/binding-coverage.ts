export type BindingCoverage = {
  spacing: number;
  spacingBound: number;
  paints: number;
  radii?: number;
  radiiBound?: number;
  typography?: number;
  typographyBound?: number;
  radiusIssues?: Array<{id: string; label: string}>;
  typographyIssues?: Array<{id: string; label: string}>;
  examples: string[];
  spacingNodes?: string[];
  paintNodes?: string[];
  sizingIssues?: Array<{id: string; label: string}>;
};

export function inspectSpacing(node: FrameNode | ComponentNode | SlotNode, family: string, coverage: BindingCoverage) {
  if (node.layoutMode !== 'HORIZONTAL' && node.layoutMode !== 'VERTICAL') return;
  const bindings = node.boundVariables;
  for (const field of ['paddingLeft','paddingRight','paddingTop','paddingBottom','itemSpacing','counterAxisSpacing'] as const) {
    if (field === 'itemSpacing' && node.primaryAxisAlignItems === 'SPACE_BETWEEN') continue;
    if (field === 'counterAxisSpacing' && (node.layoutWrap !== 'WRAP' || node.counterAxisAlignContent === 'SPACE_BETWEEN')) continue;
    const value = node[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
    coverage.spacing++;
    if (bindings?.[field]) coverage.spacingBound++;
    else if (coverage.examples.length < 3) {
      (coverage.spacingNodes ??= []).push(node.id);
      coverage.examples.push([family, node.name, field + ' (' + value + ' px)'].filter(Boolean).join(' / '));
    }
  }
}

export function inspectCorners(node: SceneNode, family: string, coverage: BindingCoverage) {
  if (!('topLeftRadius' in node) || node.type === 'INSTANCE' || node.getPluginData('icon-request')) return;
  const bindings = node.boundVariables;
  const missing: string[] = [];
  for (const field of ['topLeftRadius','topRightRadius','bottomLeftRadius','bottomRightRadius'] as const) {
    const value = node[field];
    if (!Number.isFinite(value) || value <= 0) continue;
    coverage.radii = (coverage.radii ?? 0) + 1;
    if (bindings?.cornerRadius || bindings?.[field]) coverage.radiiBound = (coverage.radiiBound ?? 0) + 1;
    else missing.push(field.replace('Radius','') + ' ' + value);
  }
  if (missing.length && (coverage.radiusIssues?.length ?? 0) < 3) {
    (coverage.radiusIssues ??= []).push({id:node.id,label:[family,node.name,missing.join(', ') + ' px'].join(' / ')});
  }
}

// Inspect each used local style once, even when hundreds of variants share it.
export function inspectStyleVariables(style: TextStyle, layer: TextNode, coverage: BindingCoverage) {
  const missing: string[] = [];
  for (const field of ['fontFamily','fontWeight','fontSize','lineHeight','letterSpacing'] as const) {
    coverage.typography = (coverage.typography ?? 0) + 1;
    if (style.boundVariables?.[field]) coverage.typographyBound = (coverage.typographyBound ?? 0) + 1;
    else missing.push(field);
  }
  if (missing.length && (coverage.typographyIssues?.length ?? 0) < 3) {
    (coverage.typographyIssues ??= []).push({id:layer.id,label:style.name + ' / ' + missing.join(', ')});
  }
}
