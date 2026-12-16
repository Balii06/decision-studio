import assert from 'node:assert/strict';
import test from 'node:test';
import { applyResponsiveComponentLayout, fitActionLabel } from '../src/generators/responsive-layout';
import { applyMobileComponentLayout, applyWebsiteComponentLayout, mobileTouchTargets } from '../src/generators/mobile-layout';

function node(type: string, name: string, children: any[] = [], layoutMode = 'VERTICAL'): any {
  const data = new Map<string, string>();
  const result = { type, name, children, layoutMode, width: 320, height: 48,
    getPluginData: (key: string) => data.get(key) || '',
    setPluginData: (key: string, value: string) => data.set(key, value) };
  for (const field of ['minWidth', 'minHeight']) {
    let current: number | null = null;
    Object.defineProperty(result, field, {
      get: () => current,
      set: (value: number | null) => {
        if (value !== null && (!Number.isFinite(value) || value <= 0)) throw new Error(field + ' must be positive or null');
        current = value;
      },
    });
  }
  return result;
}

test('form field fills available width, wraps text, and keeps accessories fixed', () => {
  const text = node('TEXT', 'Value');
  const icon = node('FRAME', 'Trailing accessory', [], 'NONE');
  const field = node('FRAME', 'Field', [text, icon], 'HORIZONTAL');
  const label = node('TEXT', 'Label');
  const component = node('COMPONENT', 'State=Error', [label, field]);
  applyResponsiveComponentLayout(component, 'Input');
  assert.equal(component.layoutSizingHorizontal, 'FIXED');
  assert.equal(field.layoutSizingHorizontal, 'FILL');
  assert.equal(text.layoutSizingHorizontal, 'FILL');
  assert.equal(text.textAutoResize, 'HEIGHT');
  assert.equal(text.minWidth, null);
  assert.equal(field.minWidth, null);
  assert.equal(label.textAutoResize, 'HEIGHT');
  assert.equal(icon.layoutSizingHorizontal, undefined);
  assert.equal(component.getPluginData('responsive-layout-version'), '4');
});

test('horizontal forms wrap their control region instead of requiring 520px', () => {
  const label = node('TEXT', 'Label');
  const region = node('FRAME', 'Control and helper');
  const component = node('COMPONENT', 'Layout=Horizontal', [label, region], 'HORIZONTAL');
  applyResponsiveComponentLayout(component, 'Form Field');
  assert.equal(component.layoutWrap, 'WRAP');
  assert.equal(region.layoutSizingHorizontal, 'FILL');
  assert.equal(region.minWidth, 160);
  assert.equal(label.layoutSizingHorizontal, undefined);
});

test('mobile list items fit a 320px phone with gutters and wrap the text region', () => {
  const title = node('TEXT', 'Title');
  const trailing = node('INSTANCE', 'Trailing icon', []);
  const content = node('FRAME', '', [title]);
  const list = Object.assign(node('COMPONENT', 'Lines=Two', [content, trailing], 'HORIZONTAL'), {
    width: 440,
    resize(width: number) { this.width = width; },
  });
  applyMobileComponentLayout(list, 'List Item');
  assert.equal(list.width, 288);
  assert.equal(list.minHeight, 44);
  assert.equal(content.layoutSizingHorizontal, 'FILL');
  assert.equal(title.textAutoResize, 'HEIGHT');
  assert.equal(trailing.layoutSizingHorizontal, undefined);
  assert.deepEqual(mobileTouchTargets(list, 'List Item'), [list]);
});

test('mobile navigation measures the tab instances instead of the whole bar', () => {
  const tab = node('INSTANCE', 'Home');
  tab.setPluginData('decision-den-source-set', 'Tab Item');
  const caption = node('TEXT', 'Caption');
  const bar = Object.assign(node('COMPONENT', 'Selected=Home'), {
    findAll(match: (child: any) => boolean) { return [tab, caption].filter(match); },
  });
  assert.deepEqual(mobileTouchTargets(bar, 'Bottom Navigation'), [tab]);
});

