import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectComponentDetails } from '../src/generators/component-qa';

function node(type: string, name: string, children: any[] = []): any {
  const data = new Map<string, string>();
  const result: any = { id: name, type, name, children, visible: true, opacity: 1, fills: [],
    getPluginData: (key: string) => data.get(key) || '',
    setPluginData: (key: string, value: string) => data.set(key, value) };
  children.forEach((child) => { child.parent = result; });
  return result;
}
function component(family: string, children: any[], name = 'State=Default'): any {
  const result = node('COMPONENT', name, children);
  result.parent = { name: family };
  return result;
}

test('nested instance text and fills are audited with selectable layer IDs', () => {
  const text = node('TEXT', 'Nested label');
  text.characters = 'Content'; text.textAutoResize = 'HEIGHT'; text.textStyleId = '';
  text.fills = [{ type: 'SOLID' }];
  const instance = node('INSTANCE', 'Nested control', [text]);
  const report = inspectComponentDetails([component('Example', [instance])]);
  assert.equal(report.errors, 2);
  assert.ok(report.findings.every((finding) => finding.nodeId === text.id));
});

test('hidden ancestors and external icon internals do not create binding noise', () => {
  const text = node('TEXT', 'Hidden label');
  const hidden = node('INSTANCE', 'Hidden content', [text]); hidden.visible = false;
  const icon = node('INSTANCE', 'Icon', [node('TEXT', 'Icon glyph')]);
  icon.setPluginData('icon-request', 'search');
  assert.equal(inspectComponentDetails([component('Example', [hidden, icon])]).findings.length, 0);
});

test('alignment QA checks icon placement without inspecting imported vectors', () => {
  const icon = node('INSTANCE', 'Icon', [node('TEXT', 'External artwork')]);
  icon.setPluginData('icon-request', 'search');
  icon.absoluteBoundingBox = { x: 0, y: 2, width: 10, height: 12 };
  const slot = node('FRAME', 'Icon slot', [icon]);
  slot.setPluginData('aligned-icon-slot', '1');
  slot.absoluteBoundingBox = { x: 0, y: 0, width: 16, height: 16 };
  const button = component('Button', [slot]);
  const offCenter = inspectComponentDetails([button]);
  assert.equal(offCenter.errors, 0);
  assert.equal(offCenter.warnings, 1);
  assert.match(offCenter.findings[0].message, /off-center/);
  icon.absoluteBoundingBox.x = 3;
  assert.equal(inspectComponentDetails([button]).warnings, 0);
});

test('vertical scrolling allows vertical overflow but still reports horizontal overflow', () => {
  const child = node('FRAME', 'Long content');
  child.absoluteBoundingBox = { x: 0, y: 0, width: 100, height: 300 };
  const viewport = node('FRAME', 'Viewport', [child]);
  viewport.absoluteBoundingBox = { x: 0, y: 0, width: 100, height: 100 };
  viewport.overflowDirection = 'VERTICAL';
  const root = component('Example', [viewport]);
  assert.equal(inspectComponentDetails([root]).warnings, 0);
  child.absoluteBoundingBox.width = 130;
  const result = inspectComponentDetails([root]);
  assert.equal(result.warnings, 1);
  assert.equal(result.findings[0].nodeId, child.id);
});

test('composite dependency checks identify missing controls and recognize nested ones', () => {
  const input = node('INSTANCE', 'Input control');
  input.setPluginData('decision-den-source-set', 'Input');
  const form = component('Form Field', [node('FRAME', 'Content', [input])], 'Type=Input, State=Default');
  assert.equal(inspectComponentDetails([form]).warnings, 0);
  form.children = [];
  const result = inspectComponentDetails([form]);
  assert.equal(result.warnings, 1);
  assert.equal(result.findings[0].category, 'composition');
});

test('preset composition checks catch missing table controls, mobile tabs and lead confirmation', () => {
  const results = inspectComponentDetails([
    component('Table Toolbar', [], 'Layout=Default'),
    component('Bottom Navigation', [], 'Selected=Home'),
    component('Lead Form', [], 'State=Success'),
  ]);
  assert.equal(results.warnings, 5);
  for (const name of ['Input', 'Select', 'Button', 'Tab Item', 'Alert']) {
    assert.ok(results.findings.some(finding => finding.message.includes(`connected ${name} instance`)), name);
  }
});

test('findings are bounded while full counts remain available', () => {
  const children = Array.from({ length: 205 }, (_, index) => {
    const text = node('TEXT', `Text ${index}`);
    text.characters = 'Example'; text.textAutoResize = 'HEIGHT';
    return text;
  });
  const report = inspectComponentDetails([component('Example', children)]);
  assert.equal(report.errors, 205);
  assert.equal(report.findings.length, 200);
  assert.equal(report.truncated, true);
});

import { inspectStyleVariables, inspectCorners, inspectSpacing, type BindingCoverage } from '../src/generators/binding-coverage';
test('spacing counts positive manual gaps and padding while ignoring automatic spacing', () => {
  const coverage: BindingCoverage = {spacing:0,spacingBound:0,paints:0,examples:[]};
  const frame = node('FRAME','Row');
  Object.assign(frame,{layoutMode:'HORIZONTAL',paddingLeft:8,paddingRight:0,itemSpacing:10,counterAxisSpacing:18,
    primaryAxisAlignItems:'SPACE_BETWEEN',boundVariables:{paddingLeft:{type:'VARIABLE_ALIAS',id:'space'}}});
  inspectSpacing(frame,'Button',coverage);
  assert.equal(coverage.spacing,1);
  assert.equal(coverage.spacingBound,1);
  frame.primaryAxisAlignItems = 'MIN';
  frame.layoutWrap = 'WRAP';
  inspectSpacing(frame,'Button',coverage);
  assert.equal(coverage.spacing,4);
  assert.equal(coverage.examples.length,2);
});

