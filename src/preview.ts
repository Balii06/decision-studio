import { componentSemanticRoles } from './generators/components';
import { GEOMETRY_COLLECTION, LEGACY_GEOMETRY_COLLECTION, GEOMETRY_TOKENS } from './generators/geometry';
import { hexToRgb, rgbToOklch } from './color/oklch';
import { buildPrimitiveHexValues, buildPrimitiveScales } from './generators/primitives';
import { actionStatePairs, stateLabelsEnabled } from './tokens/action-states';
import { SEMANTIC_COLORS, validateSemanticColorDefinitions } from './tokens/semantic-colors';
import { COMPONENT_COLORS, validateComponentColorDefinitions } from './tokens/component-colors';
import { contrastRatio, resolveSemanticMappings } from './tokens/semantic-mappings';
import {
  EFFECT_STYLE_DEFS,
  OPACITY_TOKENS,
  RADIUS_TOKENS,
  TYPOGRAPHY_NUMBERS,
} from './tokens/definitions';
import {
  collectionDisplayName,
  FOUNDATIONS_COLLECTION,
  COLOR_PRIMITIVES_COLLECTION,
  COLOR_STEPS,
  COLOR_TOKENS_COLLECTION,
  COMPONENT_TOKENS_COLLECTION,
  LEGACY_COLOR_PRIMITIVES_COLLECTION,
  LEGACY_COLOR_TOKENS_COLLECTION,
} from './types';
import type {
  DesignSystemPreview,
  GenerateInput,
  PreviewContrastCheck,
  PreviewSemanticMapping,
} from './types';
import { findCollectionsByPrefix, findStudioCollection, foundationTokenCollectionName, isGeneratedFoundationAlias, primitiveColorKey } from './utils/variables';

const COLLECTION_DEFS = [
  { name: COLOR_PRIMITIVES_COLLECTION, legacy: [LEGACY_COLOR_PRIMITIVES_COLLECTION] },
  { name: COLOR_TOKENS_COLLECTION, legacy: [LEGACY_COLOR_TOKENS_COLLECTION] },
  { name: COMPONENT_TOKENS_COLLECTION, legacy: [] },
  { name: FOUNDATIONS_COLLECTION, legacy: [] },
  { name: 'Typography', legacy: [] },
  { name: 'Border Radius', legacy: [] },
  { name: GEOMETRY_COLLECTION, legacy: [LEGACY_GEOMETRY_COLLECTION] },
  { name: 'Opacity', legacy: [] },
  { name: 'Effects', legacy: [] },
] as const;

interface DesiredVariable {
  name: string;
  type: VariableResolvedDataType;
  values: Record<string, VariableValue | { aliasName: string }>;
}

const CONTRAST_PAIRS: Array<[string, string, string]> = [
  ['Primary text / page', 'text/primary', 'background/default'],
  ['Secondary text / page', 'text/secondary', 'background/default'],
  ['Primary text / default surface', 'text/primary', 'surface/default'],
  ['Primary text / raised surface', 'text/primary', 'surface/raised'],
  ['Primary text / overlay surface', 'text/primary', 'surface/overlay'],
  ['Secondary text / default surface', 'text/secondary', 'surface/default'],
  ['Secondary text / raised surface', 'text/secondary', 'surface/raised'],
  ['Secondary text / overlay surface', 'text/secondary', 'surface/overlay'],
  ['Secondary text / subtle surface', 'text/secondary', 'surface/subtle'],
  ['Inverse text / inverse', 'text/inverse', 'background/inverse'],
  ['Primary action content', 'action/primary/on-primary', 'action/primary/default'],
  ['Secondary action content', 'action/secondary/on-primary', 'action/secondary/default'],
  ['Tertiary action content', 'action/tertiary/on-primary', 'action/tertiary/default'],
  ...actionStatePairs,
  ['Link / page', 'text/link', 'background/default'],
  ['Success message', 'status/success/text', 'status/success/subtle'],
  ['Warning message', 'status/warning/text', 'status/warning/subtle'],
  ['Error message', 'status/error/text', 'status/error/subtle'],
  ['Info message', 'status/info/text', 'status/info/subtle'],
  ['Success on-color', 'status/success/on-color', 'status/success/default'],
  ['Warning on-color', 'status/warning/on-color', 'status/warning/default'],
  ['Error on-color', 'status/error/on-color', 'status/error/default'],
  ['Info on-color', 'status/info/on-color', 'status/info/default'],
];