test('website header preserves desktop width and wraps the brand on compact variants', () => {
  const brand = node('TEXT', 'Brand');
  const menu = node('INSTANCE', 'Menu');
  menu.setPluginData('decision-den-source-set', 'Button');
  const header = Object.assign(node('COMPONENT', 'Layout=Desktop', [brand, menu], 'HORIZONTAL'), {
    width: 960,
    resize(width: number) { this.width = width; },
  });
  applyWebsiteComponentLayout(header, 'Site Header');
  assert.equal(header.width, 960);
  header.name = 'Layout=Mobile';
  header.width = 390;
  applyWebsiteComponentLayout(header, 'Site Header');
  assert.equal(header.width, 320);
  assert.equal(brand.textAutoResize, 'HEIGHT');
  assert.equal(menu.minHeight, 44);
});

test('embedded controls clear minimum width without zero and retain their instance', () => {
  const control = node('INSTANCE', 'Form control');
  control.minWidth = 240;
  const region = node('FRAME', 'Control and helper', [control]);
  const component = node('COMPONENT', 'Layout=Vertical', [region]);
  applyResponsiveComponentLayout(component, 'Form Field');
  assert.equal(control.minWidth, null);
  assert.equal(control.layoutSizingHorizontal, 'FILL');
  assert.equal(region.children[0], control);
});

test('overlay content scrolls within fixed-height panel while headers hug text', () => {
  const body = node('TEXT', 'Body');
  const content = node('FRAME', 'Content', [body]);
  const header = node('FRAME', 'Header', [node('TEXT', 'Title')], 'HORIZONTAL');
  const component = node('COMPONENT', 'Height=Full', [header, content]);
  component.layoutSizingVertical = 'FIXED';
  applyResponsiveComponentLayout(component, 'Bottom Sheet');
  assert.equal(component.layoutSizingVertical, 'FIXED');
  assert.equal(header.layoutSizingVertical, 'HUG');
  assert.equal(content.layoutSizingVertical, 'FILL');
  assert.equal(content.minHeight, null);
  assert.equal(content.overflowDirection, 'VERTICAL');
  assert.equal(body.textAutoResize, 'HEIGHT');
});

test('tables share row width and retain density; action labels wrap without resizing icons', () => {
  const cells = [node('INSTANCE', 'Cell'), node('INSTANCE', 'Cell')];
  cells.forEach((cell) => cell.setPluginData('decision-den-source-set', 'Table Cell'));
  const row = node('FRAME', 'Body row 1', cells, 'HORIZONTAL');
  applyResponsiveComponentLayout(node('COMPONENT', 'Density=Comfortable', [row]), 'Data Table');
  assert.equal(row.layoutSizingHorizontal, 'FILL');
  cells.forEach((cell) => {
    assert.equal(cell.layoutSizingHorizontal, 'FILL');
    assert.equal(cell.minHeight, 48);
  });
  const label = node('TEXT', 'Label');
  const icon = node('INSTANCE', 'Leading icon');
  const action = node('INSTANCE', 'Confirm action', [label, icon]);
  action.setPluginData('decision-den-source-set', 'Button');
  const actions = node('FRAME', 'Actions slot', [action], 'HORIZONTAL');
  const modal = node('COMPONENT', 'Type=Confirmation', [actions]);
  applyResponsiveComponentLayout(modal, 'Modal');
  assert.equal(actions.layoutWrap, 'WRAP');
  assert.equal(action.layoutSizingHorizontal, 'HUG');
  assert.equal(label.textAutoResize, 'WIDTH_AND_HEIGHT');
  assert.equal(label.layoutSizingHorizontal, 'HUG');
  assert.equal(label.textAlignHorizontal, 'CENTER');
  assert.equal(actions.primaryAxisAlignItems, 'MAX');
  assert.equal(icon.layoutSizingHorizontal, undefined);
  applyResponsiveComponentLayout(modal, 'Modal');
  assert.equal(actions.children[0], action);
});

