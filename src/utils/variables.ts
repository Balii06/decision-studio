import { collectionNames, isStudioCollection, COLOR_PRIMITIVES_COLLECTION, LEGACY_COLOR_PRIMITIVES_COLLECTION, FOUNDATIONS_COLLECTION } from '../types';
import { formatDescription, toCodeSyntax } from '../tokens/guide';
import { normalizeColorScopes } from '../tokens/scopes';
import type { TokenMeta } from '../types';

export async function findCollectionsByPrefix(
  prefix?: string,
): Promise<VariableCollection[]> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  return collections.filter((collection) => prefix === undefined ? isStudioCollection(collection.name) : collection.name.startsWith(prefix));
}

export interface ReconciliationContext {
  collections: Map<string, VariableCollection>;
  variables: Map<string, Map<string, Variable>>;
  textStyles: Map<string, TextStyle>;
  effectStyles: Map<string, EffectStyle>;
}

const GENERATED_STYLE_MARKER = 'decision-den';

function normalizeStyleName(name: string): string {
  return name
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .join('/')
    .toLowerCase();
}

function isDecisionDenStyle(name: string): boolean {
  return normalizeStyleName(name).startsWith('dd/');
}

export async function prepareReconciliationContext(): Promise<ReconciliationContext> {
  const collections = new Map<string, VariableCollection>();
  const variables = new Map<string, Map<string, Variable>>();

  for (const collection of await findCollectionsByPrefix()) {
    collections.set(collection.name, collection);
    const collectionVariables = new Map<string, Variable>();
    for (const variableId of collection.variableIds) {
      const variable = await figma.variables.getVariableByIdAsync(variableId);
      if (variable) collectionVariables.set(variable.name, variable);
    }
    variables.set(collection.name, collectionVariables);
  }

  return {
    collections,
    variables,
    textStyles: new Map(
      (await figma.getLocalTextStylesAsync())
        .filter((style) => isDecisionDenStyle(style.name))
        .map((style) => [normalizeStyleName(style.name), style]),
    ),
    effectStyles: new Map(
      (await figma.getLocalEffectStylesAsync())
        .filter((style) => isDecisionDenStyle(style.name))
        .map((style) => [normalizeStyleName(style.name), style]),
    ),
  };
}

export function findStudioCollection(
  collections: ReadonlyMap<string, VariableCollection>,
  name: string,
  legacyNames: readonly string[] = [],
): VariableCollection | undefined {
  for (const candidate of collectionNames(name, legacyNames)) {
    const collection = collections.get(candidate);
    if (collection) return collection;
  }
}

export function foundationTokenCollectionName(
  collections: ReadonlyMap<string, VariableCollection>,
  brandTokenNames: ReadonlySet<string> | ReadonlyMap<string, Variable>,
  splitName: string,
  tokenNames: Iterable<string>,
  legacyNames: readonly string[] = [],
): string {
  if (findStudioCollection(collections, splitName, legacyNames)) return splitName;
  for (const name of tokenNames) {
    if (brandTokenNames.has(name)) return COLOR_PRIMITIVES_COLLECTION;
  }
  return FOUNDATIONS_COLLECTION;
}

export function findBrandCollection(collections: ReadonlyMap<string, VariableCollection>): VariableCollection | undefined {
  return findStudioCollection(collections, COLOR_PRIMITIVES_COLLECTION, [LEGACY_COLOR_PRIMITIVES_COLLECTION]);
}

export function getOrCreateCollection(
  context: ReconciliationContext,
  name: string,
  modeNames: string[],
  legacyNames: string[] = [],
): {
  collection: VariableCollection;
  modeIds: Record<string, string>;
} {
  const [fullName, ...oldNames] = collectionNames(name, legacyNames);
  let collection = context.collections.get(fullName);
  if (!collection) {
    const legacyFullName = oldNames.find((legacyName) => context.collections.has(legacyName));
    if (legacyFullName) {
      collection = context.collections.get(legacyFullName);
      if (collection) {
        const collectionVariables = context.variables.get(legacyFullName) ?? new Map();
        collection.name = fullName;
        context.collections.delete(legacyFullName);
        context.variables.delete(legacyFullName);
        context.collections.set(fullName, collection);
        context.variables.set(fullName, collectionVariables);
      }
    }
  }
  if (!collection) {
    collection = figma.variables.createVariableCollection(fullName);
    context.collections.set(fullName, collection);
    context.variables.set(fullName, new Map());
  }
  const modeIds: Record<string, string> = {};
  for (let index = 0; index < modeNames.length; index += 1) {
    const modeName = modeNames[index];
    const existing = collection.modes.find((mode) => mode.name === modeName);
    if (existing) {
      modeIds[modeName] = existing.modeId;
    } else if (index === 0 && collection.modes.length === 1 && !modeNames.includes(collection.modes[0].name)) {
      collection.renameMode(collection.modes[0].modeId, modeName);
      modeIds[modeName] = collection.modes[0].modeId;
    } else {
      try {
        modeIds[modeName] = collection.addMode(modeName);
      } catch (error) {
        if (error instanceof Error && /limited to.*modes? only/i.test(error.message)) {
          throw new Error(`Figma cannot add the ${modeName} mode to ${fullName} because this file has reached its variable-mode limit. Decision Studio Pro does not change Figma's mode limits. Use a file that supports the required modes, or use Free generation for light-only foundations.`);
        }
        throw error;
      }
    }
  }

  return { collection, modeIds };
}