function roundedRatio(value: number): number {
  return (stateLabelsEnabled ? Math.floor(value * 100) : Math.round(value * 100)) / 100;
}

function valuesEqual(current: VariableValue | undefined, desired: VariableValue | { aliasName: string }, primitiveIds: Map<string, string>): boolean {
  if (current === undefined) return false;
  if (typeof desired === 'object' && desired !== null && 'aliasName' in desired) {
    return (
      typeof current === 'object' &&
      current !== null &&
      'type' in current &&
      current.type === 'VARIABLE_ALIAS' &&
      current.id === primitiveIds.get(desired.aliasName)
    );
  }
  if (typeof current !== typeof desired) return false;
  if (typeof desired === 'number' && typeof current === 'number') {
    return Math.abs(current - desired) < 0.0001;
  }
  if (typeof desired === 'string' || typeof desired === 'boolean') return current === desired;
  if (typeof current !== 'object' || current === null || typeof desired !== 'object') return false;
  const currentRecord = current as unknown as Record<string, unknown>;
  const desiredRecord = desired as unknown as Record<string, unknown>;
  return Object.keys(desiredRecord).every((key) => {
    const left = currentRecord[key];
    const right = desiredRecord[key];
    return typeof left === 'number' && typeof right === 'number'
      ? Math.abs(left - right) < 0.0001
      : left === right;
  });
}

function desiredVariables(
  input: GenerateInput,
  hexValues: Map<string, string>,
  includeDark: boolean,
): Map<string, DesiredVariable[]> {
  const result = new Map<string, DesiredVariable[]>();
  const set = (collection: string, variables: DesiredVariable[]) =>
    result.set(collectionDisplayName(collection), variables);

  set(COLOR_PRIMITIVES_COLLECTION, [...hexValues].map(([name, hex]) => ({
    name,
    type: 'COLOR',
    values: { Value: hexToRgb(hex) },
  })));
  const mappings = resolveSemanticMappings(input, hexValues);
  set(COLOR_TOKENS_COLLECTION, SEMANTIC_COLORS.map((token) => {
    const mapping = mappings.get(token.name)!;
    return {
      name: token.name,
      type: 'COLOR',
      values: {
        Light: { aliasName: mapping.light },
        Dark: { aliasName: mapping.dark },
      },
    };
  }));
  const semanticColors = (mode: 'light' | 'dark') => new Map(
    [...mappings].map(([name, mapping]) => [name, hexToRgb(hexValues.get(mapping[mode])!)]),
  );
  const light = semanticColors('light');
  const dark = semanticColors('dark');
  const roles = includeDark ? componentSemanticRoles(light, dark) : new Map();
  const desiredSemanticColors = result.get(collectionDisplayName(COLOR_TOKENS_COLLECTION))!;
  for (const role of roles.values()) {
    desiredSemanticColors.push({ name: role.name, type: 'COLOR', values: { Light: role.light, Dark: role.dark } });
  }
  const componentAlias = (name: string, semantic: string): DesiredVariable => {
    const alias = { aliasName: `semantic:${semantic}` };
    return { name, type: 'COLOR', values: { Light: alias, Dark: alias } };
  };
  set(COMPONENT_TOKENS_COLLECTION, [
    ...COMPONENT_COLORS.map(token => componentAlias(token.name, roles.get(token.name)?.name ?? token.semantic)),
    ...[...roles].filter(([, role]) => !role.source).map(([name, role]) => componentAlias(name, role.name)),
  ]);
  set('Typography', TYPOGRAPHY_NUMBERS.map((token) => ({
    name: token.name,
    type: typeof token.value === 'string' ? 'STRING' : 'FLOAT',
    values: { Value: token.value },
  })));
  set('Border Radius', RADIUS_TOKENS.map((token) => ({
    name: token.name,
    type: 'FLOAT',
    values: { Value: token.value },
  })));
  set(GEOMETRY_COLLECTION, GEOMETRY_TOKENS.map(token => ({ name: token.name, type: 'FLOAT', values: { Value: token.value } })));
  set('Opacity', OPACITY_TOKENS.map((token) => ({
    name: token.name,
    type: 'FLOAT',
    values: { Value: token.value },
  })));
  set('Effects', EFFECT_STYLE_DEFS.flatMap((effect) =>
    effect.layers.flatMap((layer, layerIndex) => {
      const darkLayer = effect.darkLayers[layerIndex] ?? layer;
      const prefix = `${effect.name.toLowerCase()}/layer-${layerIndex + 1}`;
      return [
        { name: `${prefix}/color`, type: 'COLOR' as const, values: { Light: { r: 0, g: 0, b: 0, a: layer.alpha }, Dark: { r: 0, g: 0, b: 0, a: darkLayer.alpha } } },
        { name: `${prefix}/offsetX`, type: 'FLOAT' as const, values: { Light: layer.x, Dark: darkLayer.x } },
        { name: `${prefix}/offsetY`, type: 'FLOAT' as const, values: { Light: layer.y, Dark: darkLayer.y } },
        { name: `${prefix}/radius`, type: 'FLOAT' as const, values: { Light: layer.blur, Dark: darkLayer.blur } },
        { name: `${prefix}/spread`, type: 'FLOAT' as const, values: { Light: layer.spread, Dark: darkLayer.spread } },
      ];
    }),
  ));
  return result;
}

