import assert from 'node:assert/strict';
import test from 'node:test';
import { exportDeveloperTokens, MissingFoundationsError } from '../src/developer-tokens';
import { collectionDisplayName, collectionNames, COLOR_PRIMITIVES_COLLECTION, COLOR_TOKENS_COLLECTION, COMPONENT_TOKENS_COLLECTION, FOUNDATIONS_COLLECTION } from '../src/types';

function fixture(context: Parameters<Parameters<typeof test>[1]>[0], dark = true) {
  const lightMode = { name: 'Light', modeId: 'light' };
  const darkMode = { name: 'Dark', modeId: 'dark' };
  const semanticModes = dark ? [lightMode, darkMode] : [lightMode];
  const collections = [
    { id: 'primitives', name: collectionDisplayName(COLOR_PRIMITIVES_COLLECTION), defaultModeId: 'value', modes: [{ name: 'Value', modeId: 'value' }], variableIds: ['unused-color'] },
    { id: 'semantic', name: collectionNames(COLOR_TOKENS_COLLECTION)[1], defaultModeId: 'light', modes: semanticModes, variableIds: ['action'] },
    { id: 'components', name: collectionDisplayName(COMPONENT_TOKENS_COLLECTION), defaultModeId: 'light', modes: semanticModes, variableIds: ['button'] },
    { id: 'foundations', name: collectionDisplayName(FOUNDATIONS_COLLECTION), defaultModeId: 'value', modes: [{ name: 'Value', modeId: 'value' }], variableIds: ['font', 'weight', 'spacing'] },
    { id: 'library', name: 'Linked palette', defaultModeId: 'shared', modes: [{ name: 'Default', modeId: 'shared' }], variableIds: ['brand'] },
  ];
  const alias = (id: string): VariableAlias => ({ type: 'VARIABLE_ALIAS', id });
  const variables = [
    { id: 'unused-color', name: 'color/primary/100', resolvedType: 'COLOR', variableCollectionId: 'primitives', valuesByMode: { value: { r: 0, g: 1, b: 0 } } },
    { id: 'action', name: 'action/primary/default', variableCollectionId: 'semantic', valuesByMode: { light: alias('brand'), dark: { r: 1, g: 1, b: 1 } } },
    { id: 'button', name: 'button/primary/container/default', variableCollectionId: 'components', valuesByMode: { light: alias('action'), dark: alias('action') } },
    { id: 'brand', name: 'brand', variableCollectionId: 'library', valuesByMode: { shared: { r: 0, g: 0, b: 1 } } },
    { id: 'font', name: 'typography/font/body', variableCollectionId: 'foundations', valuesByMode: { value: 'Inter' } },
    { id: 'weight', name: 'typography/weight/semibold', variableCollectionId: 'foundations', valuesByMode: { value: 600 } },
    { id: 'spacing', name: 'spacing/12', variableCollectionId: 'foundations', valuesByMode: { value: 12 } },
  ];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'figma');
  Object.defineProperty(globalThis, 'figma', { configurable: true, value: {
    variables: {
      getLocalVariableCollectionsAsync: async () => collections.filter(collection => collection.id !== 'library'),
      getVariableCollectionByIdAsync: async (id: string) => collections.find(collection => collection.id === id) ?? null,
      getVariableByIdAsync: async (id: string) => variables.find(variable => variable.id === id) ?? null,
    },
  } });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'figma', original);
    else Reflect.deleteProperty(globalThis, 'figma');
  });
  return { collections, variables };
}

test('developer export follows edited alias values into CSS and JSON for each mode', async context => {
  const { variables } = fixture(context);
  const before = await exportDeveloperTokens();
  assert.match(before.css, /--ds-component-button-primary-container-default: #0000ff;/);
  assert.match(before.css, /\[data-theme="dark"\] \{[^}]*--ds-component-button-primary-container-default: #ffffff;/);
  assert.match(before.css, /--ds-spacing-12: 12px;/);
  assert.match(before.css, /--ds-typography-font-body: "Inter";/);
  assert.match(before.css, /--ds-typography-weight-semibold: 600;/);
  assert.match(before.css, /--ds-primitive-primary-100: #00ff00;/);

  const brand = variables.find(variable => variable.id === 'brand');
  if (!brand?.valuesByMode.shared) throw new Error('Brand fixture missing');
  brand.valuesByMode.shared = { r: 1, g: 0, b: 0 };
  const after = await exportDeveloperTokens();
  assert.match(after.css, /--ds-component-button-primary-container-default: #ff0000;/);
  const snapshot = JSON.parse(after.json);
  assert.equal(snapshot.schemaVersion, 1);
  assert.deepEqual(snapshot.themes, ['light', 'dark']);
  assert.deepEqual(snapshot.tokens.find((token: { name: string }) => token.name === 'component/button/primary/container/default').values,
    { light: '#ff0000', dark: '#ffffff' });
});

test('developer export supports a light-only system and reports unresolved aliases', async context => {
  const { variables } = fixture(context, false);
  const files = await exportDeveloperTokens();
  assert.doesNotMatch(files.css, /data-theme="dark"/);
  assert.deepEqual(JSON.parse(files.json).themes, ['light']);
  variables.splice(variables.findIndex(variable => variable.id === 'brand'), 1);
  await assert.rejects(exportDeveloperTokens(), /Unresolved Figma variable alias/);
});

test('export reports missing IDs and conflicting values but merges equal tokens', async context => {
  const { collections, variables } = fixture(context);
  collections[0].variableIds.push('lost', 'spacing-copy');
  const spacing = variables.find(item => item.id === 'spacing')!;
  const copy = { ...spacing, id: 'spacing-copy', variableCollectionId: 'primitives' };
  variables.push(copy);
  const equal = await exportDeveloperTokens();
  assert.equal(equal.warnings.length, 1);
  assert.match(equal.warnings[0], /lost/);
  assert.equal(equal.count, JSON.parse(equal.json).tokens.length);
  copy.valuesByMode = { value: 22 };
  const conflicting = await exportDeveloperTokens();
  assert.match(conflicting.warnings.join(' '), /spacing\/12 uses .*conflicting/);
  assert.match(conflicting.css, /--ds-spacing-12: 22px/);
  collections.push({ ...collections[0], id: 'duplicate' });
  await assert.rejects(exportDeveloperTokens(), /Duplicate collection/);
});

test('missing semantic foundations produce an actionable export state', async context => {
  const { collections } = fixture(context);
  collections.splice(0);
  await assert.rejects(exportDeveloperTokens(), MissingFoundationsError);
});
