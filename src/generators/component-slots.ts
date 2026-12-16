const regions: Record<string, readonly string[]> = {
  Card: ['Media', 'Content', 'Actions'],
  Alert: ['Content', 'Action'],
  'Notification Item': ['Content', 'Action'],
  Modal: ['Content', 'Actions'],
  Dialog: ['Content', 'Actions'],
  Drawer: ['Content', 'Actions'],
  'Bottom Sheet': ['Content', 'Actions'],
  Popover: ['Content', 'Actions'],
  Accordion: ['Content'],
  'Empty State': ['Illustration', 'Actions'],
};

export function expectedSlots(family: string): readonly string[] {
  return Object.prototype.hasOwnProperty.call(regions, family) ? regions[family] : [];
}

// Stop at instance boundaries and at the replaceable content itself.
// A nested component's slots belong to its own definition.
export function ownedSlots(component: ComponentNode): Array<FrameNode | SlotNode> {
  const slots: Array<FrameNode | SlotNode> = [];
  function visit(parent: ComponentNode | FrameNode | GroupNode) {
    for (const child of parent.children) {
      if (child.type === 'FRAME' || child.type === 'SLOT') {
        if (child.getPluginData('decision-den-slot')) slots.push(child);
        else if (child.type === 'FRAME') visit(child);
      } else if (child.type === 'GROUP') visit(child);
    }
  }
  visit(component);
  return slots;
}

export function generatedFormControl(component: ComponentNode) {
  return component.children.find((child): child is InstanceNode => child.type === 'INSTANCE' && child.name === 'Form control'
    && child.getPluginData('decision-den-source-set') === 'Input');
}

// Repair only the old generator's exact default structure. Custom replacements
// are reported for review instead of being moved or overwritten.
export function migrateModalControl(component: ComponentNode): boolean {
  if (component.parent?.name !== 'Modal' || !/(^|,\s*)Type=Form(,|$)/.test(component.name)) return false;
  const control = generatedFormControl(component);
  if (!control) return false;
  const slot = component.children.find(child => (child.type === 'SLOT' || child.type === 'FRAME')
    && child.getPluginData('decision-den-slot') === 'Content');
  if (!slot || (slot.type !== 'SLOT' && slot.type !== 'FRAME') || slot.children.length !== 1) return false;
  const body = slot.children[0];
  if (body.type !== 'TEXT' || body.name !== 'Body' || body.characters !== 'Explain the decision and its consequences clearly.') return false;
  slot.appendChild(control);
  control.layoutSizingHorizontal = 'FILL';
  control.layoutSizingVertical = 'HUG';
  control.minWidth = null;
  return true;
}
