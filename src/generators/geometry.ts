import { collectionDisplayName, COLOR_PRIMITIVES_COLLECTION, LEGACY_COLOR_PRIMITIVES_COLLECTION, FOUNDATIONS_COLLECTION } from '../types';
import { findStudioCollection, foundationTokenCollectionName, copyFoundationValue, isGeneratedFoundationAlias, getOrCreateCollection, getOrCreateVariable } from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';
import { normalizeVisualStyle, styledGeometry, type VisualStyle } from '../visual-style';

export const GEOMETRY_COLLECTION = 'Spacing Tokens';
export const LEGACY_GEOMETRY_COLLECTION = 'Component Geometry';
export const GEOMETRY_TOKENS = [
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 56, 64, 72, 80].map(value => ({ name: `spacing/${value}`, value, kind: 'spacing' as const })),
  ...[1, 3, 4.5, 5, 6, 7, 7.5, 9, 10, 14, 15, 18, 20, 25, 32].map(value => ({ name: 'radius/' + String(value).replace('.', '_'), value, kind: 'radius' as const })),
];

export interface GeometryBindings {
  spacing: Map<number, Variable>;
  radius: Map<number, Variable>;
  originalValues?: Map<string, number>;
  defaultSpacing?: Map<number, Variable>;
  defaultRadius?: Map<number, Variable>;
}

export function generateGeometryVariables(context: ReconciliationContext, selection?: VisualStyle, reuseFoundations = false): GeometryBindings {
  const bindings: GeometryBindings = { spacing: new Map(), radius: new Map() };
  const brand = findStudioCollection(context.collections, COLOR_PRIMITIVES_COLLECTION, [LEGACY_COLOR_PRIMITIVES_COLLECTION]);
  const name = foundationTokenCollectionName(context.collections, context.variables.get(brand?.name ?? '') ?? new Set(), GEOMETRY_COLLECTION,
    GEOMETRY_TOKENS.map(token => token.name), [LEGACY_GEOMETRY_COLLECTION]);
  const selected = findStudioCollection(context.collections, name);
  const selectedVariables = selected && context.variables.get(selected.name);
  const valueMode = selected?.modes.find(mode => mode.name === 'Value');
  const canReuseGeometry = valueMode && GEOMETRY_TOKENS.every(token =>
    selectedVariables?.get(token.name)?.valuesByMode[valueMode.modeId] !== undefined);
  const shared = name !== GEOMETRY_COLLECTION;
  const destination = reuseFoundations && shared && !canReuseGeometry ? GEOMETRY_COLLECTION : name;
  const { collection, modeIds } = reuseFoundations && shared && canReuseGeometry && selected
    ? { collection: selected, modeIds: { Value: valueMode.modeId } }
    : getOrCreateCollection(context, destination, ['Value'], [LEGACY_GEOMETRY_COLLECTION]);
  for (const token of GEOMETRY_TOKENS) {
    const existed = context.variables.get(collection.name)?.has(token.name);
    const variable = getOrCreateVariable(context, collection, token.name, 'FLOAT');
    // Preserve designer edits, including aliases, on repeat generation.
    if (!existed || variable.valuesByMode[modeIds.Value] === undefined || (!reuseFoundations && isGeneratedFoundationAlias(variable))) variable.setValueForMode(modeIds.Value, token.value);
    if (reuseFoundations && shared && canReuseGeometry) {
      if (variable.valuesByMode[modeIds.Value] === token.value) bindings[token.kind].set(token.value, variable);
      continue;
    }
    variable.scopes = token.kind === 'radius' ? ['CORNER_RADIUS'] : ['GAP'];
    variable.description = `Shared component ${token.kind}. Existing values are preserved when regenerating.`;
    if (!reuseFoundations) copyFoundationValue(context, collection, variable, token.name, token.value);
    if (variable.valuesByMode[modeIds.Value] === token.value) bindings[token.kind].set(token.value, variable);
  }
  const radiusCollections = [brand, findStudioCollection(context.collections, FOUNDATIONS_COLLECTION), findStudioCollection(context.collections, 'Border Radius')];
  for (const radiusCollection of radiusCollections) {
    if (!radiusCollection) continue;
    for (const variable of context.variables.get(radiusCollection.name)?.values() ?? []) {
      if (!variable.name.startsWith('radius/') || GEOMETRY_TOKENS.some(token => token.name === variable.name)) continue;
      const mode = radiusCollection.modes.find(item => item.name === 'Value')?.modeId ?? radiusCollection.defaultModeId;
      const value = variable.valuesByMode[mode];
      if (variable.resolvedType === 'FLOAT' && typeof value === 'number') bindings.radius.set(value, variable);
    }
  }
  const style = normalizeVisualStyle(selection, true);
  const originalValues = new Map<string, number>();
  for (const map of [bindings.spacing, bindings.radius]) {
    for (const [value, variable] of map) originalValues.set(variable.id, value);
  }
  const styleName = findStudioCollection(context.collections, 'Component Style')?.name ?? collectionDisplayName('Component Style');
  for (const variable of context.variables.get(styleName)?.values() ?? []) {
    const match = /\/(spacing|radius)\/(\d+(?:_\d+)?)$/.exec(variable.name);
    if (match) originalValues.set(variable.id, Number(match[2].replace('_', '.')));
  }
  bindings.originalValues = originalValues;
  bindings.defaultSpacing = new Map(bindings.spacing);
  bindings.defaultRadius = new Map(bindings.radius);
  if (style.density !== 'comfortable' || style.corners !== 'soft') {
    const themed = getOrCreateCollection(context, 'Component Style', ['Value']);
    for (const kind of ['spacing', 'radius'] as const) {
      for (const [value] of bindings[kind]) {
        const name = `${style.density}-${style.corners}/${kind}/${String(value).replace('.', '_')}`;
        const existed = context.variables.get(themed.collection.name)?.has(name);
        const variable = getOrCreateVariable(context, themed.collection, name, 'FLOAT');
        if (!existed || variable.valuesByMode[themed.modeIds.Value] === undefined) {
          variable.setValueForMode(themed.modeIds.Value, styledGeometry(value, kind, style));
        }
        variable.scopes = kind === 'radius' ? ['CORNER_RADIUS'] : ['GAP'];
        variable.description = `Component style: ${style.density} spacing, ${style.corners} corners. Base ${kind}: ${value}. Manual token edits are preserved.`;
        originalValues.set(variable.id, value);
        bindings[kind].set(value, variable);
      }
    }
  }
  return bindings;
}

