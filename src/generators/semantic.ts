import { componentSemanticRoles } from './components';
import { SEMANTIC_COLORS, validateSemanticColorDefinitions } from '../tokens/semantic-colors';
import { resolveSemanticMappings } from '../tokens/semantic-mappings';
import { configureVariable, getOrCreateCollection, getOrCreateVariable } from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';
import type { PrimitiveResult } from './primitives';
import type { GenerateInput } from '../types';
import { COLOR_TOKENS_COLLECTION, LEGACY_COLOR_TOKENS_COLLECTION } from '../types';
import { hexToFigmaColor } from '../color/oklch';

export interface SemanticResult {
  collection: VariableCollection;
  modeIds: Record<string, string>;
  variables: Map<string, Variable>;
  lightColors: Map<string, RGB>;
  darkColors: Map<string, RGB>;
}

export function generateSemanticColors(
  primitives: PrimitiveResult,
  input: GenerateInput,
  context: ReconciliationContext,
  includeDark = true,
): SemanticResult {
  validateSemanticColorDefinitions();
  const { collection, modeIds } = getOrCreateCollection(
    context,
    COLOR_TOKENS_COLLECTION,
    includeDark ? ['Light', 'Dark'] : ['Light'],
    [LEGACY_COLOR_TOKENS_COLLECTION],
  );
  const variables = new Map<string, Variable>();
  const lightColors = new Map<string, RGB>();
  const darkColors = new Map<string, RGB>();
  const mappings = resolveSemanticMappings(input, primitives.hexValues);

  for (const token of SEMANTIC_COLORS) {
    const mapping = mappings.get(token.name)!;
    const variable = getOrCreateVariable(context, collection, token.name, 'COLOR');
    const lightPrimitive = primitives.variables.get(mapping.light);
    const darkPrimitive = primitives.variables.get(mapping.dark);

    if (!lightPrimitive || !darkPrimitive) {
      throw new Error(`Missing primitive for semantic token ${token.name}`);
    }

    variable.setValueForMode(
      modeIds.Light,
      figma.variables.createVariableAlias(lightPrimitive),
    );
    if (includeDark && modeIds.Dark) {
      variable.setValueForMode(
        modeIds.Dark,
        figma.variables.createVariableAlias(darkPrimitive),
      );
    }

    configureVariable(variable, token.meta, token.meta.scopes, `color/${token.name}`);
    variables.set(token.name, variable);
    lightColors.set(token.name, hexToFigmaColor(primitives.hexValues.get(mapping.light)!));
    darkColors.set(token.name, hexToFigmaColor(primitives.hexValues.get(mapping.dark)!));
  }

  if (includeDark) {
    for (const role of componentSemanticRoles(lightColors, darkColors).values()) {
      const variable = getOrCreateVariable(context, collection, role.name, 'COLOR');
      variable.setValueForMode(modeIds.Light, role.light);
      variable.setValueForMode(modeIds.Dark, role.dark);
      variable.description = role.source
        ? `Contrast-aware component role generated from ${role.source}. Review both modes when editing this role.`
        : 'Light and Dark text colors used by the component contrast repair.';
      variables.set(role.name, variable);
      lightColors.set(role.name, role.light);
      darkColors.set(role.name, role.dark);
    }
  }

  return { collection, modeIds, variables, lightColors, darkColors };
}
