import { textRepairs, skeletonHeightRepair, type ComponentRepair } from './component-repair';
import { checkIconControls, inspectVariants } from './component-variants';
import { expectedSlots, generatedFormControl, ownedSlots } from './component-slots';
export interface ComponentFinding {
  nodeId: string;
  component: string;
  variant: string;
  layer: string;
  severity: 'error' | 'warning';
  category: 'composition' | 'layout' | 'binding';
  message: string;
  repair?: ComponentRepair;
}

// These checks inspect actual instances, not just their source components.
export function inspectComponentDetails(components: readonly ComponentNode[], auditSets = true) {
  const findings: ComponentFinding[] = [];
  let checks = 0, errors = 0, warnings = 0;
  const add = (component: ComponentNode, node: SceneNode, severity: ComponentFinding['severity'], category: ComponentFinding['category'], message: string, repair?: ComponentRepair) => {
    if (severity === 'error') errors++; else warnings++;
    if (findings.length < 200) findings.push({ nodeId: node.id, component: component.parent?.name ?? 'Component', variant: component.name, layer: node.name, severity, category, message, repair });
  };
  const visited = new Set<ComponentSetNode>();
  for (const component of components) {
    const owner = component.parent;
    if (auditSets && owner?.type === 'COMPONENT_SET') {
      if (!visited.has(owner)) {
        visited.add(owner);
        const result = inspectVariants(owner);
        checks += result.expected + 1;
        if (result.missing.length) add(component,component,'warning','composition',
          owner.name + ' is missing ' + result.missing.length + ' expected variant(s). ' + result.missing.slice(0,3).join(' · '));
        for (const child of result.duplicate) add(child,child,'error','composition','Another variant uses this same combination of properties.');
        for (const child of result.malformed) add(child,child,'warning','composition','Check variant property names and missing values.');
        if (result.wrongDefault) add(owner.defaultVariant,owner.defaultVariant,'warning','composition','Review the starting variant. Expected State=Default.');
      }
      if (['Button','Input','Select','Card','Modal','Notification Item','Alert'].includes(owner.name)) {
        checks++;
        for (const issue of checkIconControls(component,owner)) add(component,issue.node,'warning','composition',issue.message);
      }
    }
    if (component.visible === false) continue;
    const family = component.parent?.name;
    const instances: InstanceNode[] = [];
    const expected = expectedSlots(family ?? '');
    if (expected.length) {
      const slots = ownedSlots(component);
      for (const role of expected) {
        checks++;
        const matches = slots.filter(slot => slot.getPluginData('decision-den-slot') === role);
        const region = matches[0];
        if (region?.type === 'FRAME' && !(region.componentPropertyReferences as {slotContentId?: string} | null)?.slotContentId) {
          add(component,region,'warning','composition',role + ' is a frame without a slot property. Check that content is replaceable in an instance.');
        }
        if (matches.length !== 1) add(component, matches[1] ?? component, 'warning', 'composition',
          matches.length ? 'Duplicate ' + role + ' slots. Check which region should be replaceable.' : 'Missing ' + role + ' slot. Check the component structure.');
      }
      const misplaced = family === 'Modal' ? generatedFormControl(component) : undefined;
      if (misplaced) {
        checks++;
        add(component, misplaced, 'warning', 'composition', 'Form control is outside the Content slot. Check the intended placement.');
      }
    }
    const walk = (node: SceneNode, parent?: SceneNode, insideInstance = false) => {
      if (node.type === 'SLOT') {
        checks++;
        for (const violation of node.limitViolations ?? []) {
          const reason = violation === 'BELOW_MIN' ? 'Add the required content.'
            : violation === 'ABOVE_MAX' ? 'Remove extra items.' : 'Choose a preferred component.';
          add(component,node,'warning','composition','Slot content is outside its configured limits. ' + reason);
        }
      }
      if (node.visible === false || ('opacity' in node && node.opacity === 0)) return;
      const artwork = Boolean(node.getPluginData('icon-request'));
      const slot = parent?.getPluginData('aligned-icon-slot') === '1';
      const centeredMark = (parent?.name === 'Indicator' && node.name === 'Selection')
        || (parent?.name === 'Track' && node.name === 'Thumb' && family === 'Switch');
      if ((slot || centeredMark) && node.absoluteBoundingBox && parent?.absoluteBoundingBox) {
        const icon = node.absoluteBoundingBox, host = parent.absoluteBoundingBox;
        const xOffset = Math.abs(icon.x + icon.width / 2 - host.x - host.width / 2);
        const yOffset = Math.abs(icon.y + icon.height / 2 - host.y - host.height / 2);
        checks++;
        if (yOffset > 1 || (node.name !== 'Thumb' && xOffset > 1)) {
          add(component, node, 'warning', 'layout', `Layer is off-center in ${parent.name}.`);
        }
      }
      if (node.type === 'INSTANCE' && !insideInstance) instances.push(node);
      if (!artwork && node.type === 'TEXT') {
        checks++;
        if (!node.textStyleId || typeof node.textStyleId !== 'string') add(component, node, 'error', 'binding', 'Text has no single connected text style. Reconnect the intended style or review mixed styles.', textRepairs(node).includes('text-style') ? 'text-style' : undefined);
        checks++;
        if (node.hasMissingFont) add(component, node, 'error', 'binding', 'The font used by this text is unavailable.');
        if (node.textAutoResize === 'NONE' && node.characters.trim()) {
          checks++;
          add(component, node, 'warning', 'layout', 'Fixed text bounds may clip longer content. Check this layer with realistic copy.', textRepairs(node).includes('text-height') ? 'text-height' : undefined);
        }
      }
      if (!artwork) for (const field of ['fills','strokes'] as const) {
        const paints = field === 'fills' ? ('fills' in node ? node.fills : undefined) : ('strokes' in node ? node.strokes : undefined);
        if (!Array.isArray(paints)) continue;
        for (const paint of paints) {
          if (paint.type !== 'SOLID' || paint.visible === false) continue;
          checks++;
          if (!paint.boundVariables?.color) add(component, node, 'error', 'binding',
            field === 'fills' ? 'Visible solid fill is not connected to a color variable.' : 'Visible solid stroke is not connected to a color variable.');
        }
      }
      if (parent && node.absoluteBoundingBox && parent.absoluteBoundingBox) {
        const bounds = node.absoluteBoundingBox, container = parent.absoluteBoundingBox;
        const scroll = 'overflowDirection' in parent ? parent.overflowDirection : 'NONE';
        const absolute = 'layoutPositioning' in node && node.layoutPositioning === 'ABSOLUTE';
        if (!absolute && !('rotation' in node && node.rotation !== 0) && !('rotation' in parent && parent.rotation !== 0)) {
          checks++;
          const horizontal = bounds.x < container.x - 1 || bounds.x + bounds.width > container.x + container.width + 1;
          const vertical = bounds.y < container.y - 1 || bounds.y + bounds.height > container.y + container.height + 1;
          if ((horizontal && scroll !== 'HORIZONTAL' && scroll !== 'BOTH') || (vertical && scroll !== 'VERTICAL' && scroll !== 'BOTH')) {
            add(component, node, 'warning', 'layout', 'clipsContent' in parent && parent.clipsContent
              ? 'Content is clipped by ' + parent.name + '. Check the available ' + (horizontal && scroll !== 'HORIZONTAL' ? 'width' : 'height') + '.'
              : 'Layer extends outside ' + parent.name + '. Check resizing, wrapping, and clipping.', vertical && !horizontal && skeletonHeightRepair(node) ? 'skeleton-height' : undefined);
          }
        }
      }
      if (!artwork && 'children' in node) {
        if ('layoutMode' in node && (node.layoutMode === 'HORIZONTAL' || node.layoutMode === 'VERTICAL')
          && node.itemSpacing >= 0 && (node.counterAxisSpacing ?? 0) >= 0 && !node.rotation) {
          const siblings: Array<{ child: SceneNode; box: Rect }> = [];
          for (const child of node.children) {
            if (!child.visible || ('opacity' in child && child.opacity === 0)
              || ('layoutPositioning' in child && child.layoutPositioning === 'ABSOLUTE')
              || ('rotation' in child && child.rotation) || ('isMask' in child && child.isMask)) continue;
            const box = child.absoluteBoundingBox;
            if (!box || box.width <= 1 || box.height <= 1) continue;
            if (siblings.length) checks++;
            const collision = siblings.find(({box:b}) =>
              Math.min(b.x+b.width,box.x+box.width) - Math.max(b.x,box.x) > 1 &&
              Math.min(b.y+b.height,box.y+box.height) - Math.max(b.y,box.y) > 1);
            if (collision) add(component,child,'warning','layout',
              'Overlaps ' + collision.child.name + ' in ' + node.name + '. Check minimum widths and wrapping.');
            siblings.push({child,box});
          }
        }
        for (const child of node.children) walk(child, node, insideInstance || node.type === 'INSTANCE');
      }
    };
    walk(component);
    const value = (key: string) => component.name.match(new RegExp(`(?:^|,\\s*)${key}=([^,]+)`))?.[1];
    if (family === 'Data Table' && value('State') === 'Default') {
      const header = component.children.find(node => node.type === 'FRAME' && node.name === 'Header row');
      if (header?.type === 'FRAME') {
        for (const row of component.children) {
          if (row.type !== 'FRAME' || !row.name.startsWith('Body row')) continue;
          for (const [index, cell] of row.children.entries()) {
            const heading = header.children[index];
            if (!heading?.absoluteBoundingBox || !cell.absoluteBoundingBox) continue;
            checks++;
            const headerBounds = heading.absoluteBoundingBox, cellBounds = cell.absoluteBoundingBox;
            if (Math.abs(headerBounds.x - cellBounds.x) > 1 || Math.abs(headerBounds.width - cellBounds.width) > 1) {
              add(component, cell, 'warning', 'layout', `Column ${index + 1} edges do not line up with the header.`);
            }
            if ('primaryAxisAlignItems' in heading && 'primaryAxisAlignItems' in cell
              && heading.primaryAxisAlignItems !== cell.primaryAxisAlignItems) {
              add(component, heading, 'warning', 'layout', `Column ${index + 1} header and values use different alignment.`);
            }
          }
        }
      }
    }
    const requirements: Array<[string, number]> = [];
    if (family === 'Form Field') requirements.push([value('Type') || 'Input', 1]);
    if (family === 'Dialog' || family === 'Modal') requirements.push(['Button', 2]);
    if (family === 'Modal' && value('Type') === 'Form') requirements.push(['Input', 1]);
    if (family === 'Card') requirements.push(['Button', 1]);
    if (family === 'Data Table' && value('State') === 'Default') requirements.push(['Table Cell', 4]);
    if (family === 'Data Table' && value('State') === 'Loading') requirements.push(['Skeleton', 1]);
    if (family === 'Tabs') requirements.push(['Tab Item', 3]);
    if (family === 'Dropdown Menu') requirements.push(['Menu Item', 1]);
    if (family === 'Bottom Sheet') requirements.push(['Button', 1]);
    if (family === 'Table Toolbar') requirements.push(['Input', 1], ['Select', 1], ['Button', 1]);
    if (family === 'Site Header') {
      requirements.push(['Button', 1]);
      if (value('Layout') !== 'Mobile') requirements.push(['Navigation Link', 3]);
    }
    if (family === 'Lead Form') {
      if (value('State') === 'Success') requirements.push(['Alert', 1]);
      else requirements.push(['Form Field', 2], ['Button', 1]);
    }
    if (family === 'Bottom Navigation') requirements.push(['Tab Item', 3]);
    if (family === 'Pricing Card') requirements.push(['Button', 1]);
    if (family === 'Contact Form') {
      const state = value('State');
      requirements.push(['Button', 1]);
      if (state === 'Error' || state === 'Success') requirements.push(['Alert', 1]);
      if (state === 'Submitting') requirements.push(['Spinner', 1]);
      if (state !== 'Success') requirements.push(['Form Field', 3], ['Navigation Link', 1]);
    }
    for (const [source, minimum] of requirements) {
      checks++;
      const count = instances.filter((instance) => instance.getPluginData('decision-den-source-set') === source).length;
      if (count < minimum) add(component, component, 'warning', 'composition', `Expected at least ${minimum} connected ${source} instance(s); found ${count}. Restore the composition or confirm this is an intentional customization.`);
    }
  }
  return { findings, checks, errors, warnings, truncated: errors + warnings > findings.length };
}