export async function buildDesignSystemPreview(input: GenerateInput, includeDark = true, includeConflictDetails = false): Promise<DesignSystemPreview> {
  validateSemanticColorDefinitions();
  validateComponentColorDefinitions(new Set(SEMANTIC_COLORS.map((token) => token.name)));
  const scales = buildPrimitiveScales(input);
  const hexValues = buildPrimitiveHexValues(input);
  const resolvedMappings = resolveSemanticMappings(input, hexValues);

  const mappings: PreviewSemanticMapping[] = SEMANTIC_COLORS.map((token) => {
    const mapping = resolvedMappings.get(token.name)!;
    const { light, dark } = mapping;
    const lightHex = hexValues.get(light);
    const darkHex = hexValues.get(dark);
    if (!lightHex || !darkHex) throw new Error(`Invalid primitive mapping for ${token.name}`);
    return { name: token.name, category: token.meta.category, light, dark, lightHex, darkHex };
  });

  const mappingByName = new Map(mappings.map((mapping) => [mapping.name, mapping]));
  const contrast: PreviewContrastCheck[] = CONTRAST_PAIRS.flatMap(
    ([label, foregroundName, backgroundName]) => {
      const foreground = mappingByName.get(foregroundName);
      const background = mappingByName.get(backgroundName);
      if (!foreground || !background) return [];
      const lightRatio = roundedRatio(contrastRatio(foreground.lightHex, background.lightHex));
      const darkRatio = roundedRatio(contrastRatio(foreground.darkHex, background.darkHex));
      return [{
        label,
        foreground: foregroundName,
        background: backgroundName,
        lightRatio,
        darkRatio,
        lightPass: lightRatio >= 4.5,
        darkPass: darkRatio >= 4.5,
      }];
    },
  );

  const existingCollections = new Map(
    (await findCollectionsByPrefix()).map((collection) => [collection.name, collection]),
  );
  const desiredByCollection = desiredVariables(input, hexValues, includeDark);
  const primitiveIds = new Map<string, string>();
  const brandTokenNames = new Set<string>();
  const existingPrimitiveCollection = findStudioCollection(existingCollections, COLOR_PRIMITIVES_COLLECTION, [LEGACY_COLOR_PRIMITIVES_COLLECTION]);
  if (existingPrimitiveCollection) {
    for (const variableId of existingPrimitiveCollection.variableIds) {
      const variable = await figma.variables.getVariableByIdAsync(variableId);
      if (variable?.resolvedType === 'COLOR') primitiveIds.set(primitiveColorKey(variable.name), variable.id);
      else if (variable) brandTokenNames.add(variable.name);
    }
  }
  const existingSemanticCollection = findStudioCollection(existingCollections, COLOR_TOKENS_COLLECTION, [LEGACY_COLOR_TOKENS_COLLECTION]);
  if (existingSemanticCollection) {
    for (const variableId of existingSemanticCollection.variableIds) {
      const variable = await figma.variables.getVariableByIdAsync(variableId);
      if (variable) primitiveIds.set(`semantic:${variable.name}`, variable.id);
    }
  }
  const primitiveOptions = [...hexValues.keys()];

  const collections = [];
  const includeSpacing = Boolean(includeDark && (input.generationModules?.componentLibrary || input.generationModules?.dashboardTemplates));
  const desiredSpacing = desiredByCollection.get(collectionDisplayName(GEOMETRY_COLLECTION)) ?? [];
  const spacingNames = new Set(desiredSpacing.map(token => token.name));
  const destinations = new Map<string, string>([
    ['Border Radius', foundationTokenCollectionName(existingCollections, brandTokenNames, 'Border Radius', RADIUS_TOKENS.map(token => token.name))],
    ['Typography', foundationTokenCollectionName(existingCollections, brandTokenNames, 'Typography', [])],
    ['Opacity', findStudioCollection(existingCollections, 'Opacity') ? 'Opacity' : FOUNDATIONS_COLLECTION],
    [GEOMETRY_COLLECTION, foundationTokenCollectionName(existingCollections, brandTokenNames, GEOMETRY_COLLECTION, spacingNames, [LEGACY_GEOMETRY_COLLECTION])],
  ]);
  const foundationName = collectionDisplayName(FOUNDATIONS_COLLECTION);
  const foundationCollection = findStudioCollection(existingCollections, FOUNDATIONS_COLLECTION);
  const foundationVariables = new Map<string, Variable>();
  for (const id of foundationCollection?.variableIds ?? []) {
    const variable = await figma.variables.getVariableByIdAsync(id);
    if (variable) foundationVariables.set(variable.name, variable);
  }
  for (const [source, destination] of destinations) {
    if (source === GEOMETRY_COLLECTION && !includeSpacing) continue;
    const sourceName = collectionDisplayName(source);
    const destinationName = collectionDisplayName(destination);
    const sourceTokens = desiredByCollection.get(sourceName) ?? [];
    const groupName = (name: string) => source === 'Typography' ? `typography/${name}` : name;
    if (destination === FOUNDATIONS_COLLECTION) {
      const grouped = sourceTokens.map(token => ({ ...token, name: groupName(token.name) }));
      desiredByCollection.set(foundationName, [...(desiredByCollection.get(foundationName) ?? []), ...grouped]);
      desiredByCollection.delete(sourceName);
      continue;
    }
    if (source !== destination) {
      desiredByCollection.set(destinationName, [...(desiredByCollection.get(destinationName) ?? []), ...sourceTokens]);
      desiredByCollection.delete(sourceName);
    }
    const legacyNames = source === GEOMETRY_COLLECTION ? [LEGACY_GEOMETRY_COLLECTION] : [];
    const legacy = findStudioCollection(existingCollections, destination, legacyNames);
    if (legacy?.modes.length !== 1) continue;
    const copies = sourceTokens.filter(token => {
      const existing = foundationVariables.get(groupName(token.name));
      return !existing || isGeneratedFoundationAlias(existing);
    }).map(token => ({ ...token, name: groupName(token.name) }));
    desiredByCollection.set(foundationName, [...(desiredByCollection.get(foundationName) ?? []), ...copies]);

  }
  for (const definition of COLLECTION_DEFS) {
    if (!includeDark && definition.name === COMPONENT_TOKENS_COLLECTION) continue;
    if (definition.name === GEOMETRY_COLLECTION && !includeSpacing) continue;
    if (definition.name === COMPONENT_TOKENS_COLLECTION && input.generationModules?.componentTokens === false
      && !input.generationModules.componentLibrary && !input.generationModules.dashboardTemplates) continue;
    const fullName = collectionDisplayName(definition.name);
    const desired = desiredByCollection.get(fullName);
    if (!desired?.length) continue;
    const collection = findStudioCollection(existingCollections, definition.name, definition.legacy);
    if (!collection) {
      collections.push({
        name: fullName,
        action: 'Create' as const,
        added: desired.length,
        updated: 0,
        unchanged: 0,
        conflicts: 0,
        retained: 0,
      });
      continue;
    }

    const existingVariables = new Map<string, Variable>();
    for (const variableId of collection.variableIds) {
      const variable = await figma.variables.getVariableByIdAsync(variableId);
      if (variable) existingVariables.set(definition.name === COLOR_PRIMITIVES_COLLECTION && variable.resolvedType === 'COLOR' ? primitiveColorKey(variable.name) : variable.name, variable);
    }
    const modeIds = new Map(collection.modes.map((mode) => [mode.name, mode.modeId]));
    let added = 0;
    let updated = 0;
    let unchanged = 0;
    let conflicts = 0;
    const conflictDetails = [];
    for (const target of desired) {
      const ungrouped = definition.name === FOUNDATIONS_COLLECTION && target.name.startsWith('typography/') ? target.name.slice('typography/'.length) : '';
      const current = existingVariables.get(target.name) ?? existingVariables.get(ungrouped);
      if (!current) {
        added += 1;
      } else if (current.resolvedType !== target.type) {
        conflicts += 1;
        if (includeConflictDetails) conflictDetails.push({ path: current.name, actual: current.resolvedType, expected: target.type });
      } else {
        const isUnchanged = Object.entries(target.values).every(([modeName, value]) => {
          const modeId = modeIds.get(modeName);
          return modeId ? (spacingNames.has(target.name) && target.type === 'FLOAT' ? current.valuesByMode[modeId] !== undefined && !isGeneratedFoundationAlias(current) : valuesEqual(current.valuesByMode[modeId], value, primitiveIds)) : false;
        });
        if (isUnchanged) unchanged += 1;
        else updated += 1;
      }
    }
    const targetNames = new Set(desired.map((target) => target.name));
    const retained = [...existingVariables.keys()].filter((name) => !targetNames.has(name)).length;
    collections.push({
      name: fullName,
      action: 'Update' as const,
      added,
      updated,
      unchanged,
      conflicts,
      ...(conflictDetails.length ? { conflictDetails } : {}),
      retained,
    });
  }

  return {
    palettes: Object.entries(scales).map(([name, scale]) => {
      const colors = COLOR_STEPS.map((step) => ({ step, hex: scale[step] }));
      const hex = hexValues.get(`${name}/base`);
      if (!hex) return { name: name as keyof typeof scales, colors };
      const lightness = rgbToOklch(hexToRgb(hex)).l;
      const distance = (step: number) => Math.abs(rgbToOklch(hexToRgb(scale[step])).l - lightness);
      const nearestStep = COLOR_STEPS.reduce((best, step) => distance(step) < distance(best) ? step : best);
      return { name: name as keyof typeof scales, colors, base: { hex, nearestStep } };
    }),
    mappings,
    contrast,
    collections,
    primitiveOptions,
  };
}
