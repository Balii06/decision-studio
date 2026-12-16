import { FOUNDATIONS_COLLECTION } from '../types';
import { OPACITY_TOKENS, RADIUS_TOKENS } from '../tokens/definitions';
import { findBrandCollection, foundationTokenCollectionName, copyFoundationValue, findStudioCollection, configureVariable, getOrCreateCollection, getOrCreateVariable } from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';

export function generateRadiusVariables(context: ReconciliationContext): { count: number } {
  const brand = findBrandCollection(context.collections);
  const name = foundationTokenCollectionName(context.collections, context.variables.get(brand?.name ?? '') ?? new Set(), 'Border Radius', RADIUS_TOKENS.map(token => token.name));
  const { collection, modeIds } = getOrCreateCollection(context, name, ['Value']);
  const modeId = modeIds.Value;

  for (const token of RADIUS_TOKENS) {
    const variable = getOrCreateVariable(context, collection, token.name, 'FLOAT');
    variable.setValueForMode(modeId, token.value);
    configureVariable(variable, token.meta, token.meta.scopes, token.name);
    copyFoundationValue(context, collection, variable, token.name, token.value);
  }

  return { count: RADIUS_TOKENS.length };
}

export function generateOpacityVariables(context: ReconciliationContext): { count: number } {
  const { collection, modeIds } = getOrCreateCollection(context, findStudioCollection(context.collections, 'Opacity') ? 'Opacity' : FOUNDATIONS_COLLECTION, ['Value']);
  const modeId = modeIds.Value;

  for (const token of OPACITY_TOKENS) {
    const variable = getOrCreateVariable(context, collection, token.name, 'FLOAT');
    variable.setValueForMode(modeId, token.value);
    configureVariable(variable, token.meta, token.meta.scopes, token.name);
    copyFoundationValue(context, collection, variable, token.name, token.value);
  }

  return { count: OPACITY_TOKENS.length };
}