test('organism actions preserve natural button sizing, centered labels and decorative icons', () => {
  for (const family of ['Dialog', 'Drawer', 'Modal', 'Bottom Sheet', 'Empty State']) {
    const label = node('TEXT', 'Label');
    const icon = node('INSTANCE', 'Leading icon'); icon.visible = true; icon.width = 16;
    const button = node('INSTANCE', 'Primary action', [icon, label], 'HORIZONTAL');
    button.paddingLeft = 16; button.paddingRight = 16; button.itemSpacing = 8;
    button.minWidth = 96;
    button.setPluginData('decision-den-source-set', 'Button');
    const slot = node('SLOT', 'Actions slot', [button], 'HORIZONTAL'); slot.width = 240;
    const footer = node('FRAME', 'Footer', [slot], 'HORIZONTAL');
    const illustration = node('SLOT', 'Illustration slot', [node('FRAME', 'Artwork')]);
    const component = node('COMPONENT', 'Default', [illustration, footer]);
    applyResponsiveComponentLayout(component, family);
    assert.equal(button.layoutSizingHorizontal, family === 'Bottom Sheet' ? 'FILL' : 'HUG');
    assert.equal(button.minWidth, null);
    assert.equal(button.maxWidth, 240);
    assert.equal(label.maxWidth, 184);
    assert.equal(label.textAlignHorizontal, 'CENTER');
    assert.equal(slot.primaryAxisAlignItems, family === 'Empty State' ? 'CENTER' : 'MAX');
    assert.equal(icon.width, 16);
    assert.equal(illustration.layoutSizingHorizontal, undefined);
    applyResponsiveComponentLayout(component, family);
    assert.equal(slot.children[0], button);
  }
});

test('popover content slots wrap styled body text without resizing the arrow or panel width', () => {
  for (const placement of ['Top','Right','Bottom','Left']) {
    const body = node('TEXT','Body');body.width=360;
    const slot = node('SLOT','Content slot',[body]);
    const panel = node('FRAME','Popover panel',[slot]);panel.width=240;
    const arrow = node('POLYGON','Directional arrow');arrow.width=12;
    const component = node('COMPONENT',`Placement=${placement}, Size=Small`,[panel,arrow],placement==='Left'||placement==='Right'?'HORIZONTAL':'VERTICAL');
    applyResponsiveComponentLayout(component,'Popover');
    assert.equal(panel.width,240);
    assert.equal(panel.layoutSizingHorizontal,'FIXED');
    assert.equal(slot.layoutSizingHorizontal,'FILL');
    assert.equal(slot.layoutSizingVertical,'HUG');
    assert.equal(body.layoutSizingHorizontal,'FILL');
    assert.equal(body.textAutoResize,'HEIGHT');
    assert.equal(arrow.width,12);
    assert.equal(arrow.layoutSizingHorizontal,undefined);
  }
});

test('circular progress recenters final styled label and preserves ring clearance', () => {
  const label=node('TEXT','Value label');label.width=38;label.height=28;
  const track=node('ELLIPSE','Track');track.strokeWeight=3;
  const value=node('ELLIPSE','Value');value.strokeWeight=3;
  for(const ring of [track,value])ring.resize=(width:number,height:number)=>{ring.width=width;ring.height=height;};
  const component=node('COMPONENT','Type=Circular, State=Determinate, Size=Small',[track,value,label],'NONE');
  component.width=32;component.height=32;
  component.resize=(width:number,height:number)=>{component.width=width;component.height=height;};
  applyResponsiveComponentLayout(component,'Progress');
  assert.equal(component.width,52);assert.equal(track.width,52);assert.equal(value.width,52);
  assert.equal(label.x,7);assert.equal(label.y,12);
  assert.ok(label.x+label.width<component.width);
  applyResponsiveComponentLayout(component,'Progress');assert.equal(component.width,52);
});

