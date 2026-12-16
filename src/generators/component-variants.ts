const sizes = 'Small|Medium|Large';
const small = 'Small|Medium';
const tones = 'Neutral|Primary|Success|Warning|Error|Info';
const states = 'Default|Hover|Focus|Disabled';
const selected = 'Default|Hover|Selected|Disabled|Focus';
const inputs = { State:'Default|Hover|Focus|Error|Disabled', Size:sizes };
const placements = 'Top|Right|Bottom|Left';
const direction = 'Horizontal|Vertical';
const bool = 'False|True';
const status = 'Neutral|Success|Warning|Error|Info';
const extended = 'XS|Small|Medium|Large|XL';

// Independent of the creation loops so an omitted value or a missing axis
// remains detectable even if every variant of that value disappears.
const families: Record<string, Record<string,string>> = {
  Button:{Type:'Primary|Secondary|Outline|Tertiary|Destructive', State:'Default|Hover|Pressed|Disabled|Focus', Size:sizes},
  Input:inputs, Select:inputs, Textarea:inputs,
  Card:{Elevation:'Default|Raised'}, Dialog:{Size:sizes},
  Checkbox:{Selected:'False|True|Mixed',State:states}, Radio:{Selected:bool,State:states}, Switch:{Selected:bool,State:states},
  Alert:{Status:'Success|Warning|Error|Info'}, Badge:{Tone:tones,Size:small}, Tooltip:{Placement:placements},
  'Tab Item':{Orientation:direction,State:selected,Size:small},
  Tabs:{Orientation:direction,Size:small,Selected:'1|2|3'},
  'Menu Item':{State:selected+'|Destructive',Size:small}, 'Dropdown Menu':{Size:small},
  Breadcrumb:{State:'Default|Hover|Current|Collapsed'},
  Pagination:{Type:'Previous|Next|Page|Ellipsis',State:selected},
  'Sidebar Item':{Layout:'Expanded|Collapsed',State:'Default|Hover|Active|Disabled|Focus'},
  Avatar:{Type:'Initials|Icon|Fallback',Size:extended,Status:'None|Online|Busy|Away'},
  Tag:{Tone:tones,State:'Default|Selected|Disabled',Removable:bool,Size:small},
  Accordion:{Expanded:bool,State:states}, 'List Item':{Lines:'One|Two|Three',State:selected},
  'Stat Card':{Tone:'Neutral|Positive|Negative|Info',Elevation:'Default|Raised',Size:'Compact|Standard'},
  'Table Cell':{Type:'Header|Text|Numeric|Badge|Action',State:'Default|Hover|Selected|Error'},
  Toast:{Tone:status,Layout:'Compact|Standard',Action:bool},
  Popover:{Placement:placements,Size:sizes}, Drawer:{Placement:placements,Size:sizes},
  'Bottom Sheet':{Height:'Compact|Standard|Full'}, 'Empty State':{Tone:'Neutral|Search|Error|First-use',Layout:'Compact|Full-page'},
  Combobox:{State:'Default|Hover|Focus|Open|Error|Disabled',Content:'Empty|Populated|Loading|No-results'},
  'Multi-select':{State:'Default|Focus|Open|Error|Disabled',Content:'Empty|Selected|Loading'},
  'File Upload':{State:'Default|Hover|Dragging|Uploading|Success|Error|Disabled',Layout:'Compact|Drop-zone'},
  Skeleton:{Type:'Text|Avatar|Card|Table-row|Block',Size:sizes},
  Progress:{Type:'Linear|Circular',State:'Determinate|Indeterminate|Success|Error',Size:sizes},
  Spinner:{Tone:'Neutral|Primary|Inverse',Size:extended},
  'Date Picker Day':{State:'Default|Hover|Today|Selected|Disabled|Unavailable|Range-start|Range-middle|Range-end|Focus'},
  'Form Field':{Type:'Input|Select|Textarea',State:'Default|Focus|Error|Disabled',Layout:'Vertical|Horizontal'},
  'Data Table':{Density:'Compact|Comfortable',State:'Default|Loading|Empty|Error'},
  Modal:{Type:'Confirmation|Destructive|Information|Form',Size:sizes},
  'Command Palette':{State:'Empty|Populated|Loading|No-results'},
  Stepper:{Orientation:direction,Current:'1|2|3',Status:'Default|Error'},
  'Notification Item':{Tone:status,State:'Read|Unread',Action:bool},
  'Table Toolbar':{Layout:'Default'}, 'Navigation Link':{State:'Default|Current|Hover|Focus'},
  'Pricing Card':{Emphasis:'Standard|Featured'}, 'Contact Form':{State:'Default|Submitting|Error|Success'},
  'Site Header':{Layout:'Desktop|Mobile|Mobile menu open'}, 'Lead Form':{State:'Default|Error|Success'},
  'Bottom Navigation':{Selected:'Home|Activity|Profile'},
};

export function variantKey(name: string): string {
  return name.split(',').map(pair => pair.trim().replace(/\s*=\s*/, '=')).sort().join(', ');
}

