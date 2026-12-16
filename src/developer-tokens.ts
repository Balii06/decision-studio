import { GEOMETRY_COLLECTION, LEGACY_GEOMETRY_COLLECTION } from './generators/geometry';
import { collectionNames, COLOR_PRIMITIVES_COLLECTION, COLOR_TOKENS_COLLECTION, COMPONENT_TOKENS_COLLECTION, FOUNDATIONS_COLLECTION, LEGACY_COLOR_PRIMITIVES_COLLECTION, LEGACY_COLOR_TOKENS_COLLECTION } from './types';
import { findCollectionsByPrefix, findStudioCollection, primitiveColorKey } from './utils/variables';

type Theme = 'light' | 'dark';
type Token = {
  name: string;
  collection: string;
  property: string;
  values: Partial<Record<Theme, string>>;
};

function foundationProperty(name: string): string | undefined {
  if (/^(spacing|radius)\//.test(name)) return name;
  if (/^(font|size|leading|tracking|weight)\//.test(name)) return `typography/${name}`;
  if (/^typography\/(font|size|leading|tracking|weight)\//.test(name)) return name;
}

function cssValue(value: VariableValue, path: string): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `${value}${path.startsWith('typography/weight/') ? '' : 'px'}`;
  }
  if (typeof value === 'string' && path.startsWith('typography/font/')) {
    const escaped = [...value].map(char => {
      const code = char.charCodeAt(0);
      return code < 32 || code === 127 || char === '"' || char === '\\' ? `\\${code.toString(16)} ` : char;
    }).join('');
    return `"${escaped}"`;
  }
  if (typeof value === 'object' && 'r' in value) {
    const channels = [value.r, value.g, value.b].map(channel => Math.round(channel * 255));
    if ('a' in value && value.a < 1) return `rgb(${channels.join(' ')} / ${value.a})`;
    return `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
  }
  throw new Error(`Unsupported value for ${path}. Check its Figma variable or alias.`);
}

export class MissingFoundationsError extends Error {}

export async function exportDeveloperTokens(): Promise<{ css: string; json: string; count: number; warnings: string[] }> {
  const collections = new Map<string, VariableCollection>();
  const warnings: string[] = [];
  for (const collection of await findCollectionsByPrefix()) {
    if (collections.has(collection.name)) throw new Error('Duplicate collection "' + collection.name + '". Rename one before exporting.');
    collections.set(collection.name, collection);
  }
  function selectCollection(name: string, legacy: string[] = []) {
    const selected = findStudioCollection(collections, name, legacy);
    if (selected) {
      for (const candidate of new Set(collectionNames(name, legacy))) {
        const other = collections.get(candidate);
        if (other && other.id !== selected.id && other.variableIds.length) {
          warnings.push('Skipped collection ' + candidate + ' in favor of ' + selected.name);
        }
      }
    }
    return selected;
  }
  const semantic = selectCollection(COLOR_TOKENS_COLLECTION, [LEGACY_COLOR_TOKENS_COLLECTION]);
  if (!semantic?.variableIds.length) {
    throw new MissingFoundationsError('Generate Decision Studio foundations in this Figma file before exporting.');
  }
  const sources: { collection: VariableCollection | undefined; path: (name: string, type: VariableResolvedDataType) => string | undefined }[] = [
    { collection: semantic, path: (name: string) => `color/${name}` },
    { collection: selectCollection(COMPONENT_TOKENS_COLLECTION), path: (name: string) => `component/${name}` },
    { collection: selectCollection('Component Style'), path: (name: string) => `style/${name}` },
    { collection: selectCollection(GEOMETRY_COLLECTION, [LEGACY_GEOMETRY_COLLECTION]), path: foundationProperty },
    { collection: selectCollection('Border Radius'), path: foundationProperty },
    { collection: selectCollection('Typography'), path: foundationProperty },
    {
      collection: selectCollection(COLOR_PRIMITIVES_COLLECTION, [LEGACY_COLOR_PRIMITIVES_COLLECTION]),
      path: (name, type) => type === 'COLOR' ? `primitive/${primitiveColorKey(name)}` : foundationProperty(name),
    },
    { collection: selectCollection(FOUNDATIONS_COLLECTION), path: foundationProperty },
  ];
  const variables = new Map<string, Promise<Variable | null>>();
  const modeCollections = new Map([...collections.values()].map(collection => [collection.id, Promise.resolve<VariableCollection | null>(collection)]));

  function getVariable(id: string): Promise<Variable | null> {
    const cached = variables.get(id) ?? figma.variables.getVariableByIdAsync(id);
    variables.set(id, cached);
    return cached;
  }

  async function resolve(variable: Variable, theme: Theme, visited = new Set<string>()): Promise<VariableValue> {
    if (visited.has(variable.id)) throw new Error(`Circular Figma variable alias at ${variable.name}.`);
    visited.add(variable.id);
    const id = variable.variableCollectionId;
    const pending = modeCollections.get(id) ?? figma.variables.getVariableCollectionByIdAsync(id);
    modeCollections.set(id, pending);
    const collection = await pending;
    if (!collection) throw new Error(`Missing Figma collection for ${variable.name}.`);
    const mode = collection.modes.find(entry => entry.name.toLowerCase() === theme);
    const value = variable.valuesByMode[mode?.modeId ?? collection.defaultModeId];
    if (value === undefined) throw new Error(`Missing ${theme} value for ${variable.name}.`);
    if (typeof value !== 'object' || !('type' in value)) return value;
    const target = await getVariable(value.id);
    if (!target) throw new Error(`Unresolved Figma variable alias at ${variable.name}.`);
    return resolve(target, theme, visited);
  }

  const themes: Theme[] = sources.some(({ collection }) => collection?.modes.some(mode => mode.name.toLowerCase() === 'dark'))
    ? ['light', 'dark'] : ['light'];
  const tokens = new Map<string, Token>();
  const cssProperties = new Set<string>();
  for (const { collection, path } of sources) {
    if (!collection) continue;
    const ids = collection.variableIds;
    const entries = await Promise.all(ids.map(getVariable));
    for (const [index, variable] of entries.entries()) {
      if (!variable) {
        warnings.push(collection.name + ' is missing variable ' + ids[index]);
        continue;
      }
      const name = path(variable.name, variable.resolvedType);
      if (!name) continue;
      const property = `--ds-${name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}`;
      const values: Token['values'] = {};
      for (const theme of themes) values[theme] = cssValue(await resolve(variable, theme), name);
      // Split collections take precedence over legacy combined foundations.
      const existing = tokens.get(name);
      if (existing) {
        if (themes.some(theme => existing.values[theme] !== values[theme])) {
          warnings.push(name + ' uses ' + existing.collection + ' instead of a conflicting value in ' + collection.name);
        }
        continue;
      }
      if (cssProperties.has(property)) throw new Error('Figma variable names collide at ' + property + '.');
      cssProperties.add(property);
      tokens.set(name, { name, collection: collection.name, property, values });
    }
  }
  if (!tokens.size) throw new Error('No readable tokens found. Refresh the file and try again.');
  const sorted = [...tokens.values()].sort((a, b) => a.property.localeCompare(b.property, 'en'));
  const css = themes.map(theme => {
    const selector = theme === 'light' ? ':root, [data-theme="light"]' : '[data-theme="dark"]';
    const declarations = sorted.map(token => `  ${token.property}: ${token.values[theme]};`).join('\n');
    const hasDark = theme === 'light' && themes.includes('dark') ? '  --ds-has-dark: 1;\n' : '';
    return `${selector} {\n  color-scheme: ${theme};\n${hasDark}${declarations}\n}`;
  }).join('\n\n');
  return { count: sorted.length, warnings, css: `${css}\n`, json: `${JSON.stringify({ schemaVersion: 1, themes, tokens: sorted }, null, 2)}\n` };
}
