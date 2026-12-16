import assert from 'node:assert/strict';
import test from 'node:test';
import { upgradeComponentSlots } from '../src/generators/component-library';

function node(type: string, name: string): any {
  const data = new Map<string,string>();
  const n: any = {type,name,children:[],parent:null,visible:true,componentPropertyDefinitions:{},
    getPluginData:(key:string)=>data.get(key)||'',setPluginData:(key:string,value:string)=>data.set(key,value),
    insertChild(index:number,child:any){if(child.parent)child.parent.children.splice(child.parent.children.indexOf(child),1);this.children.splice(index,0,child);child.parent=this;},
    appendChild(child:any){this.insertChild(this.children.length,child);},
    findAll(predicate:any):any[]{return this.children.flatMap((c:any)=>[...(predicate(c)?[c]:[]),...c.findAll(predicate)]);},
    addComponentProperty(key:string,type:string,value:any,options:any){this.componentPropertyDefinitions[key]={type,defaultValue:value,...options};return key;},
    editComponentProperty(){},
  };
  n.setPluginData('owner','decision-den-component-library');
  return n;
}
test('new slots preserve component regions and custom content on repeated migration', async () => {
  const before = (globalThis as any).figma;
  (globalThis as any).figma={createFrame:()=>node('FRAME','Frame')};
  try {
    for(const family of ['Dialog','Drawer','Bottom Sheet','Popover','Accordion','Empty State']) {
      const page=node('PAGE','Library'),set=node('COMPONENT_SET',family),component=node('COMPONENT','Expanded=True, State=Default');
      page.appendChild(set);set.appendChild(component);
      const host=family==='Popover'?node('FRAME','Popover panel'):component;
      if(host!==component)component.appendChild(host);
      const header=node('FRAME','Header');host.appendChild(header);
      const body=node(family==='Drawer'||family==='Bottom Sheet'?'FRAME':'TEXT',family==='Bottom Sheet'?'Content':'Body');host.appendChild(body);
      const footer=node('FRAME',family==='Dialog'?'Actions':'Footer');host.appendChild(footer);
      const action=node('INSTANCE','Primary action');footer.appendChild(action);
      if(family==='Empty State'){host.appendChild(node('FRAME','Illustration'));host.appendChild(node('INSTANCE','Primary action'));}
      await upgradeComponentSlots(page,true);
      assert.equal(header.parent,host);
      const expected=family==='Empty State'?['Illustration','Actions']:family==='Accordion'?['Content']:['Content','Actions'];
      for(const key of expected)assert.equal(set.componentPropertyDefinitions[key]?.type,'SLOT',family+' '+key);
      if(family==='Dialog'||family==='Drawer'||family==='Bottom Sheet')assert.equal(action.parent.getPluginData('decision-den-slot'),'Actions');
      const slots=component.findAll((n:any)=>Boolean(n.getPluginData('decision-den-slot')));
      const custom=node('TEXT','Custom content');slots[0].appendChild(custom);
      await upgradeComponentSlots(page,true);
      assert.equal(component.findAll((n:any)=>Boolean(n.getPluginData('decision-den-slot'))).length,slots.length);
      assert.equal(custom.parent,slots[0]);
    }
    const page=node('PAGE','Library'),set=node('COMPONENT_SET','Accordion'),component=node('COMPONENT','Expanded=False, State=Default');page.appendChild(set);set.appendChild(component);
    await upgradeComponentSlots(page,true);
    assert.equal(component.children[0].visible,false);
  } finally {(globalThis as any).figma=before;}
});

test('modal slots keep the swap icon outside and place only a generated form input with the body', async () => {
  const previous = (globalThis as any).figma;
  (globalThis as any).figma = {createFrame:()=>node('FRAME','Frame')};
  try {
    const page = node('PAGE','Library'), set = node('COMPONENT_SET','Modal');
    page.appendChild(set);
    for (const type of ['Form','Information','Confirmation','Destructive']) {
      const modal = node('COMPONENT','Type=' + type + ', Size=Medium');
      set.appendChild(modal);
      const icon = node('INSTANCE','Type icon');
      icon.getMainComponentAsync = async () => ({id:'source',key:'key'});
      const title = node('TEXT','Title'), body = node('TEXT','Body');
      const action = node('FRAME','Actions');
      const field = node('INSTANCE','Form control');
      field.setPluginData('decision-den-source-set','Input');
      const custom = node('INSTANCE','Designer widget');
      for (const layer of [icon,title,body,custom,...(type === 'Form' ? [field] : []),action]) modal.appendChild(layer);
      await upgradeComponentSlots(page);
      const content = modal.children.find((child:any)=>child.name==='Content slot');
      assert.equal(icon.parent,modal);
      assert.ok(icon.componentPropertyReferences.mainComponent);
      assert.deepEqual(checkIconControls(modal,set),[]);
      assert.equal(custom.parent,modal);
      assert.equal(content.children[0],body);
      assert.equal(content.children.length,type === 'Form' ? 2 : 1);
      if (type === 'Form') assert.equal(field.parent,content);
      content.type = 'SLOT';
      content.itemSpacing = 27;
      content.appendChild(node('TEXT','User text'));
      await upgradeComponentSlots(page);
      assert.equal(content.itemSpacing,27);
      assert.equal(content.children.at(-1).name,'User text');
    }
  } finally { (globalThis as any).figma = previous; }
});

