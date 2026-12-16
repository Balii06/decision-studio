const wrappingFamilies = new Set(['Menu Item','Dropdown Menu','Data Table','Table Cell','Skeleton','Card','Dialog','Drawer','Modal','Bottom Sheet','Empty State','Popover']);
const updatedFamilies = new Set(['Textarea','Card','Dialog','Drawer','Bottom Sheet','Notification Item','Toast','Alert']);
export function responsiveLayoutVersion(family: string): string {
  if (wrappingFamilies.has(family)) return '6';
  return updatedFamilies.has(family) ? '5' : '4';
}

export function isIconTarget(name: string): boolean {
  return name === 'Close action' || name === 'More actions target' || name === 'Dismiss target';
}

export function sizeIconTarget(target: FrameNode): void {
  target.minWidth = Math.max(44, target.minWidth ?? 0);
  target.minHeight = Math.max(44, target.minHeight ?? 0);
  target.layoutSizingHorizontal = 'HUG';
  target.layoutSizingVertical = 'HUG';
}
export const RESPONSIVE_COMPONENT_SETS = new Set([
  'Alert', 'Notification Item', 'Toast', 'Input', 'Select', 'Textarea', 'Form Field', 'Card', 'Dialog', 'Modal',
  'Menu Item', 'Dropdown Menu', 'Skeleton', 'Data Table', 'Table Cell', 'Drawer', 'Bottom Sheet', 'Empty State', 'Popover', 'Accordion', 'Progress', 'Badge',
]);
const FULL_WIDTH_REGIONS = new Set([
  'Field', 'Media', 'Header', 'Drag handle area', 'Body', 'Content', 'Control and helper', 'Actions', 'Footer', 'Handle area',
]);
type Container = ComponentNode | FrameNode | SlotNode;