export function expectedVariants(family: string): string[] {
  if (!Object.prototype.hasOwnProperty.call(families,family)) return [];
  let names = [''];
  for (const [key,values] of Object.entries(families[family])) {
    const next: string[] = [];
    for (const name of names) for (const value of values.split('|')) {
      next.push((name ? name + ', ' : '') + key + '=' + value);
    }
    names = next;
  }
  return names;
}

export function inspectVariants(set: ComponentSetNode) {
  const expected = expectedVariants(set.name);
  const present = new Set<string>();
  const duplicate: ComponentNode[] = [];
  const malformed: ComponentNode[] = [];
  const keys = expected.length ? Object.keys(families[set.name]) : [];
  for (const variant of set.children) {
    if (variant.type !== 'COMPONENT') continue;
    const key = variantKey(variant.name);
    if (present.has(key)) duplicate.push(variant);
    present.add(key);
    const pairs = key.split(', ');
    if (keys.length && !keys.every(axis => pairs.filter(pair => pair.startsWith(axis+'=') && pair.length > axis.length+1).length === 1)) malformed.push(variant);
  }
  const missing = expected.filter(name => !present.has(variantKey(name)));
  const wrongDefault = keys.includes('State') && expected.some(name => name.includes('State=Default'))
    && set.defaultVariant && !variantKey(set.defaultVariant.name).split(', ').includes('State=Default');
  return {expected:expected.length, missing, duplicate, malformed, wrongDefault};
}

export function checkIconControls(component: ComponentNode, set: ComponentSetNode) {
  const issues: Array<{node: SceneNode; message: string}> = [];
  const button = set.name === 'Button';
  if (!button && set.name !== 'Input' && set.name !== 'Select') {
    const value = (key: string) => variantKey(component.name).split(', ').find(part => part.startsWith(key + '='))?.slice(key.length+1);
    let layer: SceneNode | undefined;
    let property: string;
    if (set.name === 'Card') {
      const header = component.children.find(child => child.name === 'Header');
      layer = header?.type === 'FRAME' ? header.findOne(child => child.name === 'More actions') ?? undefined : undefined;
      property = 'Header action swap';
    } else if (set.name === 'Modal') {
      layer = component.children.find(child => child.name === 'Type icon');
      property = 'Type icon / ' + value('Type');
    } else if (set.name === 'Alert' || set.name === 'Notification Item') {
      layer = component.children.find(child => child.name === 'Status icon' || (set.name === 'Notification Item' && child.name === 'Icon'));
      property = 'Status icon / ' + value(set.name === 'Alert' ? 'Status' : 'Tone');
    } else return issues;
    if (layer?.type === 'FRAME' && layer.getPluginData('aligned-icon-slot')) layer = layer.children[0];
    if (layer?.type === 'INSTANCE') {
      const key = layer.componentPropertyReferences?.mainComponent;
      if (!key || key.split('#')[0] !== property || set.componentPropertyDefinitions[key]?.type !== 'INSTANCE_SWAP') {
        issues.push({node:layer,message:'Check the instance swap property for ' + property + '.'});
      }
    }
    return issues;
  }
  const host = button ? component : component.children.find(child => child.type === 'FRAME' && child.name === 'Field');
  if (!host || !('children' in host)) return [{node:component,message:'Missing Field container for accessory controls.'}];
  const error = variantKey(component.name).split(', ').includes('State=Error');
  const definitions = set.componentPropertyDefinitions;
  for (const side of ['Leading','Trailing']) {
    const name = side + (button ? ' icon' : ' accessory');
    const layer: SceneNode | undefined = host.children.find(child => child.name === name);
    if (!layer) {
      issues.push({node:component,message:'Missing ' + name + ' layer.'});
      continue;
    }
    const trailing = side === 'Trailing' && !button;
    if (!(trailing && error)) {
      const key = layer.componentPropertyReferences?.visible;
      const definition = key && definitions[key];
      if (!key || !definition || definition.type !== 'BOOLEAN' || key.split('#')[0] !== name) {
        issues.push({node:layer,message:name + ' needs its visibility toggle.'});
      } else if (definition.defaultValue !== (trailing && set.name === 'Select')) {
        issues.push({node:layer,message:'Review the default visibility for ' + name + '.'});
      }
    }
    const icon: SceneNode | undefined = layer.type === 'FRAME' && layer.getPluginData('aligned-icon-slot') ? layer.children[0] : layer;
    if (icon?.type !== 'INSTANCE') continue;
    const swap = icon.componentPropertyReferences?.mainComponent;
    const expected = trailing ? 'Trailing accessory / ' + (error ? 'Error' : 'Default') : name + ' swap';
    if (!swap || definitions[swap]?.type !== 'INSTANCE_SWAP' || swap.split('#')[0] !== expected) {
      issues.push({node:icon,message:'Check the instance swap property for ' + name + '.'});
    }
  }
  return issues;
}
