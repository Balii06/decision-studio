import assert from 'node:assert/strict';
import test from 'node:test';
import { bindComponentGeometry, generateGeometryVariables, GEOMETRY_TOKENS } from '../src/generators/geometry';
import { collectionDisplayName, FOUNDATIONS_COLLECTION } from '../src/types';

function node(type = 'FRAME', children: any[] = []): any {
  return { type, children, layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'MIN',
    paddingLeft: 8, paddingRight: 7, paddingTop: 8, paddingBottom: 8, itemSpacing: 8,
    topLeftRadius: 6, topRightRadius: 8, bottomLeftRadius: 6, bottomRightRadius: 8,
    width: 320, layoutSizingHorizontal: 'FILL', boundVariables: {}, getPluginData: () => '',
    setBoundVariable(field: string, variable: any) { this.boundVariables[field] = variable; } };
}

test('geometry binds exact matches, preserves mixed corners and responsive sizing', () => {
  const spacing: any = { id: 'spacing8' }, radius: any = { id: 'radius6' };
  const frame = node();
  frame.boundVariables.paddingTop = { id: 'designer' };
  bindComponentGeometry(frame, { spacing: new Map([[8, spacing]]), radius: new Map([[6, radius]]) });
  assert.equal(frame.boundVariables.paddingLeft, spacing);
  assert.equal(frame.boundVariables.paddingRight, undefined);
  assert.equal(frame.boundVariables.paddingTop.id, 'designer');
  assert.equal(frame.boundVariables.topLeftRadius, radius);
  assert.equal(frame.boundVariables.topRightRadius, undefined);
  assert.equal(frame.width, 320);
  assert.equal(frame.layoutSizingHorizontal, 'FILL');
  assert.equal(frame.boundVariables.width, undefined);
});

test('geometry skips nested instances, icons, and automatic gaps', () => {
  const instance = node('INSTANCE', [node()]);
  const icon = node(); icon.getPluginData = () => 'search';
  const frame = node('FRAME', [instance, icon]);
  frame.primaryAxisAlignItems = 'SPACE_BETWEEN';
  bindComponentGeometry(frame, { spacing: new Map([[8, {} as any]]), radius: new Map() });
  assert.equal(frame.boundVariables.itemSpacing, undefined);
  assert.deepEqual(instance.boundVariables, {});
  assert.deepEqual(instance.children[0].boundVariables, {});
  assert.deepEqual(icon.boundVariables, {});
});

test('repeat geometry generation retains designer values and aliases', () => {
  const fullName = collectionDisplayName(FOUNDATIONS_COLLECTION);
  let writes = 0;
  const variables = new Map(GEOMETRY_TOKENS.map(token => [token.name, {
    name: token.name, resolvedType: 'FLOAT', valuesByMode: { value: token.value },
    setValueForMode() { writes++; },
  } as any]));
  variables.get('spacing/8').valuesByMode.value = 9;
  variables.get('spacing/12').valuesByMode.value = { type: 'VARIABLE_ALIAS', id: 'custom' };
  const bindings = generateGeometryVariables({ collections: new Map([[fullName, {
    name: fullName, modes: [{ name: 'Value', modeId: 'value' }],
  } as any]]), variables: new Map([[fullName, variables]]), textStyles: new Map(), effectStyles: new Map() });
  assert.equal(writes, 0);
  assert.equal(bindings.spacing.has(8), false);
  assert.equal(bindings.spacing.has(12), false);
  assert.equal(bindings.spacing.has(16), true);
});

test('new geometry variables receive token values despite Figma zero defaults', () => {
  const previous = (globalThis as any).figma;
  const fullName = collectionDisplayName(FOUNDATIONS_COLLECTION);
  const collection: any = { name: fullName, modes: [{ name: 'Value', modeId: 'value' }] };
  (globalThis as any).figma = { variables: { createVariable(name: string) {
    return { name, resolvedType: 'FLOAT', valuesByMode: { value: 0 },
      setValueForMode(mode: string, value: number) { this.valuesByMode[mode] = value; } };
  } } };
  try {
    const bindings = generateGeometryVariables({ collections: new Map([[fullName, collection]]),
      variables: new Map([[fullName, new Map()]]), textStyles: new Map(), effectStyles: new Map() });
    for (const value of [3, 5, 7, 9, 11, 24, 72]) {
      const slot = node('SLOT');
      slot.itemSpacing = slot.paddingTop = value;
      bindComponentGeometry(slot, bindings);
      assert.equal(slot.boundVariables.itemSpacing.valuesByMode.value, value);
      assert.equal(slot.boundVariables.paddingTop.name, 'spacing/' + value);
    }
    assert.equal(bindings.radius.get(6)?.valuesByMode.value, 6);
  } finally { (globalThis as any).figma = previous; }
});

test('Pro geometry creates styled values without changing foundation values and preserves edited style tokens', () => {
  const previous = (globalThis as any).figma;
  const names = [collectionDisplayName(FOUNDATIONS_COLLECTION), collectionDisplayName('Component Style')];
  const collections = new Map(names.map(name => [name, { name, modes: [{ name: 'Value', modeId: 'value' }] } as any]));
  const variables = new Map(names.map(name => [name, new Map<string, any>()]));
  (globalThis as any).figma = { variables: { createVariable(name: string) {
    return { id: name, name, resolvedType: 'FLOAT', valuesByMode: { value: 0 }, setValueForMode(mode: string, value: number) { this.valuesByMode[mode] = value; } };
  } } };
  try {
    const context = { collections, variables, textStyles: new Map(), effectStyles: new Map() };
    const style = { density: 'spacious' as const, corners: 'rounded' as const };
    const result = generateGeometryVariables(context, style);
    assert.equal(result.spacing.get(16)?.valuesByMode.value, 20);
    assert.equal(result.radius.get(6)?.valuesByMode.value, 9);
    for (const radius of [1,3,4.5,5,6,7,7.5,9,10,14,15,18,20,25,32]) {
      assert.equal(result.defaultRadius?.get(radius)?.valuesByMode.value,radius);
    }
    const skeleton = node('RECTANGLE');
    skeleton.topLeftRadius = 4.5;
    bindComponentGeometry(skeleton,result);
    assert.equal(skeleton.boundVariables.topLeftRadius.name,'spacious-rounded/radius/4_5');
    skeleton.topLeftRadius = skeleton.boundVariables.topLeftRadius.valuesByMode.value;
    bindComponentGeometry(skeleton,generateGeometryVariables(context));
    assert.equal(skeleton.boundVariables.topLeftRadius.name,'radius/4_5');
    assert.equal(result.defaultSpacing?.get(16)?.valuesByMode.value, 16);
    result.spacing.get(16)!.setValueForMode('value', 22);
    assert.equal(generateGeometryVariables(context, style).spacing.get(16)?.valuesByMode.value, 22);
    assert.equal(generateGeometryVariables(context).spacing.get(16)?.valuesByMode.value, 16);
  } finally { (globalThis as any).figma = previous; }
});


test('legacy pill corners use the full radius token and retain custom bindings', () => {
  const pill = node();
  pill.topLeftRadius = pill.topRightRadius = 999;
  pill.boundVariables.topRightRadius = {id:'custom'};
  bindComponentGeometry(pill,{spacing:new Map(),radius:new Map([[9999,{id:'full'} as Variable]])});
  assert.equal(pill.boundVariables.topLeftRadius.id,'full');
  assert.equal(pill.boundVariables.topRightRadius.id,'custom');
});