export function primitiveColorKey(name: string): string {
  return name.startsWith('color/') ? name.slice('color/'.length) : name;
}

export function getOrCreatePrimitiveColor(context: ReconciliationContext, collection: VariableCollection, name: string): Variable {
  const key = primitiveColorKey(name);
  const variables = context.variables.get(collection.name);
  const groupedName = `color/${key}`;
  return getOrCreateVariable(context, collection, variables?.has(groupedName) || !variables?.has(key) ? groupedName : key, 'COLOR');
}

export function isGeneratedFoundationAlias(variable: Variable): boolean {
  return /^Aliases .+ to preserve existing bindings\.$/.test(variable.description);
}

/** Populate the consolidated group without replacing existing variable IDs. */
export function copyFoundationValue(
  context: ReconciliationContext,
  sourceCollection: VariableCollection,
  source: Variable,
  name: string,
  fallback: number | string,
): void {
  if (sourceCollection.name === collectionNames(FOUNDATIONS_COLLECTION)[0] || sourceCollection.modes.length !== 1) return;
  const { collection, modeIds } = getOrCreateCollection(context, FOUNDATIONS_COLLECTION, ['Value']);
  const existing = context.variables.get(collection.name)?.get(name);
  if (existing && !isGeneratedFoundationAlias(existing)) return;
  const entry = getOrCreateVariable(context, collection, name, source.resolvedType);

  const visited = new Set<string>();
  let target: Variable | undefined = source;
  let value: VariableValue | undefined = source.valuesByMode[sourceCollection.modes[0].modeId];
  while (target && typeof value === 'object' && value !== null && 'type' in value && !visited.has(target.id)) {
    visited.add(target.id);
    const id: string = value.id;
    target = undefined;
    for (const variables of context.variables.values()) {
      target = [...variables.values()].find(variable => variable.id === id);
      if (target) break;
    }
    const owner: VariableCollection | undefined = target && [...context.collections.values()].find(item => item.id === target?.variableCollectionId);
    value = owner && target?.valuesByMode[owner.defaultModeId];
  }
  entry.scopes = source.scopes;
  entry.description = source.description;
  const literal = typeof value === 'number' || typeof value === 'string' ? value : fallback;
  entry.setValueForMode(modeIds.Value, typeof literal === typeof fallback ? literal : fallback);
}

export function getOrCreateVariable(
  context: ReconciliationContext,
  collection: VariableCollection,
  name: string,
  type: VariableResolvedDataType,
): Variable {
  const collectionVariables = context.variables.get(collection.name) ?? new Map<string, Variable>();
  context.variables.set(collection.name, collectionVariables);
  const existing = collectionVariables.get(name);
  if (existing) {
    if (existing.resolvedType !== type) {
      throw new Error(
        `Cannot safely update ${collection.name}/${name}: expected ${type}, found ${existing.resolvedType}`,
      );
    }
    return existing;
  }

  const variable = figma.variables.createVariable(name, collection, type);
  collectionVariables.set(name, variable);
  return variable;
}

export function getOrCreateTextStyle(
  context: ReconciliationContext,
  name: string,
  legacyNames: string[] = [],
): TextStyle {
  const key = normalizeStyleName(name);
  let existing = context.textStyles.get(key);
  if (!existing) {
    const legacyKey = legacyNames
      .map(normalizeStyleName)
      .find((candidate) => context.textStyles.has(candidate));
    if (legacyKey) {
      existing = context.textStyles.get(legacyKey);
      if (existing) {
        existing.name = name;
        context.textStyles.delete(legacyKey);
        context.textStyles.set(key, existing);
      }
    }
  }
  if (existing) {
    existing.setPluginData('owner', GENERATED_STYLE_MARKER);
    return existing;
  }
  const style = figma.createTextStyle();
  style.name = name;
  style.setPluginData('owner', GENERATED_STYLE_MARKER);
  context.textStyles.set(key, style);
  return style;
}