test('message content fills remaining width and hugs wrapped text after slot conversion', () => {
  for (const family of ['Alert', 'Toast', 'Notification Item']) {
    for (const type of ['FRAME','SLOT']) {
      const body = node('TEXT','Body');
      const content = node(type,type === 'SLOT' ? 'Content slot' : 'Content',[body]);
      const action = node('SLOT','Action slot',[node('TEXT','Action')],'HORIZONTAL');
      const icon = node('FRAME','Status icon');
      icon.layoutSizingVertical = 'FIXED';
      const component = node('COMPONENT','Tone=Info',[icon,content,action],'HORIZONTAL');
      applyResponsiveComponentLayout(component,family);
      assert.equal(component.layoutSizingHorizontal,'FIXED');
      assert.equal(component.layoutSizingVertical,'HUG');
      assert.equal(content.layoutSizingHorizontal,'FILL');
      assert.equal(content.layoutSizingVertical,'HUG');
      assert.equal(body.textAutoResize,'HEIGHT');
      assert.equal(body.layoutSizingHorizontal,'FILL');
      assert.equal(action.layoutSizingHorizontal,'HUG');
      assert.equal(action.layoutSizingVertical,'HUG');
      assert.equal(icon.layoutSizingVertical,'FIXED');
    }
  }
});

test('textarea grows from the variant minimum and migrates existing manual fields once', () => {
  for (const [size, base] of [['Small',88],['Medium',112],['Large',136]] as const) {
    const value = node('TEXT','Value');
    const field = node('FRAME','Field',[value],'NONE');
    field.height = base;
    const component = node('COMPONENT','State=Error, Size=' + size,[field]);
    applyResponsiveComponentLayout(component,'Textarea');
    assert.equal(field.layoutMode,'VERTICAL');
    assert.equal(field.minHeight,base);
    assert.equal(field.layoutSizingVertical,'HUG');
    assert.equal(field.layoutSizingHorizontal,'FILL');
    assert.equal(value.textAutoResize,'HEIGHT');
    assert.equal(value.layoutSizingHorizontal,'FILL');
    field.height = 240;
    field.paddingLeft = 18;
    applyResponsiveComponentLayout(component,'Textarea');
    assert.equal(field.paddingLeft,18);
    assert.equal(field.minHeight,base);
  }
});

test('mobile notifications preserve native slots, constrain long actions and leave empty actions alone', () => {
  const body = node('TEXT','Body');
  const label = node('TEXT','Action');
  label.visible = true;
  const action = node('SLOT','Action slot',[label],'HORIZONTAL');
  const empty = node('SLOT','Action slot',[],'HORIZONTAL');
  const content = node('SLOT','Content slot',[body]);
  const row = node('COMPONENT','Tone=Info',[content,action,empty],'HORIZONTAL');
  row.width = 288;
  row.paddingLeft = row.paddingRight = 16;
  row.findAll = (match: (candidate: any) => boolean) => row.children.filter(match);
  for (let i = 0; i < 2; i++) {
    applyResponsiveComponentLayout(row,'Notification Item');
    applyMobileComponentLayout(row,'Notification Item');
    assert.equal(action.minHeight,44);
    assert.equal(action.minWidth,44);
    assert.equal(label.maxWidth,128);
    assert.equal(empty.minHeight,null);
    assert.equal(content.layoutSizingHorizontal,'FILL');
    assert.equal(body.textAutoResize,'HEIGHT');
    assert.deepEqual(mobileTouchTargets(row,'Notification Item'),[action]);
  }
});