export function bindComponentGeometry(node: SceneNode, bindings: GeometryBindings): void {
  if (node.type === 'INSTANCE' || node.getPluginData('icon-request')) return;
  const bind = (field: VariableBindableNodeField, value: unknown, variables: Map<number, Variable>) => {
    if (typeof value !== 'number') return;
    const bound = node.boundVariables?.[field as keyof NonNullable<SceneNode['boundVariables']>];
    if (bound) {
      if (!('id' in bound) || typeof bound.id !== 'string') return;
      const original = bindings.originalValues?.get(bound.id);
      if (original === undefined) return; // Never replace a designer's custom binding.
      value = original;
    }
    const variable = variables.get(value as number);
    if (variable) node.setBoundVariable(field, variable);
  };
  // Per-corner fields support mixed radii without flattening them.
  if ('topLeftRadius' in node) {
    for (const field of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'] as const) {
      const circular = node.width === node.height && node[field] >= node.width / 2;
      const map = circular ? bindings.defaultRadius ?? bindings.radius : bindings.radius;
      // Legacy pills used 999px. Both values clamp to a fully rounded end.
      const radius = node[field] === 999 && !map.has(999) && map.has(9999) ? 9999 : node[field];
      if (!node.boundVariables?.cornerRadius) bind(field, radius, map);
    }
  }
  if ('layoutMode' in node && node.layoutMode !== 'NONE') {
    for (const field of ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing'] as const) {
      // Fixed-height controls retain their vertical padding and hit area.
      const fixedHeight = node.layoutMode === 'VERTICAL' ? node.primaryAxisSizingMode === 'FIXED' : node.counterAxisSizingMode === 'FIXED';
      const fixedWidth = node.layoutMode === 'HORIZONTAL' ? node.primaryAxisSizingMode === 'FIXED' : node.counterAxisSizingMode === 'FIXED';
      const retain = (fixedHeight && (field === 'paddingTop' || field === 'paddingBottom'))
        || (fixedWidth && (field === 'paddingLeft' || field === 'paddingRight'))
        || (field === 'itemSpacing' && node.primaryAxisSizingMode === 'FIXED');
      const map = retain ? bindings.defaultSpacing ?? bindings.spacing : bindings.spacing;
      if (field !== 'itemSpacing' || node.primaryAxisAlignItems !== 'SPACE_BETWEEN') bind(field, node[field], map);
    }
    if (node.layoutWrap === 'WRAP' && node.counterAxisAlignContent !== 'SPACE_BETWEEN') bind('counterAxisSpacing', node.counterAxisSpacing, bindings.spacing);
  }
  if ('children' in node) for (const child of node.children) bindComponentGeometry(child, bindings);
}

export function connectLibraryGeometry(page: PageNode, bindings?: GeometryBindings): void {
  if (!bindings) return;
  for (const component of page.findAll(node => node.type === 'COMPONENT' && node.getPluginData('owner') === 'decision-den-component-library')) {
    bindComponentGeometry(component, bindings);
  }
}