test('legacy modal migration moves only the default input and leaves edited slot content unchanged', async () => {
  for (const edited of [true,false]) {
    const page = node('PAGE','Library'), set = node('COMPONENT_SET','Modal'), modal = node('COMPONENT','Type=Form, Size=Small');
    page.appendChild(set); set.appendChild(modal);
    const slot = node('SLOT','Content slot'), body = node('TEXT','Body'), input = node('INSTANCE','Form control');
    slot.setPluginData('decision-den-slot','Content');
    input.setPluginData('decision-den-source-set','Input');
    body.characters = edited ? 'My own form' : 'Explain the decision and its consequences clearly.';
    modal.appendChild(slot); slot.appendChild(body); modal.appendChild(input);
    await upgradeComponentSlots(page);
    await upgradeComponentSlots(page);
    assert.equal(input.parent,edited ? modal : slot);
    assert.equal(slot.children.length,edited ? 1 : 2);
    if (!edited) assert.equal(input.layoutSizingHorizontal,'FILL');
  }
});

import { checkIconControls, expectedVariants, inspectVariants, variantKey } from '../src/generators/component-variants';
import { projectComponentFamilies } from '../src/generators/component-library';

test('all active families have unique expected combinations, including focus and mixed variants', () => {
  for (const family of projectComponentFamilies()) {
    const expected = expectedVariants(family);
    assert.ok(expected.length, family);
    assert.equal(new Set(expected.map(variantKey)).size,expected.length,family);
    const set = node('COMPONENT_SET',family);
    for (const name of expected) set.appendChild(node('COMPONENT',name));
    assert.equal(inspectVariants(set).missing.length,0,family);
    assert.equal(inspectVariants(set).malformed.length,0,family);
  }
  assert.equal(expectedVariants('Button').length,75);
  assert.equal(expectedVariants('Checkbox').length,12);
  assert.equal(expectedVariants('Input').length,15);
  assert.equal(expectedVariants('Tag').length,72);
});

test('variant audit catches omitted dimensions, reordered duplicates, spelling and non-default starting state', () => {
  const set = node('COMPONENT_SET','Input');
  for (const name of expectedVariants('Input').filter(name=>!name.includes('Size=Large'))) set.appendChild(node('COMPONENT',name));
  set.appendChild(node('COMPONENT','Size = Medium,State=Hover'));
  set.appendChild(node('COMPONENT','Size=Large, Stte=Hover'));
  set.defaultVariant = set.children[3];
  const report = inspectVariants(set);
  assert.equal(report.duplicate.length,1);
  assert.equal(report.missing.length,5);
  assert.equal(report.malformed.length,1);
  assert.equal(report.wrongDefault,true);
});

test('focus button migration wires wrapped icons once without discarding a previous swap', async () => {
  const page = node('PAGE','Library'), set = node('COMPONENT_SET','Button'), button = node('COMPONENT','Type=Primary, State=Focus, Size=Medium');
  page.appendChild(set); set.appendChild(button);
  for (const label of ['Leading icon','Trailing icon']) {
    const wrapper = node('FRAME',label), icon = node('INSTANCE',label);
    wrapper.setPluginData('aligned-icon-slot','1');
    button.appendChild(wrapper); wrapper.appendChild(icon);
    icon.getMainComponentAsync = async () => ({id:'source',key:'key'});
  }
  const key = 'Leading icon swap#12:34';
  set.componentPropertyDefinitions[key] = {type:'INSTANCE_SWAP',defaultValue:'custom'};
  button.children[0].children[0].componentPropertyReferences = {mainComponent:key};
  await upgradeComponentSlots(page);
  await upgradeComponentSlots(page);
  assert.equal(Object.keys(set.componentPropertyDefinitions).length,4);
  assert.equal(button.children[0].children[0].componentPropertyReferences.mainComponent,key);
  assert.equal(set.componentPropertyDefinitions['Leading icon'].defaultValue,false);
  assert.deepEqual(checkIconControls(button,set),[]);
  button.children[1].componentPropertyReferences = {};
  assert.match(checkIconControls(button,set)[0].message,/visibility toggle/);
});

test('Select error icon remains visible without a trailing accessory toggle', () => {
  const set = node('COMPONENT_SET','Select'), input = node('COMPONENT','State=Error, Size=Small'), field = node('FRAME','Field');
  set.appendChild(input); input.appendChild(field);
  const leading = node('INSTANCE','Leading accessory'), trailing = node('INSTANCE','Trailing accessory');
  field.appendChild(leading); field.appendChild(trailing);
  set.componentPropertyDefinitions = {
    'Leading accessory#1':{type:'BOOLEAN',defaultValue:false},
    'Leading accessory swap#2':{type:'INSTANCE_SWAP'},
    'Trailing accessory / Error#3':{type:'INSTANCE_SWAP'},
  };
  leading.componentPropertyReferences = {visible:'Leading accessory#1',mainComponent:'Leading accessory swap#2'};
  trailing.componentPropertyReferences = {mainComponent:'Trailing accessory / Error#3'};
  assert.deepEqual(checkIconControls(input,set),[]);
  input.name = 'State=Default, Size=Small';
  assert.equal(checkIconControls(input,set).length,2);
});