test('overlays preserve header targets and scroll only their content slot', () => {
  for (const family of ['Drawer','Bottom Sheet']) {
    const close = node('FRAME','Close action',[],'HORIZONTAL');
    const header = node('FRAME','Header',[close],'HORIZONTAL');
    const content = node('SLOT','Content slot',[node('TEXT','Body')]);
    const overlay = node('COMPONENT','Size=Small',[header,content]);
    applyResponsiveComponentLayout(overlay,family);
    assert.equal(overlay.layoutSizingVertical,'FIXED');
    assert.equal(close.minWidth,44);
    assert.equal(close.minHeight,44);
    assert.equal(header.layoutSizingVertical,'HUG');
    assert.equal(content.layoutSizingVertical,'FILL');
    assert.equal(content.overflowDirection,'VERTICAL');
    assert.equal(content.clipsContent,true);
  }
});

test('dropdown entries and divider fill the panel while shortcut keeps its natural width', () => {
  const label = node('TEXT','Label'), shortcut = node('TEXT','Shortcut');
  const content = node('FRAME','Content',[node('INSTANCE','Icon'),label],'HORIZONTAL');
  const item = node('COMPONENT','State=Default, Size=Small',[content,shortcut],'HORIZONTAL');
  applyResponsiveComponentLayout(item,'Menu Item');
  assert.equal(content.layoutSizingHorizontal,'FILL');
  assert.equal(label.layoutSizingHorizontal,'FILL');
  assert.equal(label.textAutoResize,'HEIGHT');
  assert.equal(shortcut.layoutSizingHorizontal,'HUG');
  const entry = node('INSTANCE','Edit'), divider = node('RECTANGLE','Separator');
  entry.setPluginData('decision-den-source-set','Menu Item');
  const menu = node('COMPONENT','Size=Small',[entry,divider]);
  applyResponsiveComponentLayout(menu,'Dropdown Menu');
  assert.equal(entry.layoutSizingHorizontal,'FILL');
  assert.equal(entry.layoutSizingVertical,'HUG');
  assert.equal(divider.layoutSizingHorizontal,'FILL');
});

test('table loading placeholders shrink with the content region and cells recover after wrapping', () => {
  const bars = [1,2,3,4].map(index => node('RECTANGLE','Cell '+index));
  const skeleton = node('COMPONENT','Type=Table-row, Size=Medium',bars,'HORIZONTAL');
  applyResponsiveComponentLayout(skeleton,'Skeleton');
  assert.ok(bars.every(bar=>bar.layoutSizingHorizontal === 'FILL'));
  const loading = node('INSTANCE','Placeholder');
  loading.setPluginData('decision-den-source-set','Skeleton');
  const table = node('COMPONENT','Density=Compact, State=Loading',[loading]);
  applyResponsiveComponentLayout(table,'Data Table');
  assert.equal(loading.layoutSizingHorizontal,'FILL');
  const cell = node('INSTANCE','Cell');
  cell.setPluginData('decision-den-source-set','Table Cell');
  cell.height = 135;
  const row = node('FRAME','Body row 1',[cell],'HORIZONTAL');
  const filled = node('COMPONENT','Density=Compact, State=Default',[row]);
  applyResponsiveComponentLayout(filled,'Data Table');
  assert.equal(cell.minHeight,40);
  assert.equal(cell.layoutSizingVertical,'HUG');
});

test('final width accounts for updated density, hidden and absolute icons', () => {
  const label = node('TEXT','Label');
  const visible = Object.assign(node('FRAME','Icon'),{visible:true,width:16});
  const overlay = Object.assign(node('FRAME','Overlay'),{visible:true,layoutPositioning:'ABSOLUTE'});
  const button = node('INSTANCE','Confirm',[label,visible,overlay,node('FRAME','Hidden')],'HORIZONTAL');
  button.paddingLeft = button.paddingRight = 16;
  button.itemSpacing = 8;
  const slot = node('SLOT','Actions slot',[button],'HORIZONTAL');
  slot.paddingLeft = slot.paddingRight = 12;
  for (const width of [480,288,160,360]) {
    slot.width = width;
    fitActionLabel(slot,button);
    assert.equal(button.maxWidth,width-24);
    assert.equal(label.maxWidth,width-80);
  }
});
