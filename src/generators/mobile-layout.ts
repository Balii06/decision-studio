import { sizeIconTarget } from './responsive-layout';

const INSET_WIDTH = 288; // A 320 px phone with 16 px page gutters.
const EDGE_WIDTH = 390;
export const MOBILE_TOUCH_TARGET = 44;

const insetFamilies = new Set([
  'Alert', 'Card', 'Dialog', 'Empty State', 'Form Field', 'Input', 'List Item',
  'Notification Item', 'Select', 'Textarea', 'Toast', 'Checkbox', 'Radio', 'Switch', 'Tabs',
]);
const edgeFamilies = new Set(['Bottom Navigation', 'Bottom Sheet']);
const rowTargets = new Set(['Button', 'Checkbox', 'Radio', 'Switch', 'Tab Item', 'List Item']);

export function mobileWidthBudget(family: string): number | undefined {
  if (insetFamilies.has(family)) return INSET_WIDTH;
  if (edgeFamilies.has(family)) return EDGE_WIDTH;
}

export function mobileTouchTargets(component: ComponentNode, family: string): SceneNode[] {
  if (rowTargets.has(family)) return [component];
  const namedTargets = component.findAll(node => {
    if (family === 'Input' || family === 'Select' || family === 'Textarea') return node.name === 'Field';
    if (family === 'Bottom Navigation') return node.type === 'INSTANCE' && node.getPluginData('decision-den-source-set') === 'Tab Item';
    if (['Site Header', 'Lead Form', 'Pricing Card', 'Contact Form'].includes(family)) return node.type === 'INSTANCE'
      && ['Button', 'Navigation Link', 'Menu Item'].includes(node.getPluginData('decision-den-source-set')) || node.name === 'Field';
    if (family === 'Toast' || family === 'Notification Item') return node.name === 'Action target' || node.name === 'Dismiss target'
      || ((node.type === 'SLOT' || node.type === 'FRAME') && node.name === 'Action slot' && node.children.some(child => child.visible));
    if (family === 'Bottom Sheet' || family === 'Dialog' || family === 'Form Field' || family === 'Card' || family === 'Empty State') {
      return node.type === 'INSTANCE' && node.getPluginData('decision-den-source-set') === 'Button'
        || node.name === 'Close action' || (family === 'Form Field' && node.name === 'Field');
    }
    return false;
  });
  return namedTargets;
}

export function websiteWidthBudget(component: ComponentNode, family: string): number | undefined {
  if (family === 'Site Header' && component.name !== 'Layout=Desktop') return 320;
  if (['Lead Form', 'Pricing Card', 'Contact Form', 'Alert', 'Toast'].includes(family)) return INSET_WIDTH;
}

export function applyWebsiteComponentLayout(component: ComponentNode, family: string): void {
  if (family === 'Alert' || family === 'Toast') {
    applyMobileComponentLayout(component, family);
    return;
  }
  const width = websiteWidthBudget(component, family);
  if (width === undefined) return;
  component.minWidth = null;
  component.resize(Math.min(width, component.width), component.height);
  component.layoutSizingHorizontal = 'FIXED';
  component.layoutSizingVertical = 'HUG';

  for (const child of component.children) {
    if (child.type === 'TEXT' && child.name === 'Brand') {
      child.textAutoResize = 'HEIGHT';
      child.layoutSizingHorizontal = 'FILL';
      child.layoutSizingVertical = 'HUG';
      child.minWidth = null;
    }
    if (child.type !== 'INSTANCE') continue;
    const source = child.getPluginData('decision-den-source-set');
    if (source === 'Button' || source === 'Menu Item' || source === 'Navigation Link') {
      child.minHeight = Math.max(MOBILE_TOUCH_TARGET, child.minHeight ?? 0);
      if (component.layoutMode === 'VERTICAL') child.layoutSizingHorizontal = 'FILL';
    }
    if (['Form Field', 'Alert'].includes(source)) {
      child.minWidth = null;
      child.layoutSizingHorizontal = 'FILL';
    }
  }
}

