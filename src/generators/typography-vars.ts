import { FOUNDATIONS_COLLECTION } from '../types';
import { TYPOGRAPHY_NUMBERS } from '../tokens/definitions';
import { foundationTokenCollectionName, copyFoundationValue, configureVariable, getOrCreateCollection, getOrCreateVariable } from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';
import type { GenerateInput } from '../types';

export interface TypographyResult {
  collection: VariableCollection;
  modeId: string;
  variables: Map<string, Variable>;
}

export function generateTypographyVariables(
  context: ReconciliationContext,
  input: GenerateInput,
): TypographyResult {
  const destination = foundationTokenCollectionName(context.collections, new Set(), 'Typography', []);
  const { collection, modeIds } = getOrCreateCollection(context, destination, ['Value']);
  const modeId = modeIds.Value;
  const variables = new Map<string, Variable>();

  // Earlier builds generated implementation-detail variables for every text style.
  // They made the public token collection noisy and are no longer used.
  const collectionVariables = context.variables.get(collection.name);
  const deprecatedVariables = new Set([
    'leading/tight',
    'leading/snug',
    'leading/normal',
    'leading/relaxed',
  ]);
  if (collectionVariables && destination === 'Typography') {
    for (const [name, variable] of [...collectionVariables]) {
      if (name.startsWith('style/') || deprecatedVariables.has(name)) {
        variable.remove();
        collectionVariables.delete(name);
      }
    }
  }

  for (const token of TYPOGRAPHY_NUMBERS) {
    const fontRole = token.name.startsWith('font/')
      ? token.name.slice('font/'.length) as 'display' | 'body' | 'mono'
      : undefined;
    const value = fontRole ? input.fonts?.[fontRole] ?? token.value : token.value;
    const isString = typeof value === 'string';
    const groupName = `typography/${token.name}`;
    if (destination === FOUNDATIONS_COLLECTION && !collectionVariables?.has(groupName)) {
      const old = collectionVariables?.get(token.name);
      if (old) {
        old.name = groupName;
        collectionVariables!.delete(token.name);
        collectionVariables!.set(groupName, old);
      }
    }
    const variable = getOrCreateVariable(
      context,
      collection,
      destination === FOUNDATIONS_COLLECTION ? groupName : token.name,
      isString ? 'STRING' : 'FLOAT',
    );

    variable.setValueForMode(modeId, value);
    configureVariable(variable, token.meta, token.meta.scopes, token.name);
    variables.set(token.name, variable);
    copyFoundationValue(context, collection, variable, groupName, value);
  }

  return { collection, modeId, variables };
}