test('variable coverage distinguishes shared, mixed and absent corner bindings', () => {
  const coverage: BindingCoverage = {spacing:0,spacingBound:0,paints:0,examples:[]};
  const box = Object.assign(node('RECTANGLE','Bar'),{topLeftRadius:4.5,topRightRadius:0,bottomLeftRadius:6,bottomRightRadius:0,
    boundVariables:{topLeftRadius:{id:'radius'}}});
  inspectCorners(box,'Skeleton',coverage);
  assert.equal(coverage.radii,2);
  assert.equal(coverage.radiiBound,1);
  assert.match(coverage.radiusIssues![0].label,/bottomLeft 6/);
  box.boundVariables = {cornerRadius:{id:'all'}};
  inspectCorners(box,'Skeleton',coverage);
  assert.equal(coverage.radiiBound,3);
});

test('a connected text style can still have a detached typography variable', () => {
  const coverage: BindingCoverage = {spacing:0,spacingBound:0,paints:0,examples:[]};
  const style = {name:'Body',boundVariables:{fontFamily:{},fontSize:{},fontWeight:{},lineHeight:{}}} as unknown as TextStyle;
  inspectStyleVariables(style,node('TEXT','Copy'),coverage);
  assert.equal(coverage.typography,5);
  assert.equal(coverage.typographyBound,4);
  assert.match(coverage.typographyIssues![0].label,/letterSpacing/);
});

test('nested visible solid strokes need bindings and hidden strokes are ignored', () => {
  const box = node('FRAME','Outline');
  box.strokes = [{type:'SOLID'}, {type:'SOLID',visible:false}, {type:'SOLID',boundVariables:{color:{id:'ok'}}}];
  const qa = inspectComponentDetails([node('COMPONENT','Card',[node('INSTANCE','Badge',[box])])]);
  assert.equal(qa.errors,1);
  assert.match(qa.findings[0].message,/solid stroke/);
  assert.equal(qa.findings[0].nodeId,'Outline');
});

test('QA checks each owned slot once, reports limits and excludes nested definitions', () => {
  const region = (name:string) => {
    const slot = node('SLOT',name + ' slot');
    slot.setPluginData('decision-den-slot',name);
    return slot;
  };
  const content = region('Content');
  content.limitViolations = ['ABOVE_MAX','HAS_NON_PREFERRED'];
  const nested = node('INSTANCE','Child',[region('Content')]);
  const accordion = component('Accordion',[content,nested]);
  const report = inspectComponentDetails([accordion]);
  assert.equal(report.warnings,2);
  assert.ok(report.findings.every(f => f.nodeId === content.id));
  content.limitViolations = [];
  accordion.children = [nested];
  assert.match(inspectComponentDetails([accordion]).findings[0].message,/Missing Content/);
  content.type = 'FRAME';
  accordion.children = [content];
  assert.match(inspectComponentDetails([accordion]).findings[0].message,/without a slot property/);
  content.componentPropertyReferences = {slotContentId:'Content#1'};
  assert.equal(inspectComponentDetails([accordion]).warnings,0);
  accordion.children = [content,region('Content')];
  assert.match(inspectComponentDetails([accordion]).findings[0].message,/Duplicate Content/);
});

test('an input inside an unrelated nested instance cannot replace a form control', () => {
  const input = node('INSTANCE','Input control');
  input.setPluginData('decision-den-source-set','Input');
  const form = component('Form Field',[node('INSTANCE','Another component',[input])],'Type=Input');
  assert.equal(inspectComponentDetails([form]).warnings,1);
  form.children = [node('SLOT','Control',[input])];
  assert.equal(inspectComponentDetails([form]).warnings,0);
});

test('overlap checks distinguish collisions from wrapping, rounding, hidden and absolute layers', () => {
  const first = node('FRAME','Label'), second = node('FRAME','Shortcut');
  first.absoluteBoundingBox = {x:0,y:0,width:110,height:24};
  second.absoluteBoundingBox = {x:100,y:0,width:24,height:24};
  const row = Object.assign(node('FRAME','Menu row',[first,second]),{layoutMode:'HORIZONTAL',itemSpacing:8});
  const root = component('Example',[row]);
  const check = () => inspectComponentDetails([root]);
  assert.match(check().findings[0].message,/Overlaps Label/);
  second.absoluteBoundingBox.y = 24;
  assert.equal(check().warnings,0);
  second.absoluteBoundingBox.y = 0;
  second.absoluteBoundingBox.x = 109.5;
  assert.equal(check().warnings,0);
  second.absoluteBoundingBox.x = 100;
  second.visible = false;
  assert.equal(check().warnings,0);
  second.visible = true;
  second.layoutPositioning = 'ABSOLUTE';
  assert.equal(check().warnings,0);
  second.layoutPositioning = 'AUTO';
  row.itemSpacing = -10;
  assert.equal(check().warnings,0);
});

test('clipping warnings identify the axis outside the scroll direction', () => {
  const content = node('FRAME','Body');
  content.absoluteBoundingBox = {x:0,y:0,width:240,height:310};
  const panel = Object.assign(node('FRAME','Panel',[content]),{clipsContent:true,overflowDirection:'VERTICAL',
    absoluteBoundingBox:{x:0,y:0,width:200,height:240}});
  const root = component('Example',[panel]);
  assert.match(inspectComponentDetails([root]).findings[0].message,/clipped by Panel.*width/);
  panel.overflowDirection = 'HORIZONTAL';
  assert.match(inspectComponentDetails([root]).findings[0].message,/clipped by Panel.*height/);
  panel.overflowDirection = 'BOTH';
  assert.equal(inspectComponentDetails([root]).warnings,0);
});