export function getOrCreateEffectStyle(
  context: ReconciliationContext,
  name: string,
): EffectStyle {
  const key = normalizeStyleName(name);
  const existing = context.effectStyles.get(key);
  if (existing) {
    existing.setPluginData('owner', GENERATED_STYLE_MARKER);
    return existing;
  }
  const style = figma.createEffectStyle();
  style.name = name;
  style.setPluginData('owner', GENERATED_STYLE_MARKER);
  context.effectStyles.set(key, style);
  return style;
}

export function configureVariable(
  variable: Variable,
  meta: Pick<TokenMeta, 'usage' | 'example' | 'do' | 'dont' | 'category'>,
  scopes: VariableScope[],
  codeName: string,
): void {
  variable.description = formatDescription({
    usage: meta.usage,
    example: meta.example,
    do: meta.do,
    dont: meta.dont,
    category: meta.category,
    scopes,
  });
  variable.scopes = normalizeColorScopes(scopes);
  variable.setVariableCodeSyntax('WEB', toCodeSyntax(codeName));
}

export function setColorValue(
  variable: Variable,
  modeId: string,
  hex: string,
): void {
  const rgb = hexToRgb(hex);
  variable.setValueForMode(modeId, rgb);
}

function hexToRgb(hex: string): RGB {
  const normalized = hex.replace('#', '').trim();
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized;
  const int = parseInt(value, 16);
  return {
    r: ((int >> 16) & 255) / 255,
    g: ((int >> 8) & 255) / 255,
    b: (int & 255) / 255,
  };
}

export type FontResolver = (family: string, weight: number) => FontName;

function fontStyleWeight(style: string): number {
  const normalized = style.toLowerCase().replace(/[\s-]/g, '');
  if (normalized.includes('black')) return 900;
  if (normalized.includes('extrabold')) return 800;
  if (normalized.includes('semibold') || normalized.includes('demibold')) return 600;
  if (normalized.includes('bold')) return 700;
  if (normalized.includes('medium')) return 500;
  if (normalized.includes('light')) return 300;
  return 400;
}

function fontStyleMatchScore(font: FontName, targetWeight: number): number {
  const normalized = font.style.toLowerCase().replace(/[\s-]/g, '');
  const weightDistance = Math.abs(fontStyleWeight(font.style) - targetWeight);
  const italicPenalty = normalized.includes('italic') || normalized.includes('oblique') ? 1000 : 0;
  const uprightRegularBonus = targetWeight === 400 &&
    ['regular', 'normal', 'book', 'roman'].includes(normalized)
    ? -1
    : 0;
  return weightDistance + italicPenalty + uprightRegularBonus;
}

export async function loadFonts(families: string[]): Promise<FontResolver> {
  const available = await figma.listAvailableFontsAsync();
  const byFamily = new Map<string, FontName[]>();
  for (const { fontName } of available) {
    const key = fontName.family.toLowerCase();
    const list = byFamily.get(key) ?? [];
    list.push(fontName);
    byFamily.set(key, list);
  }

  const resolved = new Map<string, FontName>();
  for (const family of new Set(families)) {
    const candidates = byFamily.get(family.toLowerCase());
    if (!candidates?.length) throw new Error(`Font family “${family}” is not available in Figma`);
    for (const weight of [400, 500, 600, 700]) {
      const match = [...candidates].sort(
        (a, b) => fontStyleMatchScore(a, weight) - fontStyleMatchScore(b, weight),
      )[0];
      resolved.set(`${family.toLowerCase()}:${weight}`, match);
      await figma.loadFontAsync(match);
    }
  }

  return (family, weight) => {
    const normalizedWeight = weight >= 700 ? 700 : weight >= 600 ? 600 : weight >= 500 ? 500 : 400;
    const font = resolved.get(`${family.toLowerCase()}:${normalizedWeight}`);
    if (!font) throw new Error(`Font family “${family}” was not prepared`);
    return font;
  };
}

export async function getOrCreateReferencePage(): Promise<PageNode> {
  await figma.loadAllPagesAsync();
  const existing = figma.root.children.find((page) => page.name === 'Token Reference');
  if (existing && existing.type === 'PAGE') {
    await existing.loadAsync();
    for (const child of [...existing.children]) {
      child.remove();
    }
    return existing;
  }

  const page = figma.createPage();
  page.name = 'Token Reference';
  return page;
}
