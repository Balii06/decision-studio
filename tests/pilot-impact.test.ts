import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDesignSystemPreview } from '../src/preview';
import { collectionDisplayName, COLOR_TOKENS_COLLECTION } from '../src/types';

test('only pilot review includes paths and types for conflicting variables', async context => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'figma');
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'figma', original);
    else Reflect.deleteProperty(globalThis, 'figma');
  });
  const name = collectionDisplayName(COLOR_TOKENS_COLLECTION);
  Object.defineProperty(globalThis, 'figma', { configurable: true, value: { variables: {
    getLocalVariableCollectionsAsync: async () => [{ name, variableIds: ['test'], modes: [] }],
    getVariableByIdAsync: async () => ({ id: 'test', name: 'text/primary', resolvedType: 'FLOAT', valuesByMode: {} }),
  } } });
  const input = { primary: '#6366F1', secondary: '#EC4899', tertiary: '#8B5CF6' };
  const pilot = await buildDesignSystemPreview(input, true, true);
  const normal = await buildDesignSystemPreview(input, true);
  const row = pilot.collections.find(item => item.name === name);
  assert.equal(row?.conflicts, 1);
  assert.deepEqual(row?.conflictDetails, [{ path: 'text/primary', actual: 'FLOAT', expected: 'COLOR' }]);
  assert.equal(normal.collections.find(item => item.name === name)?.conflictDetails, undefined);
});