export function applyMobileComponentLayout(component: ComponentNode, family: string): void {
  const width = mobileWidthBudget(family);
  if (width && (component.width > width || ['Checkbox', 'Radio', 'Switch'].includes(family))) {
    component.minWidth = null;
    const horizontal = component.layoutMode === 'HORIZONTAL';
    const vertical = component.counterAxisSizingMode;
    const primary = component.primaryAxisSizingMode;
    component.resize(width, component.height);
    component.layoutSizingHorizontal = 'FIXED';
    if (horizontal) component.counterAxisSizingMode = vertical;
    else component.primaryAxisSizingMode = primary;
  }

  if (family === 'Form Field' && component.layoutMode === 'HORIZONTAL') {
    component.layoutWrap = 'NO_WRAP';
    component.layoutMode = 'VERTICAL';
    component.layoutSizingHorizontal = 'FIXED';
    component.layoutSizingVertical = 'HUG';
    component.itemSpacing = 6;
  }
  if (family === 'Tabs' && component.layoutMode === 'HORIZONTAL') {
    component.maxWidth = INSET_WIDTH;
    component.clipsContent = true;
    component.overflowDirection = 'HORIZONTAL';
  }

  const wrapText = (node: TextNode) => {
    node.textAutoResize = 'HEIGHT';
    node.minWidth = null;
    node.layoutSizingHorizontal = 'FILL';
    node.layoutSizingVertical = 'HUG';
  };

  if (['Checkbox', 'Radio', 'Switch', 'Form Field'].includes(family)) {
    for (const child of component.children) if (child.type === 'TEXT' && child.name === 'Label') wrapText(child);
  }
  if (['Toast', 'Notification Item', 'Alert', 'List Item'].includes(family)) {
    const content = component.children.find(node => (node.type === 'FRAME' || node.type === 'SLOT')
      && (node.name.replace(/ slot$/, '') === 'Content' || (family === 'List Item' && node.children.some(child => child.name === 'Title'))));
    if (content?.type === 'FRAME' || content?.type === 'SLOT') {
      content.minWidth = null;
      content.layoutSizingHorizontal = 'FILL';
      content.layoutSizingVertical = 'HUG';
      for (const child of [...content.children]) {
        if (child.type !== 'TEXT') continue;
        if (child.name === 'Action') {
          const index = content.children.indexOf(child);
          const target = figma.createFrame();
          target.name = 'Action target';
          target.layoutMode = 'HORIZONTAL';
          target.layoutSizingHorizontal = 'FIXED';
          target.layoutSizingVertical = 'HUG';
          target.counterAxisAlignItems = 'CENTER';
          target.minWidth = target.minHeight = MOBILE_TOUCH_TARGET;
          target.fills = [];
          content.insertChild(index, target);
          target.layoutSizingHorizontal = 'FILL';
          target.appendChild(child);
        }
        wrapText(child);
      }
    }
    // A converted action slot is already a container. Preserve its native
    // children and keep empty optional actions from reserving touch space.
    for (const slot of component.children) {
      if ((slot.type !== 'SLOT' && slot.type !== 'FRAME') || slot.name !== 'Action slot'
        || slot.layoutMode === 'NONE' || !slot.children.some(child => child.visible)) continue;
      slot.layoutSizingHorizontal = 'HUG';
      slot.layoutSizingVertical = 'HUG';
      slot.minHeight = Math.max(MOBILE_TOUCH_TARGET, slot.minHeight ?? 0);
      slot.minWidth = Math.max(MOBILE_TOUCH_TARGET, slot.minWidth ?? 0);
      slot.counterAxisAlignItems = 'CENTER';
      const limit = Math.max(MOBILE_TOUCH_TARGET, Math.floor((component.width - (component.paddingLeft || 0) - (component.paddingRight || 0)) / 2));
      for (const label of slot.children) {
        if (label.type !== 'TEXT') continue;
        label.maxWidth = limit;
        label.textAlignHorizontal = 'CENTER';
      }
    }
    if (family === 'Toast') {
      const dismiss = component.children.find(node => node.name === 'Dismiss');
      if (dismiss) {
        const index = component.children.indexOf(dismiss);
        const target = figma.createFrame();
        target.name = 'Dismiss target';
        target.layoutMode = 'HORIZONTAL';
        target.resize(MOBILE_TOUCH_TARGET, MOBILE_TOUCH_TARGET);
        target.primaryAxisAlignItems = target.counterAxisAlignItems = 'CENTER';
        target.fills = [];
        component.insertChild(index, target);
        target.appendChild(dismiss);
        sizeIconTarget(target);
      }
    }
  }
  if (rowTargets.has(family)) component.minHeight = Math.max(MOBILE_TOUCH_TARGET, component.minHeight ?? 0);
  if (['Input', 'Select', 'Textarea'].includes(family)) {
    const field = component.children.find(node => node.type === 'FRAME' && node.name === 'Field');
    if (field?.type === 'FRAME') field.minHeight = Math.max(MOBILE_TOUCH_TARGET, field.minHeight ?? 0);
  }
}