// Apply after style binding and slot conversion, when measured text is final.
// Instance internals stay inherited from their main components.
export function applyResponsiveComponentLayout(component: ComponentNode, setName: string): void {
  if (!RESPONSIVE_COMPONENT_SETS.has(setName)) return;
  if (setName === 'Alert' || setName === 'Notification Item' || setName === 'Toast') {
    // Establish width before filling the content column. Native slot conversion
    // changes the node type and adds a suffix to its original frame name.
    component.layoutSizingHorizontal = 'FIXED';
    for (const child of component.children) {
      if (child.type !== 'FRAME' && child.type !== 'SLOT') continue;
      const role = child.name.replace(/ slot$/, '');
      if (child.type === 'FRAME' && isIconTarget(child.name) && child.layoutMode !== 'NONE') {
        sizeIconTarget(child);
        continue;
      }
      if (role !== 'Content' && role !== 'Action') continue;
      if (child.layoutMode === 'NONE') continue;
      child.minWidth = null;
      child.layoutSizingHorizontal = role === 'Content' ? 'FILL' : 'HUG';
      for (const label of child.children) {
        if (label.type !== 'TEXT' || label.layoutPositioning === 'ABSOLUTE') continue;
        label.minWidth = null;
        label.textAutoResize = role === 'Content' ? 'HEIGHT' : 'WIDTH_AND_HEIGHT';
        label.layoutSizingHorizontal = role === 'Content' ? 'FILL' : 'HUG';
        label.layoutSizingVertical = 'HUG';
      }
      child.layoutSizingVertical = 'HUG';
    }
    component.layoutSizingVertical = 'HUG';
    component.setPluginData('responsive-layout-version', responsiveLayoutVersion(setName));
    return;
  }
  if (setName === 'Skeleton') {
    if (component.layoutMode === 'HORIZONTAL' && /Type=Table-row(,|$)/.test(component.name)) {
      component.layoutSizingHorizontal = 'FIXED';
      component.layoutSizingVertical = 'HUG';
      for (const bar of component.children) {
        if (bar.type !== 'RECTANGLE' || !/^Cell [1-4]$/.test(bar.name)) continue;
        bar.layoutSizingHorizontal = 'FILL';
        bar.minWidth = null;
      }
    }
    component.setPluginData('responsive-layout-version', responsiveLayoutVersion(setName));
    return;
  }
  if (setName === 'Menu Item') {
    component.primaryAxisAlignItems = 'MIN';
    component.itemSpacing = 8;
  }
  if (setName === 'Badge') {
    component.counterAxisAlignItems = 'CENTER';
    component.itemSpacing = 5;
    component.layoutSizingHorizontal = 'HUG';
    component.layoutSizingVertical = 'HUG';
    component.setPluginData('responsive-layout-version', responsiveLayoutVersion(setName));
    return;
  }
  if (setName === 'Progress') {
    // Text styles are connected after construction, so center against the final
    // measured label. Keep the shared style and expand the ring when necessary.
    if (/(?:^|,\s*)Type=Circular(?:,|$)/.test(component.name)) {
      const label = component.children.find((node) => node.type === 'TEXT' && node.name === 'Value label');
      if (label?.type === 'TEXT') {
        label.textAutoResize = 'WIDTH_AND_HEIGHT';
        const rings = component.children.filter((node): node is EllipseNode => node.type === 'ELLIPSE' && (node.name === 'Track' || node.name === 'Value'));
        const stroke = Math.max(0, ...rings.map((ring) => typeof ring.strokeWeight === 'number' ? ring.strokeWeight : 0));
        const diameter = Math.ceil(Math.max(component.width, component.height, label.width + 2 * (stroke + 4), label.height + 2 * (stroke + 4)));
        component.resize(diameter, diameter);
        for (const ring of rings) { ring.resize(diameter, diameter); ring.x = 0; ring.y = 0; }
        label.x = (diameter - label.width) / 2;
        label.y = (diameter - label.height) / 2;
      }
    }
    component.setPluginData('responsive-layout-version', responsiveLayoutVersion(setName));
    return;
  }
  const overlay = setName === 'Drawer' || setName === 'Bottom Sheet';
  component.layoutSizingHorizontal = setName === 'Popover' ? 'HUG' : 'FIXED';
  component.minWidth = setName === 'Data Table' ? 360 : setName === 'Table Cell' ? 64 : setName === 'Form Field' && component.layoutMode === 'HORIZONTAL' ? 320 : 160;
  component.layoutSizingVertical = overlay ? 'FIXED' : 'HUG';
  if (setName === 'Form Field' && component.layoutMode === 'HORIZONTAL') {
    component.layoutWrap = 'WRAP';
    component.counterAxisSpacing = 12;
  }
  const visit = (parent: Container) => {
    if (parent.layoutMode === 'NONE') return;
    const isActions = /^(Actions|Footer|Action)( slot)?$/.test(parent.name);
    if (isActions && parent.layoutMode === 'HORIZONTAL') {
      parent.layoutWrap = 'WRAP';
      parent.counterAxisSpacing = 8;
      parent.counterAxisAlignItems = 'CENTER';
      parent.primaryAxisAlignItems = setName === 'Empty State' ? 'CENTER' : 'MAX';
    }
    for (const child of parent.children) {
      if ('layoutPositioning' in child && child.layoutPositioning === 'ABSOLUTE') continue;
      if (setName === 'Dropdown Menu' && child.type === 'RECTANGLE' && child.name === 'Separator') {
        child.layoutSizingHorizontal = 'FILL';
        continue;
      }
      if (child.type === 'TEXT') {
        if (setName === 'Menu Item' && child.name === 'Shortcut') {
          child.textAutoResize = 'WIDTH_AND_HEIGHT';
          child.layoutSizingHorizontal = 'HUG';
          child.layoutSizingVertical = 'HUG';
          continue;
        }
        if (setName === 'Table Cell' && component.name.includes('Type=Numeric')) child.textAlignHorizontal = 'RIGHT';
        if (setName === 'Empty State' && (child.name === 'Title' || child.name === 'Body')) {
          child.textAlignHorizontal = 'CENTER';
        }
        // Horizontal form labels keep their deliberate label column.
        if (setName === 'Form Field' && parent === component && parent.layoutMode === 'HORIZONTAL') {
          child.textAutoResize = 'HEIGHT';
          continue;
        }
        child.textAutoResize = 'HEIGHT';
        child.layoutSizingHorizontal = 'FILL';
        child.layoutSizingVertical = 'HUG';
        // Figma requires null, not zero, to unset a minimum size.
        child.minWidth = null;
      } else if (child.type === 'FRAME' || child.type === 'SLOT') {
        const name = child.name.replace(/ slot$/, '');
        if (child.type === 'FRAME' && isIconTarget(name) && child.layoutMode !== 'NONE') {
          sizeIconTarget(child);
          continue;
        }
        if (name === 'Illustration') {
          if (child.layoutMode !== 'NONE') child.layoutSizingVertical = 'HUG';
          continue;
        }
        if (setName === 'Textarea' && name === 'Field' && child.type === 'FRAME') {
          // Legacy textareas positioned the value manually. Keep their size
          // as a floor, then let the field grow with wrapped text.
          const baseline = component.name.includes('Size=Small') ? 88 : component.name.includes('Size=Large') ? 136 : 112;
          const manual = child.layoutMode === 'NONE';
          child.minHeight = Math.max(child.minHeight ?? 0, baseline, manual ? child.height : 0);
          if (manual) {
            child.layoutMode = 'VERTICAL';
            child.paddingLeft = child.paddingRight = 12;
            child.paddingTop = child.paddingBottom = 10;
          }
        }
        if (setName === 'Popover' && name === 'Popover panel') {
          // The panel establishes width; the outer component also holds the
          // directional arrow, which must keep its original size and position.
          child.layoutSizingHorizontal = 'FIXED';
          child.layoutSizingVertical = 'HUG';
          visit(child);
          continue;
        }
        const full = FULL_WIDTH_REGIONS.has(name) || /^(Header row|Body row \d+)$/.test(name) || child.type === 'SLOT';
        if (!full) continue; // Icon targets and decorative geometry retain their sizes.
        child.layoutSizingHorizontal = 'FILL';
        child.minWidth = setName === 'Form Field' && name === 'Control and helper' ? 160 : null;
        if (overlay && name === 'Content') {
          child.layoutSizingVertical = 'FILL';
          child.minHeight = null;
          child.clipsContent = true;
          child.overflowDirection = 'VERTICAL';
        } else if (child.layoutMode !== 'NONE') {
          child.layoutSizingVertical = 'HUG';
        }
        visit(child);
      } else if (child.type === 'INSTANCE') {
        const source = child.getPluginData('decision-den-source-set');
        const control = /^(Input|Select|Textarea) control$/.test(child.name) || child.name === 'Form control';
        const cell = setName === 'Data Table' && source === 'Table Cell';
        if (isActions && source === 'Button') {
          // Desktop actions keep their natural proportions. A sheet's primary
          // action spans the available width, without stretching its label.
          const fullWidth = setName === 'Bottom Sheet';
          child.layoutSizingHorizontal = fullWidth ? 'FILL' : 'HUG';
          child.layoutSizingVertical = 'HUG';
          child.minWidth = null;
          child.primaryAxisAlignItems = 'CENTER';
          child.counterAxisAlignItems = 'CENTER';
          fitActionLabel(parent, child);
        } else if (control || cell || (setName === 'Dropdown Menu' && source === 'Menu Item')
          || (setName === 'Data Table' && source === 'Skeleton')) {
          if (cell) child.minHeight = child.minHeight ?? (component.name.includes('Density=Compact') ? 40 : 48); // Preserve Compact / Comfortable density.
          child.layoutSizingHorizontal = 'FILL';
          child.minWidth = cell ? 64 : null;
          child.layoutSizingVertical = 'HUG';
        }
      }
    }
  };
  visit(component);
  component.setPluginData('responsive-layout-version', responsiveLayoutVersion(setName));
}

// Recompute after the final panel width, icon wrappers and density are known.
export function fitActionLabel(parent: Container, button: InstanceNode): void {
  const available = Math.max(1, parent.width - (parent.paddingLeft || 0) - (parent.paddingRight || 0));
  button.maxWidth = available;
  const icons = button.children.filter(node => node.visible && node.name !== 'Label'
    && !('layoutPositioning' in node && node.layoutPositioning === 'ABSOLUTE'));
  const iconSpace = icons.reduce((width, node) => width + node.width, 0) + icons.length * (button.itemSpacing || 0);
  for (const label of button.children) {
    if (label.type !== 'TEXT' || label.name !== 'Label') continue;
    label.textAutoResize = 'WIDTH_AND_HEIGHT';
    label.layoutSizingHorizontal = 'HUG';
    label.layoutSizingVertical = 'HUG';
    label.textAlignHorizontal = 'CENTER';
    label.minWidth = null;
    label.maxWidth = Math.max(1, available - (button.paddingLeft || 0) - (button.paddingRight || 0) - iconSpace);
  }
}
