import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeVisualStyle, styledGeometry } from '../src/visual-style';
import { bindComponentGeometry } from '../src/generators/geometry';

test('visual styles require Pro and reject unknown options', () => {
  assert.deepEqual(normalizeVisualStyle({ density: 'spacious', corners: 'rounded' }, false), { density: 'comfortable', corners: 'soft' });
  assert.deepEqual(normalizeVisualStyle({ density: 'invalid', corners: 'invalid' }, true), { density: 'comfortable', corners: 'soft' });
  assert.deepEqual(normalizeVisualStyle({ density: 'compact', corners: 'sharp' }, true), { density: 'compact', corners: 'sharp' });
});
test('styles preserve zero spacing and circular radii', () => {
  const style = normalizeVisualStyle({ density: 'compact', corners: 'sharp' }, true);
  assert.equal(styledGeometry(0, 'spacing', style), 0);
  assert.equal(styledGeometry(16, 'spacing', style), 12);
  assert.equal(styledGeometry(8, 'radius', style), 0);
  assert.equal(styledGeometry(9999, 'radius', style), 9999);
});
test('switching styles rebinds managed geometry but preserves custom bindings and fixed heights', () => {
  const frame: any = { type: 'FRAME', layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'FIXED', primaryAxisAlignItems: 'MIN',
    paddingLeft: 12, paddingRight: 8, paddingTop: 8, paddingBottom: 8, itemSpacing: 8,
    height: 40, getPluginData: () => '', boundVariables: { paddingLeft: { id: 'previous-style' }, paddingRight: { id: 'designer' } },
    setBoundVariable(field: string, variable: any) { this.boundVariables[field] = variable; } };
  const styled: any = { id: 'new-style' }, base: any = { id: 'base' };
  bindComponentGeometry(frame, { spacing: new Map([[8, styled]]), radius: new Map(), defaultSpacing: new Map([[8, base]]), originalValues: new Map([['previous-style', 8]]) });
  assert.equal(frame.boundVariables.paddingLeft.id, 'new-style');
  assert.equal(frame.boundVariables.paddingRight.id, 'designer');
  assert.equal(frame.boundVariables.paddingTop.id, 'base');
  assert.equal(frame.height, 40);
});
