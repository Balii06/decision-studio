import assert from 'node:assert/strict';
import test from 'node:test';
import { applyLabelRepairs } from '../src/generators/label-repair';
import { readExistingFoundations } from '../src/generators/existing-foundations';
import { COLLECTION_PREFIX, COLOR_TOKENS_COLLECTION } from '../src/types';
import { SEMANTIC_COLORS } from '../src/tokens/semantic-colors';
import type { ReconciliationContext } from '../src/utils/variables';

function fixture(): ReconciliationContext {
  const name = COLLECTION_PREFIX + COLOR_TOKENS_COLLECTION;
  const variables = new Map(SEMANTIC_COLORS.map((token) => [token.name, {
    id: token.name, name: token.name, variableCollectionId: 'mapped', resolvedType: 'COLOR',
    valuesByMode: { light: { r: 0.2, g: 0.3, b: 0.4 }, dark: { r: 0.7, g: 0.8, b: 0.9 } },
    setValueForMode() { throw new Error('Foundations must not be written'); },
  } as unknown as Variable]));
  return {
    collections: new Map([[name, { id: 'mapped', name, defaultModeId: 'light', modes: [{ name: 'Light', modeId: 'light' }, { name: 'Dark', modeId: 'dark' }] } as VariableCollection]]),
    variables: new Map([[name, variables]]), textStyles: new Map(), effectStyles: new Map(),
  };
}

test('reuse reads current colors without writes and changes revision after manual edits', async () => {
  const context = fixture();
  const before = await readExistingFoundations(context, false);
  assert.deepEqual(before.semantics.lightColors.get('text/primary'), { r: 0.2, g: 0.3, b: 0.4 });
  const variable = [...context.variables.values()][0].get('text/primary')!;
  (variable.valuesByMode as Record<string, VariableValue>).light = { r: 0.1, g: 0.1, b: 0.1 };
  const after = await readExistingFoundations(context, false);
  assert.notEqual(before.revision, after.revision);
  assert.deepEqual(after.semantics.lightColors.get('text/primary'), { r: 0.1, g: 0.1, b: 0.1 });
});

test('reuse reports missing text/effect styles before generating a library', async () => {
  await assert.rejects(readExistingFoundations(fixture(), true), /Missing or incompatible dependencies/);
});

test('missing foundations explain how to create them without technical error wording', async () => {
  const context = fixture();
  context.collections.clear();
  await assert.rejects(readExistingFoundations(context, false), (error: Error) => {
    assert.match(error.message, /couldn’t find Decision Studio’s mapped colors/);
    assert.match(error.message, /Create \/ update foundations from plugin settings/);
    assert.match(error.message, /Nothing in your file was changed/);
    return true;
  });
});

test('reuse rejects circular mappings and missing modes without repair writes', async () => {
  const context = fixture();
  const variable = [...context.variables.values()][0].get('text/primary')!;
  (variable.valuesByMode as Record<string, VariableValue>).light = { type: 'VARIABLE_ALIAS', id: variable.id };
  await assert.rejects(readExistingFoundations(context, false), /Circular color alias/);
  const noDark = fixture();
  [...noDark.collections.values()][0].modes.pop();
  await assert.rejects(readExistingFoundations(noDark, false), /both Light and Dark/);
});

test('older foundations reuse their shared label and expose failing hover contrast without writing', async () => {
  const context = fixture();
  const variables = [...context.variables.values()][0];
  for (const family of ['primary','secondary','tertiary']) {
    for (const state of ['hover','active']) variables.delete('action/' + family + '/on-' + state);
  }
  const { preview } = await readExistingFoundations(context, false);
  const hover = preview.contrast.find(check => check.background === 'action/primary/hover');
  assert.equal(hover?.lightPass, false);
  assert.equal(variables.has('action/primary/on-hover'), false);
});

test('repair fixes four reused action states, preserving fills and the other mode', async t => {
  const context = fixture();
  const vars = [...context.variables.values()][0];
  const black = { r:0, g:0, b:0 };
  const white = { r:1, g:1, b:1 };
  const failing = ['primary/active','secondary/active','tertiary/hover','tertiary/active'];
  for (const [name, v] of vars) {
    if (name.includes('/on-hover') || name.includes('/on-active')) { vars.delete(name); continue; }
    const modes = v.valuesByMode as Record<string, VariableValue>;
    modes.light = modes.dark = name.startsWith('text/') || name.endsWith('/on-primary') ? black : white;
    if (failing.includes(name.slice(7))) modes[name.includes('tertiary') ? 'light' : 'dark'] = { r:0.35,g:0.35,b:0.35 };
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'figma');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'figma', original);
    else Reflect.deleteProperty(globalThis, 'figma');
  });
  let fail = true;
  Object.defineProperty(globalThis,'figma',{ configurable:true,value:{variables:{
    createVariableAlias: (variable:Variable) => ({ type:'VARIABLE_ALIAS', id:variable.id }),
    createVariable: (name:string) => ({
      name, id:name, variableCollectionId:'mapped', resolvedType:'COLOR',
      valuesByMode:{} as Record<string,VariableValue>, remove(){}, setVariableCodeSyntax(){},
      setValueForMode(id:string, value:VariableValue) {
        if (fail && name.includes('secondary')) throw new Error('write failed');
        this.valuesByMode[id] = value;
      }
    })
  }}});
  const before = await readExistingFoundations(context,false);
  const snapshot = JSON.stringify([...vars]);
  const fixes = before.preview.foundationReuse!.labelRepairs!;
  assert.deepEqual(fixes.map(row=>row.mode),['Dark','Dark','Light','Light']);
  assert.ok(fixes.every(row => row.after >= 4.5 && row.create));
  assert.throws(()=>applyLabelRepairs(context,before,'stale'),/file changed/);
  assert.equal(JSON.stringify([...vars]),snapshot);
  assert.throws(()=>applyLabelRepairs(context,before,before.revision),/write failed/);
  assert.equal(JSON.stringify([...vars]),snapshot);
  fail = false;
  assert.equal(applyLabelRepairs(context,before,before.revision),4);
  for (const row of fixes) {
    const values = vars.get(row.name)!.valuesByMode;
    assert.deepEqual(values[row.mode.toLowerCase()],white);
    assert.deepEqual(values[row.mode==='Dark'?'light':'dark'],{type:'VARIABLE_ALIAS',id:row.name.replace(/on-(hover|active)$/,'on-primary')});
  }
  const after = await readExistingFoundations(context,false);
  assert.ok(after.preview.contrast.every(pair=>pair.lightPass && pair.darkPass));
  assert.equal(after.preview.foundationReuse!.labelRepairs!.length,0);
  assert.equal(JSON.stringify([...vars].filter(([name])=>!fixes.some(f=>f.name===name))),snapshot);
});
