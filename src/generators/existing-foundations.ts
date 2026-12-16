import { planLabelRepairs } from './label-repair';
import { componentSemanticRoles } from './components';
import { FOUNDATIONS_COLLECTION, collectionNames, COMPONENT_TOKENS_COLLECTION, COLOR_TOKENS_COLLECTION, LEGACY_COLOR_TOKENS_COLLECTION } from '../types';
import type { DesignSystemPreview } from '../types';
import { actionStatePairs, legacyStateLabels } from '../tokens/action-states';
import { SEMANTIC_COLORS } from '../tokens/semantic-colors';
import { TEXT_STYLES, EFFECT_STYLE_DEFS, TYPOGRAPHY_NUMBERS, RADIUS_TOKENS, OPACITY_TOKENS } from '../tokens/definitions';
import { contrastRatio } from '../tokens/semantic-mappings';
import { findBrandCollection, findStudioCollection, type ReconciliationContext } from '../utils/variables';
import type { SemanticResult } from './semantic';

const styleKey = (name: string) => name.split('/').map((part) => part.trim()).join('/').toLowerCase();
const hex = (color: RGB) => '#' + [color.r, color.g, color.b].map((channel) => Math.round(channel * 255).toString(16).padStart(2, '0')).join('').toUpperCase();

/** Read only: never repairs or regenerates user-edited foundations. */
export async function readExistingFoundations(context: ReconciliationContext, requireStyles: boolean, requireComponentColors = false) {
  const candidates = [...context.collections.values()].filter((collection) =>
    collectionNames(COLOR_TOKENS_COLLECTION, [LEGACY_COLOR_TOKENS_COLLECTION]).includes(collection.name));
  if (candidates.length === 0) throw new Error('We couldn’t find Decision Studio’s mapped colors in this file.\n\nUnder Foundations, choose “Create / update foundations from plugin settings”, then preview and generate your foundations first. After that, you can reuse them to create components.\n\nIf you already created them, check that you’re in the correct Figma file and that the mapped color collection hasn’t been renamed.\n\nNothing in your file was changed.');
  if (candidates.length > 1) throw new Error('We found more than one Decision Studio mapped color collection.\n\nWe can’t tell which one your components should use. Check these collections in Figma before trying again: ' + candidates.map((candidate) => candidate.name).join(', ') + '.\n\nNothing in your file was changed.');
  const collection = candidates[0];
  const modes = Object.fromEntries(collection.modes.map((mode) => [mode.name, mode.modeId]));
  if (!modes.Light || !modes.Dark) throw new Error('Existing mapped colors need both Light and Dark modes for Pro components. Review and explicitly update foundations to add Dark mode, or restore the missing mode. Nothing was changed.');
  const variables = new Map(context.variables.get(collection.name)!);
  // Legacy files shared the default foreground. Inspect that actual value without writing aliases.
  for (const [name, fallback] of legacyStateLabels) {
    const existing = variables.get(fallback);
    if (!variables.has(name) && existing) variables.set(name, existing);
  }
  const missing = SEMANTIC_COLORS.filter((token) => variables.get(token.name)?.resolvedType !== 'COLOR').map((token) => token.name);
  if (requireStyles) {
    for (const [name, definitions] of [['Typography', TYPOGRAPHY_NUMBERS], ['Border Radius', RADIUS_TOKENS], ['Opacity', OPACITY_TOKENS]] as const) {
      const split = findStudioCollection(context.collections, name);
      const owner = split ?? findStudioCollection(context.collections, FOUNDATIONS_COLLECTION);
      const existing = owner && context.variables.get(owner.name);
      const legacyBrand = name === 'Border Radius' && !split ? findBrandCollection(context.collections) : undefined;
      for (const definition of definitions) {
        const expectedType = typeof definition.value === 'string' ? 'STRING' : 'FLOAT';
        const variable = existing?.get(name === 'Typography' && !split ? `typography/${definition.name}` : definition.name) ?? existing?.get(definition.name) ?? context.variables.get(legacyBrand?.name ?? '')?.get(definition.name);
        if (variable?.resolvedType !== expectedType) missing.push(`${name}/${definition.name}`);
      }
    }
    for (const definition of TEXT_STYLES) if (!context.textStyles.has(styleKey(`DD/${definition.name}`))) missing.push(`Text style: ${definition.name}`);
    for (const definition of EFFECT_STYLE_DEFS) if (!context.effectStyles.has(styleKey(`DD/${definition.name}`))) missing.push(`Effect style: ${definition.name}`);
  }
  if (missing.length) throw new Error(`Cannot reuse foundations. Missing or incompatible dependencies (${missing.length}): ${missing.slice(0, 12).join(', ')}. Restore these items or explicitly choose Update foundations. No foundations were changed.`);
  const inspected = new Map<string, unknown>();
  const variableCache = new Map([...context.variables.values()].flatMap((values) => [...values.values()].map((variable) => [variable.id, variable] as const)));
  const collectionCache = new Map([...context.collections.values()].map((item) => [item.id, item]));
  const colorCache = new Map<string, RGB>();
  async function resolve(variable: Variable, modeName: string, visited = new Set<string>()): Promise<RGB> {
    const key = `${variable.id}:${modeName}`;
    const cached = colorCache.get(key);
    if (cached) return cached;
    if (visited.has(variable.id)) throw new Error(`Circular color alias: ${variable.name}. Resolve this mapping in Figma before continuing.`);
    visited.add(variable.id);
    const owner = collectionCache.get(variable.variableCollectionId) ?? await figma.variables.getVariableCollectionByIdAsync(variable.variableCollectionId);
    if (!owner) throw new Error(`Missing collection for ${variable.name}`);
    const modeId = owner.modes.find((mode) => mode.name === modeName)?.modeId ?? owner.defaultModeId;
    const value = variable.valuesByMode[modeId];
    inspected.set(variable.id, [variable.name, variable.valuesByMode, owner.modes]);
    if (typeof value === 'object' && value && 'type' in value) {
      const target = variableCache.get(value.id) ?? await figma.variables.getVariableByIdAsync(value.id);
      if (!target) throw new Error(`Broken alias in ${variable.name}. Restore its referenced variable before continuing.`);
      const resolved = await resolve(target, modeName, visited);
      colorCache.set(key, resolved);
      return resolved;
    }
    if (typeof value !== 'object' || !value || !('r' in value)) throw new Error(`Invalid color value in ${variable.name}`);
    if ('a' in value && value.a !== 1) throw new Error(`Translucent color ${variable.name} requires review before component generation; its contrast depends on the backdrop. No foundations were changed.`);
    const resolved = { r: value.r, g: value.g, b: value.b };
    colorCache.set(key, resolved);
    return resolved;
  }
  const lightColors = new Map<string, RGB>();
  const darkColors = new Map<string, RGB>();
  for (const token of SEMANTIC_COLORS) {
    lightColors.set(token.name, await resolve(variables.get(token.name)!, 'Light'));
    darkColors.set(token.name, await resolve(variables.get(token.name)!, 'Dark'));
  }
  if (requireComponentColors) {
    const roles = [...componentSemanticRoles(lightColors, darkColors).values()];
    const missing = roles.filter(role => {
      const variable = variables.get(role.name);
      return variable?.resolvedType !== 'COLOR' || variable.valuesByMode[modes.Light] === undefined || variable.valuesByMode[modes.Dark] === undefined;
    });
    if (missing.length) throw new Error('Existing foundations are missing semantic roles used by the component library. Choose Create / update foundations and preview the changes to add the roles, then regenerate. No foundations were changed.');
    for (const role of roles) {
      lightColors.set(role.name, await resolve(variables.get(role.name)!, 'Light'));
      darkColors.set(role.name, await resolve(variables.get(role.name)!, 'Dark'));
    }
  }
  const semantics: SemanticResult = { collection, modeIds: modes, variables, lightColors, darkColors };
  const revision = JSON.stringify([
    [...inspected.entries()].sort(([a], [b]) => a.localeCompare(b)),
    [...context.variables.entries()].filter(([name]) => !collectionNames(COMPONENT_TOKENS_COLLECTION).includes(name)).map(([name, values]) => [name, [...values.values()].map((v) => [v.id, v.name, v.valuesByMode])]),
    [...context.textStyles.values()].map((style) => [style.id, style.name, style.fontName, style.fontSize, style.lineHeight, style.letterSpacing, style.boundVariables]),
    [...context.effectStyles.values()].map((style) => [style.id, style.name, style.effects]),
  ]);
  const mappings = SEMANTIC_COLORS.map((token) => ({ name: token.name, category: token.meta.category, light: hex(lightColors.get(token.name)!), dark: hex(darkColors.get(token.name)!), lightHex: hex(lightColors.get(token.name)!), darkHex: hex(darkColors.get(token.name)!) }));
  const pairs = [['Primary text / page', 'text/primary', 'background/default'], ['Secondary text / page', 'text/secondary', 'background/default'], ['Primary text / surface', 'text/primary', 'surface/default']];
  pairs.push(...actionStatePairs);
  const contrast = pairs.map(([label, foreground, background]) => {
    const lightRatio = contrastRatio(hex(lightColors.get(foreground)!), hex(lightColors.get(background)!));
    const darkRatio = contrastRatio(hex(darkColors.get(foreground)!), hex(darkColors.get(background)!));
    return { label, foreground, background, lightRatio: Math.round(lightRatio * 100) / 100, darkRatio: Math.round(darkRatio * 100) / 100, lightPass: lightRatio >= 4.5, darkPass: darkRatio >= 4.5 };
  });
  const preview: DesignSystemPreview = { palettes: [], mappings, contrast, primitiveOptions: [], collections: [], foundationReuse: { revision, message: 'Use current Figma foundations, including manual edits. Foundation variables, text styles, and effect styles will not be overwritten. Color checks below are read from this file.' } };
  if (actionStatePairs.length && preview.foundationReuse) preview.foundationReuse.labelRepairs = planLabelRepairs(semantics);
  return { semantics, revision, preview };
}
