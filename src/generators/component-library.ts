import { applyMobileComponentLayout, applyWebsiteComponentLayout, mobileTouchTargets, mobileWidthBudget, websiteWidthBudget, MOBILE_TOUCH_TARGET } from './mobile-layout';
import { normalizeProjectType, PROJECT_TYPE_LABELS, type ProjectType } from '../types';
import { libraryShowcase, libraryWelcome, SHOWCASE_VERSION } from './library-showcase';
import { connectLibraryGeometry, type GeometryBindings } from './geometry';
import type { GenerateInput } from '../types';
import type { FontResolver } from '../utils/variables';
import type { ComponentTokenResult } from './components';
import { createIconResolver, inspectLibraryIcons, type IconResolver } from '../icons';
import { buttonShowcaseLayout } from './button-showcase';
import { fitActionLabel, applyResponsiveComponentLayout, RESPONSIVE_COMPONENT_SETS, responsiveLayoutVersion, isIconTarget, sizeIconTarget } from './responsive-layout';
import { variantKey } from './component-variants';
import { expectedSlots, generatedFormControl, migrateModalControl, ownedSlots } from './component-slots';
import { inspectCorners, inspectStyleVariables, inspectSpacing, type BindingCoverage } from './binding-coverage';
declare const __DD_REVIEW_PILOT__: boolean;
import { inspectComponentDetails, type ComponentFinding } from './component-qa';
import { effectivelyVisible, inactiveContent, contrastThreshold, renderedTextColors, targetSizeStatus } from './accessibility-checks';

const PAGE_NAME = 'Decision Studio — Component Library';
const LIBRARY_MARKER = 'decision-den-component-library';
const LIBRARY_VERSION = '38';
let resolveIcon: IconResolver = () => undefined;
let generatedSetCache = new Map<string, ComponentSetNode>();

const EXPECTED_COMPONENT_SETS = [
  'Button', 'Input', 'Card', 'Dialog', 'Checkbox', 'Radio', 'Switch', 'Select', 'Textarea', 'Alert', 'Badge', 'Tooltip',
  'Tab Item', 'Tabs', 'Menu Item', 'Dropdown Menu', 'Breadcrumb', 'Pagination', 'Sidebar Item',
  'Avatar', 'Tag', 'Accordion', 'List Item', 'Stat Card', 'Table Cell',
  'Toast', 'Popover', 'Drawer', 'Bottom Sheet', 'Empty State',
  'Combobox', 'Multi-select', 'File Upload', 'Skeleton', 'Progress', 'Spinner', 'Date Picker Day',
  'Form Field', 'Data Table', 'Modal', 'Command Palette', 'Stepper', 'Notification Item',
  'Table Toolbar', 'Site Header', 'Lead Form', 'Bottom Navigation', 'Navigation Link', 'Pricing Card', 'Contact Form', 'Dashboard Template',
] as const;

const SAAS_ADMIN_COMPONENT_SETS = new Set<string>([
  'Button', 'Input', 'Card', 'Dialog', 'Checkbox', 'Radio', 'Switch', 'Select', 'Textarea', 'Alert',
  'Badge', 'Tooltip', 'Tab Item', 'Tabs', 'Menu Item', 'Dropdown Menu', 'Breadcrumb', 'Pagination',
  'Sidebar Item', 'Avatar', 'Stat Card', 'Table Cell', 'Toast', 'Empty State', 'Combobox', 'Multi-select',
  'Skeleton', 'Form Field', 'Data Table', 'Modal', 'Table Toolbar',
]);

const MARKETING_COMPONENT_SETS = new Set<string>([
  'Button', 'Input', 'Card', 'Dialog', 'Checkbox', 'Select', 'Textarea', 'Alert', 'Badge',
  'Accordion', 'Tab Item', 'Tabs', 'Menu Item', 'Dropdown Menu', 'Form Field', 'Toast', 'Avatar', 'Site Header', 'Lead Form', 'Navigation Link', 'Pricing Card', 'Contact Form', 'Spinner',
]);

const MOBILE_COMPONENT_SETS = new Set<string>([
  'Button', 'Input', 'Card', 'Dialog', 'Checkbox', 'Radio', 'Switch', 'Select', 'Textarea', 'Alert',
  'Badge', 'Tabs', 'Tab Item', 'Avatar', 'List Item', 'Toast', 'Bottom Sheet', 'Empty State',
  'Skeleton', 'Progress', 'Spinner', 'Form Field', 'Notification Item', 'Bottom Navigation',
]);

export function projectComponentFamilies(projectType: ProjectType = 'full'): readonly string[] {
  const preset = projectType === 'saas-admin' ? SAAS_ADMIN_COMPONENT_SETS
    : projectType === 'marketing-website' ? MARKETING_COMPONENT_SETS
    : projectType === 'mobile-app' ? MOBILE_COMPONENT_SETS : undefined;
  return EXPECTED_COMPONENT_SETS.filter(name => name !== 'Dashboard Template' && (!preset || preset.has(name)));
}

const ATOMIC_SECTIONS = [
  {
    name: 'Actions',
    description: 'Start an action, offer a choice, or show a shortcut.',
    sets: ['Button', 'Menu Item', 'Dropdown Menu', 'Command Palette', 'Table Toolbar'],
  },
  {
    name: 'Forms',
    description: 'Collect and validate input.',
    sets: ['Form Field', 'Input', 'Select', 'Textarea', 'Checkbox', 'Radio', 'Switch', 'Combobox', 'Multi-select', 'File Upload', 'Date Picker Day', 'Lead Form', 'Contact Form'],
  },
  {
    name: 'Overlays',
    description: 'Show details or ask for a decision in context.',
    sets: ['Dialog', 'Drawer', 'Bottom Sheet', 'Modal', 'Popover', 'Tooltip'],
  },
  {
    name: 'Navigation',
    description: 'Move between views and steps.',
    sets: ['Sidebar Item', 'Tabs', 'Tab Item', 'Breadcrumb', 'Pagination', 'Stepper', 'Accordion', 'Site Header', 'Bottom Navigation', 'Navigation Link'],
  },
  {
    name: 'Feedback',
    description: 'Communicate status, results, and progress.',
    sets: ['Alert', 'Toast', 'Notification Item', 'Empty State', 'Badge', 'Progress', 'Spinner', 'Skeleton'],
  },
  {
    name: 'Data display',
    description: 'Present records and supporting information.',
    sets: ['Card', 'Stat Card', 'Data Table', 'Table Cell', 'List Item', 'Avatar', 'Tag', 'Pricing Card'],
  },
  {
    name: 'Templates',
    description: 'Page-level arrangements that define structure without final product content.',
    sets: ['Dashboard Template'],
  },
] as const;

export interface ComponentLibraryResult {
  pageName: string;
  componentCount: number;
  textStyleBindingCount: number;
  qa: ComponentLibraryQa;
}

export interface ComponentLibraryQa {
  bindingCoverage?: BindingCoverage;
  findings?: ComponentFinding[];
  findingsTruncated?: boolean;
  detailedChecks?: number;
  detailedErrors?: number;
  detailedWarnings?: number;
  passed: boolean;
  textLayersChecked: number;
  detachedTextStyles: number;
  unboundColorPaints: number;
  verticalHugIssues: number;
  unresolvedIcons: number;
  unresolvedIconRequests: string[];
  duplicateVariants: number;
  componentSetsChecked: number;
  missingComponentSets: string[];
  requestedComponentFamilies?: string[];
  retainedComponentFamilies?: string[];
  effectStylesChecked: number;
  detachedEffectStyles: number;
  accessibilityChecks: number;
  accessibilityBlockingIssues: number;
  accessibilityWarnings: number;
  accessibilityIssues: string[];
  compositionChecks: number;
  compositionIssues: string[];
}

function expectedEffectStyle(component: ComponentNode, setName: string): string | undefined {
  return setName === 'Dialog'
    ? 'DD / Shadow/lg'
    : setName === 'Tooltip'
      ? 'DD / Shadow/sm'
    : setName === 'Dropdown Menu'
      ? 'DD / Shadow/md'
    : setName === 'Stat Card' && variantValue(component, 'Elevation') === 'Raised'
      ? 'DD / Shadow/sm'
    : setName === 'Toast'
      ? 'DD / Shadow/sm'
    : setName === 'Popover'
      ? 'DD / Shadow/md'
    : setName === 'Drawer' || setName === 'Bottom Sheet'
      ? 'DD / Shadow/xl'
    : setName === 'Combobox' || setName === 'Multi-select'
      ? 'DD / Shadow/md'
    : setName === 'Modal'
      ? 'DD / Shadow/lg'
    : setName === 'Command Palette'
      ? 'DD / Shadow/md'
    : setName === 'Card' && variantValue(component, 'Elevation') === 'Raised'
      ? 'DD / Shadow/sm'
      : undefined;
}

function variable(tokens: ComponentTokenResult, name: string): Variable {
  const result = tokens.variables.get(name);
  if (!result) throw new Error(`Missing component token ${name}`);
  return result;
}

function paint(tokens: ComponentTokenResult, name: string): SolidPaint {
  const token = variable(tokens, name);
  const fallback = tokens.fallbackColors.get(name) ?? { r: 0, g: 0, b: 0 };
  return figma.variables.setBoundVariableForPaint(
    { type: 'SOLID', color: fallback },
    'color',
    token,
  );
}

function bindSceneColor(node: SceneNode, color: SolidPaint): void {
  const nodes = [node, ...('findAll' in node ? node.findAll(() => true) : [])];
  for (const current of nodes) {
    const paintable = current as SceneNode & Partial<{ fills: readonly Paint[]; strokes: readonly Paint[] }>;
    if (Array.isArray(paintable.fills) && paintable.fills.some((fill) => fill.type === 'SOLID')) paintable.fills = [color];
    if (Array.isArray(paintable.strokes) && paintable.strokes.some((stroke) => stroke.type === 'SOLID')) paintable.strokes = [color];
  }
}

function textNode(
  characters: string,
  fontName: FontName,
  size: number,
  fill: SolidPaint,
): TextNode {
  const node = figma.createText();
  node.fontName = fontName;
  node.characters = characters;
  node.fontSize = size;
  node.lineHeight = { unit: 'PERCENT', value: 140 };
  node.fills = [fill];
  return node;
}

function selectChevron(tokens: ComponentTokenResult, _font: FontName): SceneNode {
  const icon = resolveIcon('chevron', 16);
  if (icon) {
    icon.name = 'Chevron';
    bindSceneColor(icon, paint(tokens, 'select/icon/default'));
    return icon;
  }
  const fallback = figma.createFrame();
  fallback.resize(16, 16);
  fallback.fills = [];
  fallback.visible = false;
  fallback.name = 'Unresolved icon / chevron';
  fallback.setPluginData('icon-request', 'chevron');
  return fallback;
}

function semanticIcon(tokens: ComponentTokenResult, _font: FontName, request: string, size: number, tokenName: string, _fallbackGlyph: string): SceneNode {
  const icon = resolveIcon(request, size);
  if (icon) {
    icon.name = 'Icon';
    bindSceneColor(icon, paint(tokens, tokenName));
    return icon;
  }
  const fallback = figma.createFrame();
  fallback.resize(size, size);
  fallback.fills = [];
  fallback.visible = false;
  fallback.name = `Unresolved icon / ${request}`;
  fallback.setPluginData('icon-request', request);
  return fallback;
}

function iconHitTarget(icon: SceneNode, name: string): FrameNode {
  const target = figma.createFrame();
  target.name = name;
  target.layoutMode = 'HORIZONTAL';
  target.primaryAxisSizingMode = 'FIXED';
  target.counterAxisSizingMode = 'FIXED';
  target.primaryAxisAlignItems = 'CENTER';
  target.counterAxisAlignItems = 'CENTER';
  target.resize(44, 44);
  target.fills = [];
  target.appendChild(icon);
  sizeIconTarget(target);
  return target;
}

function overrideInstanceLabel(instance: InstanceNode | undefined, characters: string): void {
  if (!instance) return;
  const label = instance.findOne((node) => node.type === 'TEXT' && node.name === 'Label');
  if (label?.type === 'TEXT') label.characters = characters;
}

function variantValue(component: ComponentNode, property: string): string | undefined {
  const pair = component.name.split(',').find(part => part.includes('=') && part.split('=')[0].trim() === property);
  return pair?.slice(pair.indexOf('=') + 1).trim() || undefined;
}

function normalizeStyleKey(value: string): string {
  return value.toLowerCase().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
}

async function connectGeneratedStyles(page: PageNode, onlySets?: ReadonlySet<string>): Promise<number> {
  const textStyles = new Map(
    (await figma.getLocalTextStylesAsync()).map((style) => [normalizeStyleKey(style.name), style]),
  );
  const effectStyles = new Map(
    (await figma.getLocalEffectStylesAsync()).map((style) => [style.name, style]),
  );
  const components = page
    .findAll(
      (node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER,
    )
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');
  let bindingCount = 0;

  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    if (onlySets && !onlySets.has(setName)) continue;
    const size = variantValue(component, 'Size');
    const texts = component
      .findAll((node) => node.type === 'TEXT')
      .filter((node): node is TextNode => node.type === 'TEXT' && !isInsideInstance(node));

    for (const text of texts) {
      let styleName: string | undefined;
      if (setName === 'Button') {
        styleName = size === 'Small'
          ? 'DD / Body/Small/Medium'
          : size === 'Large'
            ? 'DD / Body/Large/Medium'
            : 'DD / Label/Medium';
      } else if (setName === 'Input' || setName === 'Select' || setName === 'Textarea') {
        styleName = text.name === 'Label'
          ? 'DD / Label/Medium'
          : size === 'Small'
            ? 'DD / Body/Small/Regular'
            : size === 'Large'
              ? 'DD / Body/Large/Regular'
              : 'DD / Body/Medium/Regular';
      } else if (setName === 'Card') {
        styleName = text.name === 'Title' || text.characters === 'Card title'
          ? 'DD / Heading/H5'
          : 'DD / Body/Medium/Regular';
      } else if (setName === 'Dialog') {
        styleName = text.name === 'Title' || text.characters === 'Dialog title'
          ? 'DD / Heading/H4'
          : 'DD / Body/Medium/Regular';
      } else if (['Checkbox', 'Radio', 'Switch'].includes(setName)) {
        styleName = 'DD / Body/Medium/Regular';
      } else if (setName === 'Alert') {
        styleName = text.name === 'Title' ? 'DD / Body/Medium/Medium' : 'DD / Body/Small/Regular';
      } else if (setName === 'Badge') {
        styleName = size === 'Small' ? 'DD / Caption/Regular' : 'DD / Label/Medium';
      } else if (setName === 'Tooltip') {
        styleName = 'DD / Body/Small/Regular';
      } else if (setName === 'Tab Item' || setName === 'Tabs') {
        styleName = size === 'Small' ? 'DD / Body/Small/Medium' : 'DD / Label/Medium';
      } else if (setName === 'Menu Item' || setName === 'Sidebar Item') {
        styleName = text.name === 'Shortcut' ? 'DD / Caption/Regular' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Dropdown Menu') {
        styleName = text.name === 'Title' ? 'DD / Label/Medium' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Breadcrumb') {
        styleName = 'DD / Body/Small/Regular';
      } else if (setName === 'Pagination') {
        styleName = 'DD / Label/Medium';
      } else if (setName === 'Avatar') {
        styleName = size === 'XS' || size === 'Small' ? 'DD / Caption/Regular' : 'DD / Label/Medium';
      } else if (setName === 'Tag') {
        styleName = size === 'Small' ? 'DD / Caption/Regular' : 'DD / Label/Medium';
      } else if (setName === 'Accordion' || setName === 'List Item') {
        styleName = text.name === 'Title' ? 'DD / Body/Medium/Medium' : 'DD / Body/Small/Regular';
      } else if (setName === 'Stat Card') {
        styleName = text.name === 'Value' ? 'DD / Heading/H4' : text.name === 'Label' ? 'DD / Label/Medium' : 'DD / Body/Small/Medium';
      } else if (setName === 'Table Cell') {
        styleName = variantValue(component, 'Type') === 'Header' ? 'DD / Label/Medium' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Toast') {
        styleName = text.name === 'Title' ? 'DD / Body/Medium/Medium' : text.name === 'Body' ? 'DD / Body/Small/Regular' : 'DD / Label/Medium';
      } else if (setName === 'Popover') {
        styleName = text.name === 'Title' ? 'DD / Body/Medium/Medium' : 'DD / Body/Small/Regular';
      } else if (setName === 'Drawer' || setName === 'Bottom Sheet') {
        styleName = text.name === 'Title' ? 'DD / Heading/H4' : text.name === 'Action' ? 'DD / Label/Medium' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Empty State') {
        styleName = text.name === 'Title' ? 'DD / Heading/H4' : text.name === 'Action' ? 'DD / Label/Medium' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Combobox' || setName === 'Multi-select' || setName === 'File Upload') {
        styleName = text.name === 'Title' ? 'DD / Body/Medium/Medium' : 'DD / Body/Small/Regular';
      } else if (setName === 'Progress' || setName === 'Spinner' || setName === 'Date Picker Day') {
        styleName = 'DD / Label/Medium';
      } else if (setName === 'Form Field') {
        styleName = text.name === 'Label' ? 'DD / Label/Medium' : 'DD / Body/Small/Regular';
      } else if (setName === 'Data Table') {
        styleName = 'DD / Body/Medium/Regular';
      } else if (setName === 'Modal') {
        styleName = text.name === 'Title' ? 'DD / Heading/H4' : text.name === 'Action' ? 'DD / Label/Medium' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Command Palette') {
        styleName = text.name === 'Title' ? 'DD / Label/Medium' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Stepper') {
        styleName = text.name === 'Title' ? 'DD / Label/Medium' : 'DD / Body/Small/Regular';
      } else if (setName === 'Notification Item') {
        styleName = text.name === 'Title' ? 'DD / Body/Medium/Medium' : text.name === 'Action' ? 'DD / Label/Medium' : 'DD / Body/Small/Regular';
      } else if (setName === 'Site Header' || setName === 'Navigation Link' || setName === 'Pricing Card' || setName === 'Contact Form') {
        styleName = text.name === 'Price' ? 'DD / Heading/H3' : text.name === 'Brand' || text.name === 'Title'
          ? 'DD / Body/Large/Medium' : 'DD / Body/Medium/Regular';
      } else if (setName === 'Dashboard Template') {
        styleName = text.name === 'Page title'
          ? 'DD / Heading/H2'
          : text.name === 'Product name'
            ? 'DD / Heading/H5'
            : text.name === 'Workspace name'
              ? 'DD / Label/Medium'
              : 'DD / Body/Medium/Regular';
      }

      if (!styleName) continue;
      const style = textStyles.get(normalizeStyleKey(styleName));
      if (!style) throw new Error(`Missing generated text style ${styleName} for ${setName}`);
      await text.setTextStyleIdAsync(style.id);
      text.setPluginData('dd-intended-text-style', style.id);
      if (text.textStyleId !== style.id) {
        throw new Error(`Could not connect ${setName}/${text.name} to ${style.name}`);
      }
      text.setPluginData('decision-den-text-style', style.name);
      bindingCount += 1;
    }

    const effectName = expectedEffectStyle(component, setName);
    const effect = effectName ? effectStyles.get(effectName) : undefined;
    if (effect) await component.setEffectStyleIdAsync(effect.id);
  }
  page.setPluginData('text-style-binding-count', String(bindingCount));
  return bindingCount;
}

async function refreshMatchedIcons(page: PageNode): Promise<void> {
  const icons = page.findAll((node) => node.type === 'INSTANCE' && Boolean(node.getPluginData('icon-request')))
    .filter((node): node is InstanceNode => node.type === 'INSTANCE' && !isInsideInstance(node));
  for (const icon of icons) {
    let parent: BaseNode | null = icon.parent;
    while (parent && parent.type !== 'COMPONENT' && parent.type !== 'PAGE') parent = parent.parent;
    if (parent?.type !== 'COMPONENT' || parent.getPluginData('owner') !== LIBRARY_MARKER) continue;
    const replacement = resolveIcon(icon.getPluginData('icon-request'), Number(icon.getPluginData('icon-slot-size')) || Math.round(Math.max(icon.width, icon.height)));
    if (!replacement) continue;
    try {
      const main = await replacement.getMainComponentAsync();
      if (main && main.id !== icon.getPluginData('icon-source-component-id')) {
        icon.swapComponent(main);
        icon.resize(replacement.width, replacement.height);
        icon.setPluginData('icon-source-component-id', main.id);
      }
    } finally { replacement.remove(); }
  }
}

function reconnectExistingIcons(page: PageNode, tokens: ComponentTokenResult, onlySets?: ReadonlySet<string>): void {
  const components = page
    .findAll((node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');
  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    if (onlySets && !onlySets.has(setName)) continue;
    const request = setName === 'Sidebar Item' ? 'navigation' : setName === 'List Item' ? 'list' : undefined;
    if (!request) continue;
    const current = component.findOne((node) => node.name === 'Icon');
    if (!current || current.type === 'INSTANCE' || current.getPluginData('aligned-icon-slot') || !current.parent || !('children' in current.parent)) continue;
    const replacement = resolveIcon(request, Math.round(Math.min(current.width, current.height)));
    if (!replacement) continue;
    replacement.name = 'Icon';
    const token = setName === 'List Item' ? 'list-item/icon/default'
      : variantValue(component, 'State') === 'Active' ? 'sidebar-item/icon/active' : 'sidebar-item/icon/default';
    bindSceneColor(replacement, paint(tokens, token));
    const parent = current.parent;
    const index = parent.children.indexOf(current);
    parent.insertChild(index, replacement);
    current.remove();
  }

  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    if (onlySets && !onlySets.has(setName)) continue;
    let current: SceneNode | null = null;
    let request: string | undefined;
    if (setName === 'Checkbox' && variantValue(component, 'Selected') === 'True') {
      current = component.findOne((node) => node.name === 'Selection');
      request = 'check';
    } else if (setName === 'Avatar' && variantValue(component, 'Type') === 'Icon') {
      current = component.findOne((node) => node.name === 'Label');
      request = 'user';
    } else if (setName === 'Empty State') {
      current = component.findOne((node) => node.name === 'Illustration');
      const tone = variantValue(component, 'Tone');
      request = tone === 'Search' ? 'search' : tone === 'Error' ? 'error' : tone === 'First-use' ? 'plus' : 'empty';
    }
    if (!request || !current || current.type === 'INSTANCE' || !current.parent || !('children' in current.parent)) continue;
    const replacement = resolveIcon(request, Math.round(Math.min(current.width, current.height)));
    if (!replacement) continue;
    replacement.name = current.name;
    const token = setName === 'Checkbox' ? 'checkbox/icon/selected' : setName === 'Avatar' ? 'avatar/content/default'
      : 'empty-state/' + (variantValue(component, 'Tone') ?? 'Neutral').toLowerCase() + '/icon';
    bindSceneColor(replacement, paint(tokens, token));
    const parent = current.parent;
    const index = parent.children.indexOf(current);
    parent.insertChild(index, replacement);
    current.remove();
  }
}

function replaceLegacySymbol(
  component: ComponentNode,
  tokens: ComponentTokenResult,
  layerNames: string[],
  request: string,
  tokenName: string,
  size: number,
): void {
  const current = component.findOne((node) =>
    node.getPluginData('icon-request') === request || layerNames.includes(node.name));
  if (!current || current.type === 'INSTANCE' || current.getPluginData('aligned-icon-slot') || !current.parent || !('children' in current.parent)) return;
  const replacement = resolveIcon(request, size);
  if (!replacement) {
    current.name = `Unresolved icon / ${request}`;
    current.setPluginData('icon-request', request);
    current.visible = false;
    return;
  }
  const parent = current.parent;
  const index = parent.children.indexOf(current);
  replacement.name = layerNames[0] ?? `Icon / ${request}`;
  replacement.setPluginData('icon-request', request);
  bindSceneColor(replacement, paint(tokens, tokenName));
  parent.insertChild(index, replacement);
  current.remove();
}

function upgradeLegacySymbolIcons(page: PageNode, tokens: ComponentTokenResult): void {
  const components = page
    .findAll((node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');
  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    const state = variantValue(component, 'State');
    const tone = variantValue(component, 'Tone');
    if (setName === 'Button') {
      const type = (variantValue(component, 'Type') ?? 'Primary').toLowerCase();
      const content = buttonContentState(type, state);
      const size = variantValue(component, 'Size') === 'Small' ? 14 : variantValue(component, 'Size') === 'Large' ? 18 : 16;
      replaceLegacySymbol(component, tokens, ['Leading icon'], 'plus', `button/${type}/content/${content}`, size);
      replaceLegacySymbol(component, tokens, ['Trailing icon'], 'chevron-right', `button/${type}/content/${content}`, size);
    } else if (setName === 'Select') {
      replaceLegacySymbol(component, tokens, ['Chevron'], 'chevron', 'select/icon/default', 16);
    } else if (setName === 'Checkbox' && variantValue(component, 'Selected') === 'True') {
      replaceLegacySymbol(component, tokens, ['Selection'], 'check', 'checkbox/icon/selected', 14);
    } else if (setName === 'Alert') {
      const status = (variantValue(component, 'Status') ?? 'Info').toLowerCase();
      replaceLegacySymbol(component, tokens, ['Status icon'], status, `alert/${status}/icon`, 20);
    } else if (setName === 'Breadcrumb') {
      replaceLegacySymbol(component, tokens, ['Separator'], 'chevron-right', 'breadcrumb/icon/separator', 14);
    } else if (setName === 'Pagination') {
      const type = variantValue(component, 'Type');
      const content = state === 'Selected' ? 'selected' : state === 'Disabled' ? 'disabled' : 'default';
      if (type === 'Previous') replaceLegacySymbol(component, tokens, ['Icon'], 'chevron-left', `pagination/content/${content}`, 16);
      if (type === 'Next') replaceLegacySymbol(component, tokens, ['Icon'], 'chevron-right', `pagination/content/${content}`, 16);
    } else if (setName === 'Sidebar Item') {
      replaceLegacySymbol(component, tokens, ['Icon'], 'navigation', `sidebar-item/icon/${state === 'Active' ? 'active' : 'default'}`, 18);
    } else if (setName === 'Avatar' && variantValue(component, 'Type') === 'Icon') {
      const size = variantValue(component, 'Size') === 'XS' ? 12 : variantValue(component, 'Size') === 'Small' ? 16 : variantValue(component, 'Size') === 'Large' ? 24 : variantValue(component, 'Size') === 'XL' ? 32 : 20;
      replaceLegacySymbol(component, tokens, ['Avatar icon', 'Label'], 'user', 'avatar/content/default', size);
    } else if (setName === 'Tag' && variantValue(component, 'Removable') === 'True') {
      const contentToken = state === 'Disabled'
        ? 'tag/disabled/content'
        : `tag/${(tone ?? 'Neutral').toLowerCase()}/content`;
      replaceLegacySymbol(component, tokens, ['Remove'], 'close', contentToken, 14);
    } else if (setName === 'Accordion') {
      replaceLegacySymbol(component, tokens, ['Chevron'], variantValue(component, 'Expanded') === 'True' ? 'chevron' : 'chevron-right', state === 'Disabled' ? 'accordion/content/disabled' : 'accordion/content/default', 16);
    } else if (setName === 'List Item') {
      replaceLegacySymbol(component, tokens, ['Icon'], 'list', 'list-item/icon/default', 20);
      replaceLegacySymbol(component, tokens, ['Trailing icon'], 'chevron-right', 'list-item/icon/default', 16);
    } else if (setName === 'Stat Card' && tone !== 'Neutral') {
      replaceLegacySymbol(component, tokens, ['Trend icon'], tone === 'Negative' ? 'trend-down' : 'trend-up', `stat-card/trend/${(tone ?? 'Info').toLowerCase()}`, 14);
    } else if (setName === 'Table Cell') {
      const type = variantValue(component, 'Type');
      if (type === 'Header') replaceLegacySymbol(component, tokens, ['Sort icon'], 'sort', 'table-cell/content/header', 14);
      if (type === 'Action') replaceLegacySymbol(component, tokens, ['More actions'], 'more', 'table-cell/content/body', 18);
    } else if (setName === 'Toast') {
      const key = (tone ?? 'Neutral').toLowerCase();
      replaceLegacySymbol(component, tokens, ['Status icon'], key === 'neutral' ? 'info' : key, `toast/${key}/icon`, 20);
      replaceLegacySymbol(component, tokens, ['Dismiss'], 'close', 'toast/dismiss/default', 16);
    } else if (setName === 'Bottom Sheet') {
      replaceLegacySymbol(component, tokens, ['Close'], 'close', 'bottom-sheet/content/body', 20);
    } else if (setName === 'Drawer') {
      replaceLegacySymbol(component, tokens, ['Close'], 'close', 'drawer/icon/default', 20);
    } else if (setName === 'Empty State') {
      const emptyTone = tone ?? 'Neutral';
      const request = emptyTone === 'Search' ? 'search' : emptyTone === 'Error' ? 'error' : emptyTone === 'First-use' ? 'plus' : 'empty';
      replaceLegacySymbol(component, tokens, ['Illustration'], request, `empty-state/${emptyTone.toLowerCase()}/icon`, variantValue(component, 'Layout') === 'Compact' ? 48 : 72);
    } else if (setName === 'Combobox' || setName === 'Multi-select') {
      const family = setName === 'Combobox' ? 'combobox' : 'multi-select';
      const content = variantValue(component, 'Content');
      const contentToken = state === 'Disabled' ? 'disabled' : content === 'Empty' ? 'placeholder' : 'value';
      const request = content === 'Loading' ? 'spinner' : family === 'combobox' ? 'search' : 'chevron';
      replaceLegacySymbol(component, tokens, ['Loading indicator', 'Search icon', 'Chevron'], request, `${family}/content/${contentToken}`, 16);
      if (family === 'multi-select' && content === 'Selected') replaceLegacySymbol(component, tokens, ['Remove'], 'close', 'multi-select/tag/content', 12);
    } else if (setName === 'File Upload') {
      const request = state === 'Success' ? 'success' : state === 'Error' ? 'error' : state === 'Uploading' ? 'spinner' : 'upload';
      replaceLegacySymbol(component, tokens, ['Upload icon', 'Uploading indicator'], request, `file-upload/content/${state === 'Disabled' ? 'disabled' : 'primary'}`, variantValue(component, 'Layout') === 'Compact' ? 24 : 32);
    } else if (setName === 'Card') {
      replaceLegacySymbol(component, tokens, ['More actions'], 'more', 'card/icon/default', 18);
    } else if (setName === 'Dialog') {
      replaceLegacySymbol(component, tokens, ['Close'], 'close', 'dialog/icon/default', 20);
    } else if (setName === 'Menu Item') {
      const destructive = state === 'Destructive';
      replaceLegacySymbol(component, tokens, ['Leading icon'], destructive ? 'trash' : 'edit', `menu-item/content/${destructive ? 'destructive' : state === 'Disabled' ? 'disabled' : 'default'}`, 16);
      if (state === 'Selected') replaceLegacySymbol(component, tokens, ['Selected indicator'], 'check', 'menu-item/content/default', 16);
    } else if ((setName === 'Input' || setName === 'Textarea') && state === 'Error') {
      replaceLegacySymbol(component, tokens, ['State icon'], 'error', `${setName.toLowerCase()}/icon/error`, 16);
    } else if (setName === 'Stepper') {
      const currentStep = Number(variantValue(component, 'Current'));
      const errorStatus = variantValue(component, 'Status') === 'Error';
      const items = component.children.filter((node): node is FrameNode => node.type === 'FRAME');
      items.forEach((item, index) => {
        const step = index + 1;
        const indicatorState = errorStatus && step === currentStep ? 'error' : step < currentStep ? 'complete' : undefined;
        if (!indicatorState) return;
        const indicator = item.children.find((node): node is FrameNode => node.type === 'FRAME');
        const current = indicator?.findOne((node) => node.name === 'Indicator content' || node.type === 'TEXT');
        if (!indicator || !current || current.type === 'INSTANCE' || current.getPluginData('aligned-icon-slot')) return;
        const request = indicatorState === 'complete' ? 'check' : 'error';
        const replacement = resolveIcon(request, 12);
        if (!replacement) {
          current.name = `Unresolved icon / ${request}`;
          current.setPluginData('icon-request', request);
          current.visible = false;
          return;
        }
        const childIndex = indicator.children.indexOf(current);
        replacement.name = 'Indicator content';
        bindSceneColor(replacement, paint(tokens, `stepper/indicator-content/${indicatorState}`));
        indicator.insertChild(childIndex, replacement);
        current.remove();
      });
    } else if (setName === 'Notification Item') {
      const key = (tone ?? 'Neutral').toLowerCase();
      replaceLegacySymbol(component, tokens, ['Icon'], key === 'neutral' ? 'info' : key, `notification-item/icon/${key}`, 20);
    } else if (setName === 'Data Table' && (state === 'Empty' || state === 'Error')) {
      replaceLegacySymbol(component, tokens, ['Icon'], state === 'Error' ? 'error' : 'empty', state === 'Error' ? 'data-table/icon/error' : 'data-table/icon/default', 28);
    } else if (setName === 'Modal') {
      const type = variantValue(component, 'Type');
      const request = type === 'Destructive' ? 'trash' : type === 'Information' ? 'info' : type === 'Form' ? 'edit' : 'success';
      replaceLegacySymbol(component, tokens, ['Type icon'], request, type === 'Destructive' ? 'modal/icon/destructive' : 'modal/icon/default', 24);
    } else if (setName === 'Progress' && (state === 'Success' || state === 'Error')) {
      replaceLegacySymbol(component, tokens, ['Status'], state === 'Success' ? 'success' : 'error', `progress/value/${state.toLowerCase()}`, variantValue(component, 'Size') === 'Small' ? 12 : 16);
    }
  }
}

function buttonContentState(family: string, state?: string): string {
  if (state === 'Disabled') return 'disabled';
  if (family !== 'outline' && (state === 'Hover' || state === 'Pressed')) return state.toLowerCase();
  return 'default';
}

function refreshButtonContrast(page: PageNode, tokens: ComponentTokenResult): void {
  const buttons = page.findAll(node => node.type === 'COMPONENT'
    && node.parent?.type === 'COMPONENT_SET' && node.parent.name === 'Button'
    && (node.getPluginData('owner') === LIBRARY_MARKER || node.parent.getPluginData('owner') === LIBRARY_MARKER));
  for (const button of buttons) {
    if (button.type !== 'COMPONENT') continue;
    const family = variantValue(button, 'Type')?.toLowerCase();
    if (!family) continue;
    const state = buttonContentState(family, variantValue(button, 'State'));
    if (family === 'outline' && state !== 'disabled') continue;
    const previous = tokens.variables.get(`button/${family}/content/default`);
    const next = `button/${family}/content/${state}`;
    if (!previous || !tokens.variables.has(next)) continue;
    const container = `button/${family}/container/${state}`;
    const background = tokens.variables.get(container);
    if (background) button.fills = [paint(tokens, container)];
    for (const part of button.children) {
      if (!['Label', 'Leading icon', 'Trailing icon'].includes(part.name)) continue;
      if (part.type === 'TEXT' && part.name === 'Label') {
        // Repair older variants whose label paint lost its variable binding.
        const fill = paint(tokens, next);
        part.fills = [fill];
        if (part.characters.length) part.setRangeFills(0, part.characters.length, [fill]);
        const foreground = variable(tokens, next);
        const visibleFill = background?.resolveForConsumer(button).value;
        const visibleText = foreground.resolveForConsumer(part).value;
        if (state !== 'disabled' && typeof visibleFill === 'object' && 'r' in visibleFill
          && typeof visibleText === 'object' && 'r' in visibleText
          && rgbContrast(visibleText, visibleFill) < 4.5) {
          throw new Error(`Button contrast could not be applied to ${button.name}. Check the component and label variable modes in Figma.`);
        }
        continue;
      }
      const nodes = [part, ...('findAll' in part ? part.findAll(() => true) : [])];
      for (const node of nodes) {
        const paintable = node as SceneNode & Partial<{ fills: readonly Paint[]; strokes: readonly Paint[] }>;
        for (const property of ['fills', 'strokes'] as const) {
          const paints = paintable[property];
          if (!Array.isArray(paints) || !paints.some(item => item.type === 'SOLID' && item.boundVariables?.color?.id === previous.id)) continue;
          paintable[property] = paints.map(item => item.type === 'SOLID' && item.boundVariables?.color?.id === previous.id
            ? figma.variables.setBoundVariableForPaint({ ...item, color: tokens.fallbackColors.get(next) ?? item.color }, 'color', variable(tokens, next)) : item);
        }
      }
    }
  }
}

function moveIntoSlot(slot: FrameNode | SlotNode, nodes: SceneNode[]): void {
  for (const node of nodes) {
    if (!node.removed && node.parent !== slot) slot.appendChild(node);
  }
}

// Keep the surrounding header/footer and its styling outside replaceable content.
function addContentSlot(component: ComponentNode, parent: ComponentNode | FrameNode | SlotNode, name: string, children: SceneNode[], horizontal = false, visible = true): void {
  const existing = parent.children.find((node) => (node.type === 'FRAME' || node.type === 'SLOT') && node.getPluginData('decision-den-slot') === name);
  if (existing) return; // Preserve inserted content on repeat generation.
  const slot = figma.createFrame();
  slot.name = `${name} slot`;
  slot.layoutMode = horizontal ? 'HORIZONTAL' : 'VERTICAL';
  slot.fills = [];
  slot.itemSpacing = horizontal ? 12 : 8;
  const index = children.length ? parent.children.indexOf(children[0]) : parent.children.length;
  parent.insertChild(Math.max(0, index), slot);
  slot.layoutSizingHorizontal = name === 'Illustration' ? 'HUG' : 'FILL';
  slot.layoutSizingVertical = 'HUG';
  slot.visible = visible;
  if (horizontal) { slot.layoutWrap = 'WRAP'; slot.counterAxisSpacing = 8; }
  moveIntoSlot(slot, children);
  exposeNativeSlot(component, slot, name, {
    stretchChildOnInsert: !horizontal && name !== 'Illustration',
    displayEmptyByDefault: name === 'Content', minChildren: 0,
    maxChildren: name === 'Illustration' ? 1 : null,
  });
}

const ADDITIONAL_SLOT_SETS = new Set(['Dialog', 'Drawer', 'Bottom Sheet', 'Popover', 'Accordion', 'Empty State']);

async function connectButtonControls(component: ComponentNode) {
  for (const name of ['Leading icon','Trailing icon']) {
    const layer = component.children.find(child => child.name === name);
    if (!layer) continue;
    if (!layer.componentPropertyReferences?.visible) {
      const key = booleanProperty(component, name);
      if (key) setComponentReferences(layer, { ...(layer.componentPropertyReferences ?? {}), visible: key });
    }
    await exposeInstanceSwap(component, layer, name + ' swap');
  }
  component.setPluginData('button-controls-version','1');
}

export async function upgradeComponentSlots(page: PageNode, additionalOnly = false): Promise<void> {
  const components = page
    .findAll((node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');

  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    if (additionalOnly && !ADDITIONAL_SLOT_SETS.has(setName)) continue;
    if (expectedSlots(setName).length && ownedSlots(component).length) {
      if (OVERLAY_SPECIMEN_SETS.has(setName)) component.setPluginData('overlay-sample-version', '1');
      migrateModalControl(component);
      continue;
    }
    if (setName === 'Button') {
      await connectButtonControls(component);
    } else if (setName === 'Input' || setName === 'Select') {
      const state = variantValue(component, 'State') ?? 'Default';
      const field = component.findOne((node) => node.name === 'Field');
      if (field?.type !== 'FRAME') continue;
      await exposeInstanceSwap(component, field.findOne((node) => node.name === 'Leading accessory'), 'Leading accessory swap');
      await exposeInstanceSwap(
        component,
        field.findOne((node) => node.name === 'Trailing accessory' || node.name === 'Chevron' || node.name === 'State icon'),
        `Trailing accessory / ${state === 'Error' ? 'Error' : 'Default'}`,
      );
    } else if (setName === 'Card') {
      const body = component.children.find((node) => node.name === 'Body');
      const action = component.children.find((node) => node.name === 'Card action');
      const header = component.children.find((node) => node.name === 'Header');
      const mediaSlot = slotFrame(component, 'Media', header ? component.children.indexOf(header) + 1 : 0);
      mediaSlot.layoutMode = 'VERTICAL';
      exposeNativeSlot(component, mediaSlot, 'Media', {
        stretchChildOnInsert: true, displayEmptyByDefault: false, minChildren: 0, maxChildren: 1,
      });
      const contentSlot = slotFrame(component, 'Content', body ? component.children.indexOf(body) : undefined);
      contentSlot.layoutMode = 'VERTICAL';
      contentSlot.itemSpacing = 8;
      if (body) moveIntoSlot(contentSlot, [body]);
      exposeNativeSlot(component, contentSlot, 'Content', {
        stretchChildOnInsert: true, displayEmptyByDefault: true, minChildren: 0, maxChildren: null,
      });
      const actionsSlot = slotFrame(component, 'Actions');
      actionsSlot.layoutMode = 'HORIZONTAL';
      actionsSlot.itemSpacing = 8;
      if (action) moveIntoSlot(actionsSlot, [action]);
      exposeNativeSlot(component, actionsSlot, 'Actions', {
        stretchChildOnInsert: false, displayEmptyByDefault: false, minChildren: 0, maxChildren: null,
      });
      await exposeInstanceSwap(
        component,
        header?.type === 'FRAME' ? header.findOne((node) => node.name === 'More actions') : undefined,
        'Header action swap',
      );
    } else if (setName === 'Alert') {
      const status = variantValue(component, 'Status') ?? 'Info';
      const content = component.children.find((node) => node.name === 'Content');
      if (content?.type === 'FRAME') {
        exposeNativeSlot(component, content, 'Content', {
          stretchChildOnInsert: true, displayEmptyByDefault: true, minChildren: 0, maxChildren: null,
        });
      }
      const actionSlot = slotFrame(component, 'Action');
      actionSlot.layoutMode = 'HORIZONTAL';
      exposeNativeSlot(component, actionSlot, 'Action', {
        stretchChildOnInsert: false, displayEmptyByDefault: false, minChildren: 0, maxChildren: 1,
      });
      await exposeInstanceSwap(component, component.findOne((node) => node.name === 'Status icon'), `Status icon / ${status}`);
    } else if (setName === 'Modal') {
      const type = variantValue(component, 'Type') ?? 'Information';
      const icon = component.children.find((node) => node.name === 'Type icon');
      const title = component.children.find((node) => node.name === 'Title');
      const body = component.children.find((node) => node.name === 'Body');
      const formField = type === 'Form' ? generatedFormControl(component) : undefined;
      const actions = component.children.find((node) => node.name === 'Actions');
      const contentSlot = slotFrame(component, 'Content', body ? component.children.indexOf(body) : undefined);
      contentSlot.layoutMode = 'VERTICAL';
      contentSlot.itemSpacing = 12;
      moveIntoSlot(contentSlot, [body, formField].filter((node): node is SceneNode => Boolean(node)));
      exposeNativeSlot(component, contentSlot, 'Content', {
        stretchChildOnInsert: true, displayEmptyByDefault: true, minChildren: 0, maxChildren: null,
      });
      if (actions?.type === 'FRAME') {
        exposeNativeSlot(component, actions, 'Actions', {
          stretchChildOnInsert: false, displayEmptyByDefault: true, minChildren: 1, maxChildren: null,
        });
      }
      await exposeInstanceSwap(component, icon, `Type icon / ${type}`);
      if (icon && title) {
        component.insertChild(0, icon);
        component.insertChild(1, title);
      }
    } else if (setName === 'Dialog') {
      const body = component.children.find((node) => node.name === 'Body');
      addContentSlot(component, component, 'Content', body ? [body] : []);
      const actions = component.children.find((node) => node.name === 'Actions');
      if (actions?.type === 'FRAME') addContentSlot(component, actions, 'Actions', [...actions.children], true);
    } else if (setName === 'Drawer' || setName === 'Bottom Sheet') {
      const content = component.children.find((node) => node.name === 'Body' || node.name === 'Content' || node.name === 'Content slot');
      if (content?.type === 'FRAME' || content?.type === 'SLOT') {
        exposeNativeSlot(component, content, 'Content', {
          stretchChildOnInsert: true, displayEmptyByDefault: true, minChildren: 0, maxChildren: null,
        });
      }
      const footer = component.children.find((node) => node.name === 'Footer');
      if (footer?.type === 'FRAME') addContentSlot(component, footer, 'Actions', [...footer.children], true);
    } else if (setName === 'Popover') {
      const panel = component.children.find((node) => node.name === 'Popover panel');
      if (panel?.type === 'FRAME') {
        const body = panel.children.find((node) => node.name === 'Body');
        addContentSlot(component, panel, 'Content', body ? [body] : []);
        addContentSlot(component, panel, 'Actions', [], true);
      }
    } else if (setName === 'Accordion') {
      const body = component.children.find((node) => node.name === 'Body');
      addContentSlot(component, component, 'Content', body ? [body] : [], false, variantValue(component, 'Expanded') === 'True');
    } else if (setName === 'Empty State') {
      const illustration = component.children.find((node) => node.name === 'Illustration');
      const action = component.children.find((node) => node.name === 'Primary action');
      addContentSlot(component, component, 'Illustration', illustration ? [illustration] : []);
      addContentSlot(component, component, 'Actions', action ? [action] : [], true);
    } else if (setName === 'Notification Item') {
      const tone = variantValue(component, 'Tone') ?? 'Neutral';
      const icon = component.children[0];
      const content = component.children.find((node) => node.name === 'Content');
      if (content?.type === 'FRAME') {
        const action = content.children.find((node) => node.name === 'Action');
        const contentSlot = content;
        exposeNativeSlot(component, contentSlot, 'Content', {
          stretchChildOnInsert: true, displayEmptyByDefault: true, minChildren: 0, maxChildren: null,
        });
        const actionSlot = slotFrame(component, 'Action');
        actionSlot.layoutMode = 'HORIZONTAL';
        if (action) moveIntoSlot(actionSlot, [action]);
        exposeNativeSlot(component, actionSlot, 'Action', {
          stretchChildOnInsert: false, displayEmptyByDefault: false, minChildren: 0, maxChildren: 1,
        });
      }
      await exposeInstanceSwap(component, icon, `Status icon / ${tone}`);
    }
  }
}

const FIXED_HEIGHT_COMPONENT_SETS = new Set([
  'Avatar',
  'Drawer',
  'Bottom Sheet',
  'Skeleton',
  'Progress',
  'Spinner',
]);

function refreshComponentSetLayouts(page: PageNode, setNames: ReadonlySet<string>): void {
  for (const set of page.findAll((node) => node.type === 'COMPONENT_SET')) {
    if (set.type !== 'COMPONENT_SET' || !setNames.has(set.name)) continue;
    const x = set.x;
    const y = set.y;
    const description = set.description;
    configureSet(set, set.name);
    set.description = description;
    set.x = x;
    set.y = y;
    if (set.name === 'Button') arrangeButtonVariants(set);
  }
}

function reconcileVerticalHug(page: PageNode, onlySets?: ReadonlySet<string>): void {
  const components = page
    .findAll((node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');

  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    if (onlySets && !onlySets.has(setName)) continue;
    const nodes: Array<ComponentNode | FrameNode | SlotNode> = [
      component,
      ...component
        .findAll((node) => node.type === 'FRAME' || node.type === 'SLOT')
        .filter((node): node is FrameNode | SlotNode => node.type === 'FRAME' || node.type === 'SLOT'),
    ];

    for (const node of nodes) {
      if (isInsideInstance(node)) continue;
      if (node.getPluginData('aligned-icon-slot')) continue;
      if (node.layoutMode === 'NONE') continue;
      const isFixedComponentRoot = node === component && FIXED_HEIGHT_COMPONENT_SETS.has(setName) && setName !== 'Skeleton';
      const isStepperMarker = setName === 'Stepper' && node.name === 'Step marker';
      if (isFixedComponentRoot || isStepperMarker) continue;

      // resize() and slot conversion can leave the legacy axis flags out of sync
      // with the actual child sizing. The unified sizing property forces a fresh
      // Figma layout pass for frames, components, and native slots alike.
      node.layoutSizingVertical = 'HUG';
      if (node === component) node.clipsContent = false;
    }
  }
}

const ALIGNMENT_FAMILIES = new Set(['List Item', 'Data Table']);

function alignGeneratedComponents(page: PageNode): void {
  const components = page.findAll(node => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER);
  for (const component of components) {
    if (component.type !== 'COMPONENT' || component.parent?.type !== 'COMPONENT_SET') continue;
    const family = component.parent.name;
    for (const icon of component.findAll(node => node.type === 'INSTANCE' && Boolean(node.getPluginData('icon-request')))) {
      if (icon.type !== 'INSTANCE' || isInsideInstance(icon)) continue;
      const host = icon.parent;
      if (!host || !('layoutMode' in host) || !('insertChild' in host) || host.getPluginData('aligned-icon-slot')) continue;
      if (host.layoutMode === 'NONE') {
        if (host.name === 'Indicator' && icon.name === 'Selection') {
          icon.x = (host.width - icon.width) / 2;
          icon.y = (host.height - icon.height) / 2;
        }
        continue;
      }
      if (icon.layoutPositioning === 'ABSOLUTE') continue;
      if (isInNativeSlot(icon)) continue;
      const size = Number(icon.getPluginData('icon-slot-size')) || Math.max(icon.width, icon.height);
      const references = icon.componentPropertyReferences;
      const slot = figma.createFrame();
      slot.name = icon.name;
      slot.visible = icon.visible;
      slot.setPluginData('aligned-icon-slot', '1');
      slot.layoutMode = 'HORIZONTAL';
      slot.resize(size, size);
      slot.layoutSizingHorizontal = slot.layoutSizingVertical = 'FIXED';
      slot.primaryAxisAlignItems = slot.counterAxisAlignItems = 'CENTER';
      slot.fills = [];
      host.insertChild(host.children.indexOf(icon), slot);
      slot.appendChild(icon);
      if (references?.visible && setComponentReferences(slot, { visible: references.visible })) {
        const remaining = { ...references };
        delete remaining.visible;
        setComponentReferences(icon, remaining);
      }
      icon.visible = true;
      icon.layoutSizingHorizontal = icon.layoutSizingVertical = 'FIXED';
    }

    if (ALIGNMENT_FAMILIES.has(family) && family !== 'Data Table') {
      const copy = component.children.find(node => node.type === 'FRAME'
        && (node.name === 'Content' || (family === 'List Item' && node.children.some(child => child.name === 'Title'))));
      if (copy?.type === 'FRAME') {
        copy.minWidth = null;
        copy.layoutSizingHorizontal = 'FILL';
        copy.layoutSizingVertical = 'HUG';
        for (const label of copy.children) {
          if (label.type !== 'TEXT') continue;
          label.minWidth = null;
          label.textAutoResize = 'HEIGHT';
          label.layoutSizingHorizontal = 'FILL';
          label.layoutSizingVertical = 'HUG';
        }
      }
      if (family === 'List Item' && variantValue(component, 'Lines') !== 'One') component.counterAxisAlignItems = 'MIN';
    }
    if (family === 'Data Table') {
      const header = component.children.find(node => node.type === 'FRAME' && node.name === 'Header row');
      if (header?.type !== 'FRAME') continue;
      header.children.forEach((cell, index) => {
        if (cell.type === 'INSTANCE' && index >= 2) cell.primaryAxisAlignItems = 'MAX';
      });
    }
  }
}

function reconcileProjectLayouts(page: PageNode): void {
  const mobile = isGeneratedLibraryPage(page, 'mobile-app');
  const website = isGeneratedLibraryPage(page, 'marketing-website');
  if (!mobile && !website) return;
  for (const node of page.findAll(candidate => candidate.type === 'COMPONENT' && candidate.getPluginData('owner') === LIBRARY_MARKER)) {
    if (node.type === 'COMPONENT' && node.parent?.type === 'COMPONENT_SET') {
      if (mobile) applyMobileComponentLayout(node, node.parent.name);
      if (website) applyWebsiteComponentLayout(node, node.parent.name);
    }
  }
}

function reconcileResponsiveLayouts(page: PageNode, onlyUnmigrated = false): Set<string> {
  const changed = new Set<string>();
  for (const node of page.findAll((item) => item.type === 'COMPONENT' && item.getPluginData('owner') === LIBRARY_MARKER)) {
    if (node.type !== 'COMPONENT' || node.parent?.type !== 'COMPONENT_SET' || !RESPONSIVE_COMPONENT_SETS.has(node.parent.name)) continue;
    if (onlyUnmigrated && node.getPluginData('responsive-layout-version') === responsiveLayoutVersion(node.parent.name)) continue;
    applyResponsiveComponentLayout(node, node.parent.name);
    changed.add(node.parent.name);
  }
  return changed;
}

function isInsideInstance(node: SceneNode): boolean {
  let parent = node.parent;
  while (parent && parent.type !== 'PAGE' && parent.type !== 'DOCUMENT') {
    if (parent.type === 'INSTANCE') return true;
    parent = parent.parent;
  }
  return false;
}

function rgbContrast(first: RGB, second: RGB): number {
  const luminance = (color: RGB): number => {
    const linear = [color.r, color.g, color.b].map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const left = luminance(first);
  const right = luminance(second);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

function repairGeneratedTextContrast(page: PageNode, tokens: ComponentTokenResult): void {
  const names = new Map([...tokens.variables].map(([name, variable]) => [variable.id, name]));
  const modes = [tokens.lightColors, tokens.darkColors];
  const alternatives = ['card/content/title', 'tooltip/content/default'];
  for (const component of page.findAll(node => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)) {
    if (component.type !== 'COMPONENT') continue;
    if (component.parent?.type === 'COMPONENT_SET' && component.parent.name === 'Switch'
      && variantValue(component, 'State') === 'Hover' && variantValue(component, 'Selected') === 'False') {
      const thumb = component.findOne(node => node.name === 'Thumb');
      if (thumb?.type === 'ELLIPSE') thumb.fills = [paint(tokens, 'switch/thumb/hover')];
    }
    for (const label of component.findAll(node => node.type === 'TEXT')) {
      if (label.type !== 'TEXT' || !label.characters.trim() || isInsideInstance(label)
        || !effectivelyVisible(label, component) || inactiveContent(label, component)
        || !Array.isArray(label.fills) || label.fills.length !== 1) continue;
      const fill = label.fills[0];
      if (fill.type !== 'SOLID' || !names.has(fill.boundVariables?.color?.id ?? '') || (fill.opacity ?? 1) !== 1 || label.opacity !== 1) continue;
      const threshold = contrastThreshold(label.fontSize, label.fontWeight);
      const pairs = modes.map(colors => renderedTextColors(label, component, names, colors, 'fills', colors.get('input/container/default')));
      if (!pairs.every(pair => pair !== undefined)
        || pairs.every(pair => rgbContrast(pair.foreground, pair.background) >= threshold)) continue;
      const shades = pairs.map(({ background }) => rgbContrast({ r: 1, g: 1, b: 1 }, background)
        >= rgbContrast({ r: 0, g: 0, b: 0 }, background) ? 'white' : 'black');
      const replacement = [...alternatives, `accessibility/text/${shades.join('-')}`].find(name => tokens.variables.has(name) && modes.every((colors, index) => {
        const value = colors.get(name);
        return value && rgbContrast(value, pairs[index].background) >= threshold;
      }));
      if (replacement) label.fills = [paint(tokens, replacement)];
    }
  }
}

function auditAccessibility(
  sets: readonly ComponentSetNode[],
  tokens: ComponentTokenResult,
  projectType: ProjectType = 'full',
): { checks: number; blocking: number; warnings: number; issues: string[] } {
  let checks = 0;
  let blocking = 0;
  let warnings = 0;
  const blockers = new Set<string>();
  const reviewWarnings = new Set<string>();
  const add = (severity: 'Blocker' | 'Warning', message: string): void => {
    const findings = severity === 'Blocker' ? blockers : reviewWarnings;
    if (findings.has(message)) return;
    findings.add(message);
    if (severity === 'Blocker') blocking += 1;
    else warnings += 1;
  };

  const variableNames = new Map([...tokens.variables.entries()].map(([name, variable]) => [variable.id, name]));
  for (const set of sets) {
    const components = set.children.filter((node): node is ComponentNode => node.type === 'COMPONENT' && effectivelyVisible(node, node));
    if (projectType === 'mobile-app' || projectType === 'marketing-website') {
      for (const component of components) {
        const widthBudget = projectType === 'mobile-app' ? mobileWidthBudget(set.name) : websiteWidthBudget(component, set.name);
        if (projectType === 'marketing-website' && widthBudget === undefined) continue;
        if (widthBudget) {
          checks++;
          if (component.width > widthBudget + 1) add('Warning', `${set.name} / ${component.name} exceeds the ${widthBudget}px mobile width budget.`);
        }
        for (const target of mobileTouchTargets(component, set.name)) {
          if (!effectivelyVisible(target, component) || inactiveContent(target, component)) continue;
          checks++;
          if (target.width < MOBILE_TOUCH_TARGET || target.height < MOBILE_TOUCH_TARGET) {
            add('Warning', `${set.name} / ${component.name} / ${target.name} is ${Math.round(target.width)}×${Math.round(target.height)}px. Mobile touch target: 44×44px.`);
          }
        }
      }
    }
    if (FOCUSABLE_COMPONENT_SETS.has(set.name)) {
      const defaults = components.filter((component) => variantValue(component, 'State') === 'Default');
      for (const source of defaults) {
        checks += 1;
        const expected = source.name.replace(/\bState\s*=\s*Default\b/, 'State=Focus');
        if (!components.some((component) => component.name === expected)) add('Blocker', `${set.name} is missing ${expected}.`);
      }
    }

    if (ACCESSIBLE_TARGET_COMPONENT_SETS.has(set.name)) {
      for (const component of components) {
        if (inactiveContent(component, component)) continue;
        checks += 1;
        const target = ['Input', 'Select', 'Combobox', 'Multi-select'].includes(set.name)
          ? component.findOne((node) => node.type === 'FRAME' && node.name === 'Field') ?? component : component;
        const sizeStatus = targetSizeStatus(target.width, target.height);
        if (sizeStatus === 'review-spacing') add('Warning', `${set.name} / ${component.name} target is ${Math.round(target.width)}×${Math.round(target.height)}px. Below the 24×24 baseline; verify spacing or an applicable exception in context.`);
        else if (sizeStatus === 'recommend-larger') add('Warning', `${set.name} / ${component.name} target is ${Math.round(target.width)}×${Math.round(target.height)}px; consider 44×44 for easier interaction.`);
      }
    }

    if (ACCESSIBILITY_GUIDANCE[set.name]) {
      checks += 1;
      if (!set.description.includes('Accessibility:')) add('Warning', `${set.name} has no developer accessibility guidance.`);
    }

    for (const component of components.filter((node) => variantValue(node, 'State') === 'Error')) {
      checks += 1;
      const hasNonColorCue = component.findAll((node) =>
        (node.type === 'TEXT' || node.type === 'INSTANCE' || node.type === 'VECTOR') && (node.name.toLowerCase().includes('error') || node.name.toLowerCase().includes('helper')) && effectivelyVisible(node, component)).length > 0
        || component.findAll((node) => node.type === 'TEXT' && /error|invalid|review|failed|correct/i.test(node.characters) && effectivelyVisible(node, component)).length > 0;
      if (!hasNonColorCue) add('Blocker', `${set.name} / ${component.name} communicates its error only through color.`);
    }

    if (set.name === 'Input' || set.name === 'Select') {
      for (const component of components) {
        const field = component.findOne((node) => node.type === 'FRAME' && node.name === 'Field');
        if (field?.type !== 'FRAME') continue;
        checks += 1;
        const trailingAccessories = field.children.filter((node) =>
          (node.name === 'Trailing accessory' || node.name === 'State icon' || node.name === 'Chevron') && effectivelyVisible(node, component));
        if (trailingAccessories.length > 1) {
          add('Blocker', `${set.name} / ${component.name} contains ${trailingAccessories.length} trailing state icons.`);
        }
      }
    }

    for (const component of components.filter((node) => variantValue(node, 'State') === 'Focus')) {
      const focusTarget = component.findOne((node) => ['Field', 'Indicator', 'Track'].includes(node.name) && effectivelyVisible(node, component)) ?? component;
      const strokes = 'strokes' in focusTarget && Array.isArray(focusTarget.strokes) ? focusTarget.strokes.filter((paint) => paint.visible !== false) : [];
      checks++;
      if (!strokes.length || !('strokeWeight' in focusTarget) || typeof focusTarget.strokeWeight !== 'number' || focusTarget.strokeWeight <= 0) {
        add('Warning', `${set.name} / ${component.name} has no measurable focus stroke. Verify a visible focus indicator in context.`);
        continue;
      }
      for (const [mode, colors] of [['Light', tokens.lightColors], ['Dark', tokens.darkColors]] as const) {
        checks += 1;
        const pair = renderedTextColors(focusTarget, component, variableNames, colors, 'strokes', colors.get('input/container/default'));
        if (!pair) add('Warning', `${set.name} / ${component.name} focus contrast needs visual review in ${mode} mode.`);
        else if (rgbContrast(pair.foreground, pair.background) < 3) {
          add('Blocker', `${set.name} / ${component.name} focus ring is below 3:1 against the surrounding surface in ${mode} mode.`);
        }
      }
    }

    for (const component of components) {
      if (set.name === 'Stepper') {
        const horizontal = variantValue(component, 'Orientation') === 'Horizontal';
        const markers = component.findAll(node => node.type === 'FRAME' && node.name === 'Step marker');
        const connectors = component.findAll(node => node.type === 'RECTANGLE' && node.name === 'Connector');
        checks += 1;
        const center = (node: SceneNode) => horizontal
          ? node.absoluteTransform[1][2] + node.height / 2
          : node.absoluteTransform[0][2] + node.width / 2;
        if (markers.length !== 3 || markers.some(marker => marker.width !== STEPPER_MARKER_SIZE || marker.height !== STEPPER_MARKER_SIZE)
          || connectors.length !== 2 || connectors.some((connector, index) => Math.abs(center(connector) - center(markers[index])) > 0.5)) {
          add('Blocker', `Stepper / ${component.name} has flattened markers or off-center connectors.`);
        }
      }
      const controlParts = [component, ...component.findAll(node =>
        ['Field', 'Indicator', 'Track', 'Thumb', 'Selection'].includes(node.name) && effectivelyVisible(node, component))];
      for (const part of controlParts) {
        if (inactiveContent(part, component)) continue;
        for (const property of ['fills', 'strokes'] as const) {
          const paints = property === 'fills'
            ? ('fills' in part ? part.fills : undefined)
            : ('strokes' in part ? part.strokes : undefined);
          if (!Array.isArray(paints) || !paints.some((paint: Paint) => {
            if (paint.type !== 'SOLID' || paint.visible === false) return false;
            const token = variableNames.get(paint.boundVariables?.color?.id ?? '') ?? '';
            return /^(switch\/(track|thumb)\/|(?:input|textarea|select|combobox|multi-select|checkbox|radio|button\/outline)\/border\/|(?:checkbox|radio)\/(container|icon)\/selected$|tabs\/item\/selected$)/.test(token)
              && !(property === 'strokes' && token.endsWith('/border/selected'));
          })) continue;
          for (const [mode, colors] of [['Light', tokens.lightColors], ['Dark', tokens.darkColors]] as const) {
            checks += 1;
            const pair = renderedTextColors(part, component, variableNames, colors, property, colors.get('input/container/default'));
            const name = `${set.name} / ${component.name} / ${part === component ? 'Control' : part.name}`;
            if (!pair) add('Warning', `${name} needs visual control contrast review in ${mode} mode.`);
            else {
              const ratio = rgbContrast(pair.foreground, pair.background);
              if (ratio < 3) add('Blocker', `${name} ${property === 'strokes' ? 'border' : 'fill'} is ${ratio.toFixed(2)}:1 in ${mode} mode; requires 3:1.`);
            }
          }
        }
      }
      const icons = component.findAll(node => node.type === 'INSTANCE'
        && Boolean(node.getPluginData('icon-request'))
        && effectivelyVisible(node, component) && !inactiveContent(node, component));
      for (const icon of icons) {
        if (icon.type !== 'INSTANCE') continue;
        const parts = icon.findAll(node => ['VECTOR', 'LINE', 'ELLIPSE', 'RECTANGLE', 'POLYGON', 'STAR'].includes(node.type)
          && effectivelyVisible(node, component));
        for (const [mode, colors] of [['Light', tokens.lightColors], ['Dark', tokens.darkColors]] as const) {
          const ratios: number[] = [];
          let unresolved = false;
          for (const part of parts) {
            for (const property of ['fills', 'strokes'] as const) {
              const paints = (part as VectorNode)[property];
              if (!Array.isArray(paints) || !paints.some((paint: Paint) => paint.visible !== false && (paint.opacity ?? 1) > 0)) continue;
              const pair = renderedTextColors(part, component, variableNames, colors, property, colors.get('input/container/default'));
              if (pair) ratios.push(rgbContrast(pair.foreground, pair.background));
              else unresolved = true;
            }
          }
          checks++;
          const name = `${set.name} / ${component.name} / ${icon.name}`;
          if (ratios.some(ratio => ratio < 3)) add('Warning', `${name} has icon contrast as low as ${Math.min(...ratios).toFixed(2)}:1 in ${mode} mode. Check whether the icon conveys essential information.`);
          else if (unresolved || !ratios.length) add('Warning', `${name} needs visual icon contrast review in ${mode} mode.`);
        }
      }
      const textLayers = component
        .findAll((node) => node.type === 'TEXT')
        .filter((node): node is TextNode => node.type === 'TEXT' && effectivelyVisible(node, component));
      for (const text of textLayers) {
        if (!text.characters.trim()) continue;
        for (const [mode, colors] of [['Light', tokens.lightColors], ['Dark', tokens.darkColors]] as const) {
          checks += 1;
          const rendered = renderedTextColors(text, component, variableNames, colors, 'fills', colors.get('input/container/default'));
          if (!rendered) {
            add('Warning', `${set.name} / ${component.name} / ${text.name || 'text'} needs visual contrast review in ${mode} mode: background, blending, or mixed paints could not be resolved.`);
            continue;
          }
          const inactive = inactiveContent(text, component);
          const threshold = text.name === 'Selection' ? 3 : contrastThreshold(text.fontSize, text.fontWeight);
          const ratio = rgbContrast(rendered.foreground, rendered.background);
          if (ratio < threshold) {
            add(inactive ? 'Warning' : 'Blocker', `${set.name} / ${component.name} / ${text.name || 'text'} is ${ratio.toFixed(2)}:1 in ${mode} mode; ${inactive ? 'disabled text readability target' : 'requires'} ${threshold}:1.`);
          }
        }
      }
    }
  }
  const issues = [...blockers].slice(0, 80).map(message => `Blocker: ${message}`);
  issues.push(...[...reviewWarnings].slice(0, 80 - issues.length).map(message => `Warning: ${message}`));
  return { checks, blocking, warnings, issues };
}

function auditTemplateComposition(sets: readonly ComponentSetNode[]): { checks: number; issues: string[] } {
  let checks = 0;
  const issues: string[] = [];
  const dashboard = sets.find((set) => set.name === 'Dashboard Template');
  if (!dashboard) return { checks, issues };
  for (const component of dashboard.children) {
    if (component.type !== 'COMPONENT') continue;
    const state = variantValue(component, 'State') ?? 'Unknown';
    const instances = component
      .findAll((node) => node.type === 'INSTANCE')
      .filter((node): node is InstanceNode => node.type === 'INSTANCE' && !isInsideInstance(node));
    const counts = new Map<string, number>();
    for (const instance of instances) {
      const source = instance.getPluginData('decision-den-source-set');
      if (source) counts.set(source, (counts.get(source) ?? 0) + 1);
    }
    const requirements: Array<[string, number]> = [
      ['Sidebar Item', 5], ['Button', 1], ['Avatar', 1], ['Data Table', 1],
      [state === 'Loading' ? 'Skeleton' : 'Stat Card', 4],
    ];
    if (state === 'Error') requirements.push(['Alert', 1]);
    for (const [setName, minimum] of requirements) {
      checks += 1;
      const count = counts.get(setName) ?? 0;
      if (count < minimum) issues.push(`Dashboard Template / ${state} requires ${minimum} nested ${setName} instance${minimum === 1 ? '' : 's'}; found ${count}.`);
    }
    if (state === 'Loading') {
      checks += 1;
      if ((counts.get('Stat Card') ?? 0) > 0) issues.push('Dashboard Template / Loading must use Skeleton instances instead of populated Stat Cards.');
    }
  }
  return { checks, issues };
}

async function auditComponentLibrary(page: PageNode, tokens: ComponentTokenResult, expectedSets: readonly string[]): Promise<ComponentLibraryQa> {
  const components = page
    .findAll((node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');
  const coverage: BindingCoverage | undefined = typeof __DD_REVIEW_PILOT__ !== 'undefined' && __DD_REVIEW_PILOT__
    ? { spacing: 0, spacingBound: 0, paints: 0, examples: [] } : undefined;
  const styles = coverage && figma.getLocalTextStylesAsync
    ? new Map((await figma.getLocalTextStylesAsync()).map(style => [style.id, style]))
    : undefined;
  let textLayersChecked = 0;
  let detachedTextStyles = 0;
  let unboundColorPaints = 0;
  let verticalHugIssues = 0;
  let unresolvedIcons = 0;
  const unresolvedIconRequests = new Set<string>();
  let duplicateVariants = 0;
  let effectStylesChecked = 0;
  let detachedEffectStyles = 0;

  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    const textLayers = component
      .findAll((node) => node.type === 'TEXT')
      .filter((node): node is TextNode => node.type === 'TEXT' && !isInsideInstance(node));
    textLayersChecked += textLayers.length;
    if (coverage && styles) for (const layer of textLayers) {
      if (typeof layer.textStyleId !== 'string') continue;
      const style = styles.get(layer.textStyleId);
      if (!style) continue;
      inspectStyleVariables(style, layer, coverage);
      styles.delete(style.id);
    }
    detachedTextStyles += textLayers.filter(
      (text) => typeof text.textStyleId !== 'string' || text.textStyleId.length === 0,
    ).length;

    const layoutNodes: Array<ComponentNode | FrameNode | SlotNode> = [
      component,
      ...component
        .findAll((node) => node.type === 'FRAME' || node.type === 'SLOT')
        .filter((node): node is FrameNode | SlotNode =>
          (node.type === 'FRAME' || node.type === 'SLOT') && !isInsideInstance(node)),
    ];
    for (const node of layoutNodes) {
      if (coverage) inspectSpacing(node, setName, coverage);
      const reportSizing = (hint: string) => {
        verticalHugIssues++;
        if (coverage && (coverage.sizingIssues?.length ?? 0) < 3) {
          (coverage.sizingIssues ??= []).push({ id: node.id, label: [setName, component.name, node.name, hint].join(' / ') });
        }
      };
      const slotName = node.getPluginData('decision-den-slot');
      if (node.layoutMode === 'NONE') {
        if (slotName || (setName === 'Textarea' && node.name === 'Field')) reportSizing('Enable auto layout so content can resize');
        continue;
      }
      if (slotName && ['Content','Media','Actions'].includes(slotName) && node.layoutSizingHorizontal !== 'FILL') {
        reportSizing('Set width to Fill container');
      }
      if (node.type === 'FRAME' && isIconTarget(node.name) && (node.width < 44 || node.height < 44)) {
        reportSizing('Keep at least 44 px of width and height for this action');
      }
      // These square containers are deliberately fixed by the generator.
      // Validate their dimensions instead of requiring them to hug the icon.
      if (node.getPluginData('aligned-icon-slot') || (setName === 'Stepper' && node.name === 'Step marker')) {
        const expected = node.getPluginData('aligned-icon-slot')
          ? Number(node.children[0]?.getPluginData('icon-slot-size')) || Math.max(node.children[0]?.width || 0, node.children[0]?.height || 0)
          : STEPPER_MARKER_SIZE;
        if (!expected || Math.abs(node.width - expected) > 0.5 || Math.abs(node.height - expected) > 0.5) reportSizing(expected ? 'Expected a ' + expected + ' px square' : 'Missing icon');
        continue;
      }
      if (node === component && FIXED_HEIGHT_COMPONENT_SETS.has(setName)) continue;
      if ((setName === 'Drawer' || setName === 'Bottom Sheet') && node.name.replace(/ slot$/, '') === 'Content') {
        if (node.layoutSizingVertical !== 'FILL' || !node.clipsContent || node.overflowDirection !== 'VERTICAL') {
          reportSizing('Fill the remaining height and enable vertical scrolling');
        }
        continue;
      }
      const hugsVertically = node.layoutSizingVertical === 'HUG';
      if (!hugsVertically) reportSizing('Set height to Hug contents');
    }

    const paintNodes = [component, ...component.findAll((node) => !isInsideInstance(node))];
    for (const node of paintNodes) {
      if (coverage) inspectCorners(node, setName, coverage);
      const paintable = node as SceneNode & Partial<{
        fills: readonly Paint[];
        strokes: readonly Paint[];
      }>;
      for (const paints of [paintable.fills, paintable.strokes]) {
        if (!Array.isArray(paints)) continue;
        for (const current of paints) {
          if (current.type !== 'SOLID') continue;
          if (coverage) coverage.paints++;
          if (!current.boundVariables?.color) {
            unboundColorPaints += 1;
            if (coverage) {
              const samples = coverage.paintNodes ??= [];
              if (samples.length < 3 && !samples.includes(node.id)) samples.push(node.id);
            }
          }
        }
      }
    }
    const unresolved = component.findAll((node) => node.name.startsWith('Unresolved icon /'));
    unresolvedIcons += unresolved.length;
    for (const icon of unresolved) {
      const request = icon.getPluginData('icon-request') || icon.name.replace('Unresolved icon /', '').trim();
      unresolvedIconRequests.add(`${setName} · ${component.name} · ${request}`);
    }
    if (expectedEffectStyle(component, setName)) {
      effectStylesChecked += 1;
      if (typeof component.effectStyleId !== 'string' || component.effectStyleId.length === 0) detachedEffectStyles += 1;
    }
  }

  const sets = page
    .findAll((node) => node.type === 'COMPONENT_SET' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentSetNode => node.type === 'COMPONENT_SET');
  for (const set of sets) {
    const names = new Set<string>();
    for (const child of set.children) {
      if (child.type !== 'COMPONENT') continue;
      const key = variantKey(child.name);
      if (names.has(key)) duplicateVariants += 1;
      names.add(key);
    }
  }

  const setNames = new Set(sets.map((set) => set.name));
  const missingComponentSets = expectedSets.filter(name => !setNames.has(name));
  const accessibility = auditAccessibility(sets, tokens, normalizeProjectType(page.getPluginData('library-scope')));
  const composition = expectedSets.includes('Dashboard Template') ? auditTemplateComposition(sets) : { checks: 0, issues: [] };
  const details = inspectComponentDetails(components);

  const qa = {
    ...(coverage ? { bindingCoverage: coverage } : {}),
    findings: details.findings,
    findingsTruncated: details.truncated,
    detailedChecks: details.checks,
    detailedErrors: details.errors,
    detailedWarnings: details.warnings,
    passed: (!coverage || (coverage.spacing === coverage.spacingBound
      && (coverage.radii ?? 0) === (coverage.radiiBound ?? 0)
      && (coverage.typography ?? 0) === (coverage.typographyBound ?? 0)))
      && detachedTextStyles === 0
      && unboundColorPaints === 0
      && verticalHugIssues === 0
      && unresolvedIcons === 0
      && duplicateVariants === 0
      && missingComponentSets.length === 0
      && detachedEffectStyles === 0
      && accessibility.blocking === 0
      && composition.issues.length === 0
      && details.errors === 0,
    textLayersChecked,
    detachedTextStyles,
    unboundColorPaints,
    verticalHugIssues,
    unresolvedIcons,
    unresolvedIconRequests: [...unresolvedIconRequests].sort(),
    duplicateVariants,
    componentSetsChecked: sets.length,
    missingComponentSets,
    requestedComponentFamilies: [...expectedSets],
    retainedComponentFamilies: [...setNames].filter(name => !expectedSets.includes(name)),
    effectStylesChecked,
    detachedEffectStyles,
    accessibilityChecks: accessibility.checks,
    accessibilityBlockingIssues: accessibility.blocking,
    accessibilityWarnings: accessibility.warnings,
    accessibilityIssues: accessibility.issues,
    compositionChecks: composition.checks,
    compositionIssues: composition.issues,
  };
  const storedQa = JSON.stringify(qa);
  // Keep the full report in the generation result. Large reports can exceed
  // Figma's per-entry limit, so persist counts only in that case.
  page.setPluginData('component-library-qa', storedQa.length <= 30_000 ? storedQa : JSON.stringify({
    passed: qa.passed,
    detailedChecks: qa.detailedChecks,
    detailedErrors: qa.detailedErrors,
    detailedWarnings: qa.detailedWarnings,
    accessibilityBlockingIssues: qa.accessibilityBlockingIssues,
    accessibilityWarnings: qa.accessibilityWarnings,
    findingsTruncated: true,
  }));
  return qa;
}

function configureSet(set: ComponentSetNode, name: string, width = 1100): void {
  set.name = name;
  set.description = `Generated by Decision Studio. Uses 04 · Components and supports Light and Dark modes.`;
  set.layoutMode = 'HORIZONTAL';
  set.layoutWrap = 'WRAP';
  set.primaryAxisSizingMode = 'FIXED';
  set.counterAxisSizingMode = 'AUTO';
  set.resize(width, set.height);
  set.itemSpacing = 24;
  set.counterAxisSpacing = 24;
  set.paddingLeft = 32;
  set.paddingRight = 32;
  set.paddingTop = 32;
  set.paddingBottom = 32;
  set.cornerRadius = 16;
  set.fills = [{ type: 'SOLID', color: { r: 0.97, g: 0.97, b: 0.98 } }];
  set.strokes = [{ type: 'SOLID', color: { r: 0.86, g: 0.87, b: 0.9 } }];
  set.strokeWeight = 1;
  set.setPluginData('owner', LIBRARY_MARKER);
  set.setPluginData('library-version', LIBRARY_VERSION);
}

function buttonShowcaseFrame(page: PageNode, set: ComponentSetNode, font: FontName): FrameNode {
  arrangeButtonVariants(set);
  const layout = buttonShowcaseLayout(set.children.filter((node): node is ComponentNode => node.type === 'COMPONENT'));
  const existing = page.findAll((node) => node.type === 'FRAME' && node.getPluginData('button-showcase-for') === set.id)[0];
  const frame = existing?.type === 'FRAME' ? existing : figma.createFrame();
  frame.name = 'Button — states and sizes';
  frame.setPluginData('button-showcase-for', set.id);
  frame.layoutMode = 'NONE';
  frame.fills = [];
  frame.clipsContent = false;
  frame.resize(layout.width, layout.height);
  frame.appendChild(set);
  set.x = 0;
  set.y = 0;
  for (const child of [...frame.children]) {
    if (child.getPluginData('button-showcase-label') === '1') child.remove();
  }
  const label = (text: string, x: number, y: number, width: number) => {
    const node = textNode(text, font, 12, { type: 'SOLID', color: { r: 0.25, g: 0.27, b: 0.32 } });
    node.name = `Showcase label / ${text}`;
    node.setPluginData('button-showcase-label', '1');
    node.textAutoResize = 'HEIGHT';
    node.resize(width, node.height);
    node.locked = true;
    frame.appendChild(node);
    node.x = x; node.y = y;
  };
  label('TYPE / SIZE', 24, 24, 130);
  for (const column of layout.columns) label(column.label, column.x, 24, column.width);
  for (const row of layout.rows) label(row.label, 24, row.y + 8, 130);
  set.setPluginData('button-showcase-version', '1');
  return frame;
}

function organizeAtomicDesignSections(
  page: PageNode,
  root: FrameNode,
  regular: FontName,
  semibold: FontName,
  tokens: ComponentTokenResult,
): void {
  const generatedSets = page
    .findAll((node) => node.type === 'COMPONENT_SET' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentSetNode => node.type === 'COMPONENT_SET');
  const setByName = new Map(generatedSets.map((set) => [set.name, set]));

  // Move original sets, preserving IDs and instance links, before measuring
  // the welcome panel. Fresh libraries initially contain every set here.
  for (const set of generatedSets) if (set.parent === root) page.appendChild(set);
  const welcome = libraryWelcome(root, generatedSets.length, generatedSets.reduce((count, set) =>
    count + set.children.filter(node => node.type === 'COMPONENT').length, 0), regular, semibold);

  const familySections = new Map<string, SectionNode>();
  const exampleSections = new Map<string, SectionNode>();
  const retiredGroups: SceneNode[] = [];
  for (const node of page.findAll(node => node.type === 'SECTION' || node.type === 'FRAME')) {
    if (node.type === 'SECTION') {
      const family = node.getPluginData('library-family-set');
      const example = node.getPluginData('library-family-example');
      if (family) familySections.set(family, node);
      if (example) exampleSections.set(example, node);
      if (node.getPluginData('library-category')) retiredGroups.push(node);
    } else if (node.getPluginData('atomic-section')) retiredGroups.push(node);
  }

  const ordered = new Set<string>(ATOMIC_SECTIONS.flatMap(definition => [...definition.sets]));
  const sets = [...ordered].flatMap(name => {
    const set = setByName.get(name);
    return set ? [set] : [];
  });
  sets.push(...generatedSets.filter(set => !ordered.has(set.name)));
  const pairs: Array<{ family: SectionNode; example?: SectionNode }> = [];
  for (const set of sets) {
    const family = familySections.get(set.id) ?? figma.createSection();
    family.name = set.name;
    family.setPluginData('library-family-set', set.id);
    if (family.parent !== page) page.appendChild(family);
    family.visible = true;

    const guide = libraryShowcase(page, set, regular, semibold, set.name === 'Button' ? buttonShowcaseFrame(page, set, regular) : undefined, tokens);
    const starter = guide.children.find(node => node.type === 'FRAME' && node.getPluginData('library-starter-example') === '1');
    let example: SectionNode | undefined;
    if (starter?.type === 'FRAME') {
      example = exampleSections.get(set.id) ?? figma.createSection();
      example.name = `${set.name} · Example Usage`;
      example.setPluginData('library-family-example', set.id);
      if (example.parent !== page) page.appendChild(example);
      example.visible = true;
      for (const child of [...example.children]) {
        if (child.getPluginData('library-starter-example') === '1') child.remove();
      }
      example.appendChild(starter);
      starter.x = 20;
      starter.y = 20;
      starter.layoutSizingVertical = 'HUG';
      example.resizeWithoutConstraints(starter.width + 40, starter.height + 40);
    }
    if (guide.parent !== family) family.appendChild(guide);
    guide.layoutSizingVertical = 'HUG';
    guide.x = 20;
    guide.y = 20;
    family.resizeWithoutConstraints(guide.width + 40, guide.height + 40);
    pairs.push({ family, example });
  }

  for (const group of retiredGroups) group.visible = false;
  const index = figma.createFrame();
  index.name = 'Browse component families';
  index.layoutMode = 'HORIZONTAL';
  index.layoutWrap = 'WRAP';
  index.primaryAxisSizingMode = 'FIXED';
  index.counterAxisSizingMode = 'AUTO';
  index.resize(1020, 10);
  index.itemSpacing = 20;
  index.counterAxisSpacing = 8;
  index.fills = [];
  welcome.appendChild(index);
  index.layoutSizingVertical = 'HUG';
  for (const { family, example } of pairs) {
    const link = textNode(family.name, semibold, 14, { type: 'SOLID', color: { r: 0.85, g: 0.91, b: 1 } });
    link.hyperlink = { type: 'NODE', value: (example ?? family).id };
    index.appendChild(link);
  }
  const exampleTop = root.y + root.height + 96;
  const familyTop = exampleTop + Math.max(0, ...pairs.map(({ example }) => example?.height ?? 0)) + 64;
  let x = root.x;
  for (const { family, example } of pairs) {
    if (example) {
      example.x = x;
      example.y = familyTop - 64 - example.height;
    }
    family.x = x;
    family.y = familyTop;
    x += Math.max(family.width, example?.width ?? 0) + 96;
  }
  page.setPluginData('library-showcase-version', SHOWCASE_VERSION);
}

function createButton(
  tokens: ComponentTokenResult,
  font: FontName,
  type: 'Primary' | 'Secondary' | 'Outline' | 'Tertiary' | 'Destructive',
  state: 'Default' | 'Hover' | 'Pressed' | 'Disabled',
  size: 'Small' | 'Medium' | 'Large',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Type=${type}, State=${state}, Size=${size}`;
  component.description = `${type} button in its ${state.toLowerCase()} state.`;
  populateButton(component, tokens, font, type, state, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function booleanProperty(component: ComponentNode, name: string, defaultValue = false): string | undefined {
  const owner = component.parent?.type === 'COMPONENT_SET' ? component.parent : undefined;
  if (!owner) return undefined;
  const existing = Object.entries(owner.componentPropertyDefinitions)
    .find(([key, definition]) => (key === name || key.startsWith(`${name}#`)) && definition.type === 'BOOLEAN');
  return existing?.[0] ?? owner.addComponentProperty(name, 'BOOLEAN', defaultValue);
}

function componentPropertyOwner(component: ComponentNode): ComponentNode | ComponentSetNode {
  return component.parent?.type === 'COMPONENT_SET' ? component.parent : component;
}

function isInNativeSlot(node: SceneNode): boolean {
  let current: BaseNode | null = node;
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    if (current.type === 'SLOT') return true;
    current = current.parent;
  }
  return false;
}

function setComponentReferences(
  node: SceneNode,
  references: Record<string, string>,
): boolean {
  if (isInNativeSlot(node)) return false;
  try {
    node.componentPropertyReferences = references as typeof node.componentPropertyReferences;
    return true;
  } catch (error) {
    if (error instanceof Error && /slot sublayer/i.test(error.message)) return false;
    throw error;
  }
}

function findOrCreateProperty(
  component: ComponentNode,
  name: string,
  type: 'BOOLEAN' | 'INSTANCE_SWAP' | 'SLOT',
  defaultValue: string | boolean,
  options?: ComponentPropertyOptions,
): string {
  const owner = componentPropertyOwner(component);
  const existing = Object.entries(owner.componentPropertyDefinitions)
    .find(([key, definition]) => (key === name || key.startsWith(`${name}#`)) && definition.type === type);
  return existing?.[0] ?? owner.addComponentProperty(name, type, defaultValue, options);
}

async function exposeInstanceSwap(component: ComponentNode, instance: SceneNode | null | undefined, name: string): Promise<void> {
  if (instance?.type === 'FRAME' && instance.getPluginData('aligned-icon-slot')) instance = instance.children[0];
  if (instance?.type !== 'INSTANCE' || isInsideInstance(instance) || isInNativeSlot(instance)) return;
  if (instance.componentPropertyReferences?.mainComponent) return;
  const main = await instance.getMainComponentAsync();
  if (!main) return;
  const property = findOrCreateProperty(component, name, 'INSTANCE_SWAP', main.id, {
    preferredValues: [{ type: 'COMPONENT', key: main.key }],
  });
  setComponentReferences(instance, {
    ...(instance.componentPropertyReferences ?? {}),
    mainComponent: property,
  });
}

function exposeNativeSlot(
  component: ComponentNode,
  frame: FrameNode | SlotNode,
  name: string,
  settings: SlotSettings,
): void {
  if (frame.type === 'SLOT') {
    frame.name = `${name} slot`;
    frame.setPluginData('decision-den-slot', name);
    const property = (frame.componentPropertyReferences as ({ slotContentId?: string } | null))?.slotContentId;
    if (property) {
      componentPropertyOwner(component).editComponentProperty(property, {
        name,
        description: `${name} content can be replaced directly in component instances.`,
        slotSettings: settings,
      });
    }
    return;
  }
  const property = findOrCreateProperty(component, name, 'SLOT', '', {
    description: `${name} content can be replaced directly in component instances.`,
    slotSettings: settings,
  });
  frame.name = `${name} slot`;
  frame.setPluginData('decision-den-slot', name);
  setComponentReferences(frame, {
    ...(frame.componentPropertyReferences ?? {}),
    slotContentId: property,
  });
}

function slotFrame(component: ComponentNode, name: string, index?: number): FrameNode | SlotNode {
  const existing = component.children.find((node) =>
    (node.type === 'FRAME' || node.type === 'SLOT') && node.getPluginData('decision-den-slot') === name);
  if (existing && (existing.type === 'FRAME' || existing.type === 'SLOT')) return existing;
  const frame = figma.createFrame();
  frame.name = `${name} slot`;
  frame.layoutMode = 'VERTICAL';
  frame.primaryAxisSizingMode = 'AUTO';
  frame.counterAxisSizingMode = 'AUTO';
  frame.fills = [];
  if (index === undefined) component.appendChild(frame);
  else component.insertChild(index, frame);
  return frame;
}

function populateButton(
  component: ComponentNode,
  tokens: ComponentTokenResult,
  font: FontName,
  type: 'Primary' | 'Secondary' | 'Outline' | 'Tertiary' | 'Destructive',
  state: 'Default' | 'Hover' | 'Pressed' | 'Disabled',
  size: 'Small' | 'Medium' | 'Large',
): void {
  const family = type.toLowerCase();
  const stateToken = state === 'Pressed' ? 'pressed' : state.toLowerCase();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.primaryAxisAlignItems = 'CENTER';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = size === 'Small' ? 6 : 8;
  const horizontal = size === 'Small' ? 12 : size === 'Medium' ? 16 : 20;
  const vertical = size === 'Small' ? 8 : size === 'Medium' ? 10 : 12;
  component.paddingLeft = horizontal;
  component.paddingRight = horizontal;
  component.paddingTop = vertical;
  component.paddingBottom = vertical;
  component.cornerRadius = size === 'Small' ? 6 : 8;
  if (type === 'Outline') {
    component.fills = state === 'Hover' || state === 'Pressed'
      ? [paint(tokens, `button/outline/container/${stateToken}`)]
      : [];
    component.strokes = [paint(tokens, `button/outline/border/${stateToken}`)];
    component.strokeWeight = 1;
  } else {
    component.fills = [paint(tokens, `button/${family}/container/${stateToken}`)];
    component.strokes = [];
  }

  const contentToken = `button/${family}/content/${buttonContentState(family, state)}`;
  const iconSize = size === 'Small' ? 14 : size === 'Medium' ? 16 : 18;
  let leading = component.children.find((child) => child.name === 'Leading icon');
  if (!leading) {
    leading = semanticIcon(tokens, font, 'plus', iconSize, contentToken, '+');
    component.insertChild(0, leading);
  }
  leading.name = 'Leading icon';
  leading.visible = false;
  if (leading.type === 'TEXT') {
    leading.fontName = font;
    leading.fontSize = iconSize;
    leading.fills = [paint(tokens, contentToken)];
  } else {
    if (leading.type !== 'INSTANCE' && 'resize' in leading) leading.resize(iconSize, iconSize);
    bindSceneColor(leading, paint(tokens, contentToken));
  }
  const leadingProperty = booleanProperty(component, 'Leading icon');
  if (leadingProperty) setComponentReferences(leading, { ...(leading.componentPropertyReferences ?? {}), visible: leadingProperty });
  let label = component.children.find((child): child is TextNode => child.type === 'TEXT' && child.name === 'Label');
  if (!label) {
    label = textNode('Button', font, size === 'Small' ? 13 : size === 'Medium' ? 14 : 16, paint(tokens, contentToken));
    component.appendChild(label);
  }
  label.name = 'Label';
  label.fontName = font;
  label.fontSize = size === 'Small' ? 13 : size === 'Medium' ? 14 : 16;
  label.fills = [paint(tokens, contentToken)];
  let trailing = component.children.find((child) => child.name === 'Trailing icon');
  if (!trailing) {
    trailing = semanticIcon(tokens, font, 'chevron-right', iconSize, contentToken, '›');
    component.appendChild(trailing);
  }
  trailing.name = 'Trailing icon';
  trailing.visible = false;
  if (trailing.type === 'TEXT') {
    trailing.fontName = font;
    trailing.fontSize = iconSize;
    trailing.fills = [paint(tokens, contentToken)];
  } else {
    if (trailing.type !== 'INSTANCE' && 'resize' in trailing) trailing.resize(iconSize, iconSize);
    bindSceneColor(trailing, paint(tokens, contentToken));
  }
  const trailingProperty = booleanProperty(component, 'Trailing icon');
  if (trailingProperty) setComponentReferences(trailing, { ...(trailing.componentPropertyReferences ?? {}), visible: trailingProperty });
  component.insertChild(0, leading);
  component.insertChild(1, label);
  component.insertChild(2, trailing);
}

function createInput(
  tokens: ComponentTokenResult,
  regularFont: FontName,
  mediumFont: FontName,
  state: 'Default' | 'Hover' | 'Focus' | 'Error' | 'Disabled',
  size: 'Small' | 'Medium' | 'Large',
  family: 'input' | 'select' = 'input',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}, Size=${size}`;
  component.description = `${family === 'select' ? 'Select' : 'Text input'} in its ${state.toLowerCase()} state.`;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(size === 'Small' ? 240 : size === 'Medium' ? 280 : 320, 10);
  component.itemSpacing = 6;
  component.fills = [];

  const label = textNode('Label', mediumFont, 13, paint(tokens, `${family}/content/label`));
  label.name = 'Label';
  component.appendChild(label);

  const field = figma.createFrame();
  field.name = 'Field';
  field.layoutMode = 'HORIZONTAL';
  field.primaryAxisSizingMode = 'FIXED';
  field.counterAxisSizingMode = 'AUTO';
  field.resize(component.width, 10);
  field.primaryAxisAlignItems = 'SPACE_BETWEEN';
  field.counterAxisAlignItems = 'CENTER';
  const horizontal = size === 'Small' ? 10 : size === 'Medium' ? 12 : 14;
  const vertical = size === 'Small' ? 8 : size === 'Medium' ? 10 : 12;
  field.paddingLeft = horizontal;
  field.paddingRight = horizontal;
  field.paddingTop = vertical;
  field.paddingBottom = vertical;
  field.cornerRadius = 8;
  field.fills = [paint(tokens, state === 'Disabled' ? `${family}/container/disabled` : `${family}/container/default`)];
  field.strokes = [paint(tokens, `${family}/border/${state.toLowerCase()}`)];
  field.strokeWeight = state === 'Focus' ? 2 : 1;
  component.appendChild(field);

  const value = textNode(
    family === 'select'
      ? state === 'Disabled' ? 'Selection unavailable' : 'Select an option'
      : state === 'Disabled' ? 'Disabled value' : 'Enter a value',
    regularFont,
    size === 'Large' ? 16 : 14,
    paint(tokens, state === 'Disabled' ? `${family}/content/value` : `${family}/content/placeholder`),
  );
  value.name = 'Value';
  field.appendChild(value);
  if (family === 'select') field.appendChild(selectChevron(tokens, regularFont));
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createCard(
  tokens: ComponentTokenResult,
  regularFont: FontName,
  semiboldFont: FontName,
  elevation: 'Default' | 'Raised',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Elevation=${elevation}`;
  component.description = `${elevation} content card.`;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(320, 180);
  component.itemSpacing = 12;
  component.paddingLeft = 24;
  component.paddingRight = 24;
  component.paddingTop = 24;
  component.paddingBottom = 24;
  component.cornerRadius = 12;
  component.fills = [paint(tokens, `card/container/${elevation.toLowerCase()}`)];
  component.strokes = [paint(tokens, 'card/border/default')];
  component.strokeWeight = 1;
  const title = textNode('Card title', semiboldFont, 18, paint(tokens, 'card/content/title'));
  title.name = 'Title';
  component.appendChild(title);
  const body = textNode('Use cards to group related content and actions.', regularFont, 14, paint(tokens, 'card/content/body'));
  body.textAutoResize = 'HEIGHT';
  body.name = 'Body';
  body.resize(272, body.height);
  component.appendChild(body);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createDialog(
  tokens: ComponentTokenResult,
  regularFont: FontName,
  semiboldFont: FontName,
  size: 'Small' | 'Medium' | 'Large',
): ComponentNode {
  const width = size === 'Small' ? 400 : size === 'Medium' ? 520 : 640;
  const component = figma.createComponent();
  component.name = `Size=${size}`;
  component.description = `${size} modal dialog container.`;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(width, 10);
  component.itemSpacing = 16;
  component.paddingLeft = 24;
  component.paddingRight = 24;
  component.paddingTop = 24;
  component.paddingBottom = 24;
  component.cornerRadius = 16;
  component.fills = [paint(tokens, 'dialog/container/default')];
  component.strokes = [paint(tokens, 'dialog/border/default')];
  component.strokeWeight = 1;
  const title = textNode('Dialog title', semiboldFont, 20, paint(tokens, 'dialog/content/title'));
  title.name = 'Title';
  component.appendChild(title);
  const body = textNode('Explain the decision clearly and provide focused actions.', regularFont, 14, paint(tokens, 'dialog/content/body'));
  body.textAutoResize = 'HEIGHT';
  body.name = 'Body';
  body.resize(width - 48, body.height);
  component.appendChild(body);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createChoice(
  tokens: ComponentTokenResult,
  font: FontName,
  kind: 'checkbox' | 'radio',
  selected: boolean,
  state: 'Default' | 'Hover' | 'Disabled',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Selected=${selected ? 'True' : 'False'}, State=${state}`;
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 10;
  component.fills = [];

  const indicator = figma.createFrame();
  indicator.name = 'Indicator';
  indicator.resize(20, 20);
  indicator.cornerRadius = kind === 'radio' ? 10 : 5;
  const stateName = state.toLowerCase();
  const containerState = state === 'Disabled' ? 'disabled' : selected ? 'selected' : stateName;
  const borderState = state === 'Disabled' ? 'disabled' : selected ? 'selected' : stateName;
  indicator.fills = [paint(tokens, `${kind}/container/${containerState}`)];
  indicator.strokes = [paint(tokens, `${kind}/border/${borderState}`)];
  indicator.strokeWeight = 1;
  component.appendChild(indicator);

  if (selected) {
    if (kind === 'radio') {
      const dot = figma.createEllipse();
      dot.name = 'Selection';
      dot.resize(8, 8);
      dot.x = 6;
      dot.y = 6;
      dot.fills = [paint(tokens, `${kind}/icon/selected`)];
      indicator.appendChild(dot);
    } else {
      const check = semanticIcon(tokens, font, 'check', 14, `${kind}/icon/selected`, '✓');
      check.name = 'Selection';
      check.x = (indicator.width - check.width) / 2;
      check.y = (indicator.height - check.height) / 2;
      indicator.appendChild(check);
    }
  }

  const label = textNode('Option label', font, 14, paint(tokens, `${kind}/label/${state === 'Disabled' ? 'disabled' : 'default'}`));
  label.name = 'Label';
  component.appendChild(label);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createSwitch(
  tokens: ComponentTokenResult,
  font: FontName,
  selected: boolean,
  state: 'Default' | 'Hover' | 'Disabled',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Selected=${selected ? 'True' : 'False'}, State=${state}`;
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 10;
  component.fills = [];

  const track = figma.createFrame();
  track.name = 'Track';
  track.resize(44, 24);
  track.cornerRadius = 12;
  const trackState = state === 'Disabled' ? 'disabled' : selected ? 'on' : state === 'Hover' ? 'hover' : 'off';
  track.fills = [paint(tokens, `switch/track/${trackState}`)];
  component.appendChild(track);
  const thumb = figma.createEllipse();
  thumb.name = 'Thumb';
  thumb.resize(18, 18);
  thumb.x = selected ? 23 : 3;
  thumb.y = 3;
  thumb.fills = [paint(tokens, `switch/thumb/${trackState}`)];
  track.appendChild(thumb);

  const label = textNode('Setting label', font, 14, paint(tokens, `switch/label/${state === 'Disabled' ? 'disabled' : 'default'}`));
  label.name = 'Label';
  component.appendChild(label);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createTextarea(
  tokens: ComponentTokenResult,
  font: FontName,
  mediumFont: FontName,
  state: 'Default' | 'Hover' | 'Focus' | 'Error' | 'Disabled',
  size: 'Small' | 'Medium' | 'Large',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}, Size=${size}`;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(size === 'Small' ? 280 : size === 'Medium' ? 360 : 440, 10);
  component.itemSpacing = 6;
  component.fills = [];
  const label = textNode('Label', mediumFont, 13, paint(tokens, 'textarea/content/label'));
  label.name = 'Label';
  component.appendChild(label);
  const field = figma.createFrame();
  field.name = 'Field';
  field.layoutMode = 'VERTICAL';
  field.minHeight = size === 'Small' ? 88 : size === 'Medium' ? 112 : 136;
  field.resize(component.width, field.minHeight);
  field.paddingLeft = 12;
  field.paddingRight = 12;
  field.paddingTop = 10;
  field.paddingBottom = 10;
  field.cornerRadius = 8;
  field.fills = [paint(tokens, state === 'Disabled' ? 'textarea/container/disabled' : 'textarea/container/default')];
  field.strokes = [paint(tokens, `textarea/border/${state.toLowerCase()}`)];
  field.strokeWeight = state === 'Focus' ? 2 : 1;
  component.appendChild(field);
  const value = textNode('Enter a longer message…', font, 14, paint(tokens, state === 'Disabled' ? 'textarea/content/value' : 'textarea/content/placeholder'));
  value.name = 'Value';
  field.appendChild(value);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createAlert(
  tokens: ComponentTokenResult,
  regularFont: FontName,
  mediumFont: FontName,
  status: 'Success' | 'Warning' | 'Error' | 'Info',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Status=${status}`;
  populateAlert(component, tokens, regularFont, mediumFont, status);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateAlert(
  component: ComponentNode,
  tokens: ComponentTokenResult,
  regularFont: FontName,
  mediumFont: FontName,
  status: 'Success' | 'Warning' | 'Error' | 'Info',
): void {
  for (const child of [...component.children]) child.remove();
  const tone = status.toLowerCase();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(400, 10);
  component.counterAxisAlignItems = 'MIN';
  component.itemSpacing = 12;
  component.paddingLeft = 16;
  component.paddingRight = 16;
  component.paddingTop = 14;
  component.paddingBottom = 14;
  component.cornerRadius = 10;
  component.fills = [paint(tokens, `alert/${tone}/container`)];
  component.strokes = [paint(tokens, `alert/${tone}/border`)];
  component.strokeWeight = 1;
  const icon = semanticIcon(tokens, mediumFont, tone, 20, `alert/${tone}/icon`, status === 'Success' ? '✓' : status === 'Info' ? 'i' : '!');
  icon.name = 'Status icon';
  component.appendChild(icon);
  const content = figma.createFrame();
  content.name = 'Content';
  content.layoutMode = 'VERTICAL';
  content.primaryAxisSizingMode = 'AUTO';
  content.counterAxisSizingMode = 'FIXED';
  content.resize(336, 10);
  content.itemSpacing = 4;
  content.fills = [];
  component.appendChild(content);
  const title = textNode(`${status} message`, mediumFont, 14, paint(tokens, `alert/${tone}/content`));
  title.name = 'Title';
  content.appendChild(title);
  const body = textNode('Provide concise guidance about what happened and what to do next.', regularFont, 13, paint(tokens, `alert/${tone}/content`));
  body.name = 'Body';
  body.textAutoResize = 'HEIGHT';
  body.resize(336, body.height);
  content.appendChild(body);
}

function createBadge(
  tokens: ComponentTokenResult,
  font: FontName,
  tone: 'Neutral' | 'Primary' | 'Success' | 'Warning' | 'Error' | 'Info',
  size: 'Small' | 'Medium',
): ComponentNode {
  const key = tone.toLowerCase();
  const component = figma.createComponent();
  component.name = `Tone=${tone}, Size=${size}`;
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.paddingLeft = size === 'Small' ? 8 : 10;
  component.paddingRight = size === 'Small' ? 8 : 10;
  component.paddingTop = size === 'Small' ? 3 : 5;
  component.paddingBottom = size === 'Small' ? 3 : 5;
  component.cornerRadius = 999;
  component.fills = [paint(tokens, `badge/${key}/container`)];
  component.strokes = [paint(tokens, `badge/${key}/border`)];
  component.strokeWeight = 1;
  const label = textNode('Badge', font, size === 'Small' ? 11 : 13, paint(tokens, `badge/${key}/content`));
  label.name = 'Label';
  component.appendChild(label);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createTooltip(
  tokens: ComponentTokenResult,
  font: FontName,
  placement: 'Top' | 'Right' | 'Bottom' | 'Left',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Placement=${placement}`;
  populateTooltip(component, tokens, font, placement);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateTooltip(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, placement: 'Top' | 'Right' | 'Bottom' | 'Left'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = placement === 'Top' || placement === 'Bottom' ? 'VERTICAL' : 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.primaryAxisAlignItems = 'CENTER';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 0;
  component.paddingLeft = 0;
  component.paddingRight = 0;
  component.paddingTop = 0;
  component.paddingBottom = 0;
  component.fills = [];
  component.strokes = [];
  const bubble = figma.createFrame();
  bubble.name = 'Tooltip bubble';
  bubble.layoutMode = 'HORIZONTAL';
  bubble.primaryAxisSizingMode = 'AUTO';
  bubble.counterAxisSizingMode = 'AUTO';
  bubble.paddingLeft = 10;
  bubble.paddingRight = 10;
  bubble.paddingTop = 7;
  bubble.paddingBottom = 7;
  bubble.cornerRadius = 6;
  bubble.fills = [paint(tokens, 'tooltip/container/default')];
  const label = textNode('Helpful information', font, 12, paint(tokens, 'tooltip/content/default'));
  label.name = 'Label';
  bubble.appendChild(label);
  const arrow = figma.createPolygon();
  arrow.name = 'Directional arrow';
  arrow.resize(10, 6);
  arrow.fills = [paint(tokens, 'tooltip/container/default')];
  arrow.rotation = placement === 'Top' ? 180 : placement === 'Left' ? 90 : placement === 'Right' ? -90 : 0;
  if (placement === 'Bottom' || placement === 'Right') {
    component.appendChild(arrow);
    component.appendChild(bubble);
  } else {
    component.appendChild(bubble);
    component.appendChild(arrow);
  }
}

function hasComponentSet(page: PageNode, name: string): boolean {
  return Boolean(componentSet(page, name));
}

function componentSet(page: PageNode, name: string): ComponentSetNode | undefined {
  const cached = generatedSetCache.get(name);
  if (cached && !cached.removed && cached.parent) return cached;
  const found = page
    .findAll((node) => node.type === 'COMPONENT_SET' && node.name === name)
    .find((node): node is ComponentSetNode => node.type === 'COMPONENT_SET');
  if (found) generatedSetCache.set(name, found);
  return found;
}

function arrangeButtonVariants(set: ComponentSetNode): boolean {
  const variants = set.children.filter((child): child is ComponentNode => child.type === 'COMPONENT');
  const layout = buttonShowcaseLayout(variants);
  const changed = set.width !== layout.width || set.height !== layout.height
    || set.getPluginData('button-showcase-version') !== '1'
    || layout.placements.some((position) => variants[position.index].x !== position.x || variants[position.index].y !== position.y);
  set.layoutMode = 'NONE';
  set.resize(layout.width, layout.height);
  set.paddingLeft = 0;
  set.paddingRight = 0;
  set.paddingTop = 0;
  set.paddingBottom = 0;
  for (const position of layout.placements) {
    variants[position.index].x = position.x;
    variants[position.index].y = position.y;
  }
  return changed;
}

function ensureButtonVariants(page: PageNode, tokens: ComponentTokenResult, font: FontName): void {
  const set = componentSet(page, 'Button');
  if (!set) return;
  const types = ['Primary', 'Secondary', 'Outline', 'Tertiary', 'Destructive'] as const;
  const states = ['Default', 'Hover', 'Pressed', 'Disabled'] as const;
  const sizes = ['Small', 'Medium', 'Large'] as const;
  for (const type of types) for (const size of sizes) for (const state of states) {
    const exists = set.children.some((child) => child.type === 'COMPONENT'
      && variantValue(child, 'Type') === type
      && variantValue(child, 'State') === state
      && variantValue(child, 'Size') === size);
    if (!exists) set.appendChild(createButton(tokens, font, type, state, size));
  }
  arrangeButtonVariants(set);
}

const FOCUSABLE_COMPONENT_SETS = new Set([
  'Button', 'Checkbox', 'Radio', 'Switch', 'Tab Item', 'Menu Item', 'Pagination',
  'Sidebar Item', 'Accordion', 'List Item', 'Date Picker Day',
]);

const ACCESSIBLE_TARGET_COMPONENT_SETS = new Set([
  ...FOCUSABLE_COMPONENT_SETS,
  'Input', 'Select', 'Combobox', 'Multi-select',
]);

const ACCESSIBILITY_GUIDANCE: Readonly<Record<string, string>> = {
  Button: 'Use a native button. Provide an accessible name; preserve the visible focus indicator.',
  Checkbox: 'Use a native checkbox. Associate the visible label and expose checked or mixed state.',
  Radio: 'Use native radio inputs inside a labelled group. Support arrow-key movement within the group.',
  Switch: 'Expose role switch with an accessible label and the current checked state.',
  'Tab Item': 'Use inside a tablist. Support arrow-key navigation and connect each tab to its tabpanel.',
  'Menu Item': 'Use inside a menu with managed keyboard focus and Escape-to-close behavior.',
  Pagination: 'Use labelled navigation and provide an accessible name for every page control.',
  'Sidebar Item': 'Use a link or button matching the action; expose the current page when active.',
  Accordion: 'Use a heading containing a button with aria-expanded and aria-controls.',
  'Date Picker Day': 'Use an accessible grid pattern and expose selected, disabled, and unavailable dates.',
  Tooltip: 'Show on both hover and keyboard focus; do not place essential interactive content inside.',
  Dialog: 'Move focus inside, contain Tab navigation, close on Escape, and return focus to the trigger.',
  Modal: 'Use role dialog, aria-modal, a visible title, contained focus, Escape-to-close, and focus return.',
  Combobox: 'Follow the ARIA combobox pattern with an accessible label, expanded state, and active option.',
  'Data Table': 'Use semantic table markup for static data or the ARIA grid pattern only when interactive.',
};

function ensureAccessibilityVariants(page: PageNode, tokens: ComponentTokenResult, font: FontName, repairExisting = true): Set<string> {
  const updatedSets = new Set<string>();
  for (const setName of FOCUSABLE_COMPONENT_SETS) {
    const set = componentSet(page, setName);
    if (!set) continue;
    const defaults = set.children.filter((child): child is ComponentNode =>
      child.type === 'COMPONENT' && variantValue(child, 'State') === 'Default');
    for (const source of defaults) {
      const focusName = source.name.replace(/State=Default/, 'State=Focus');
      const existing = set.children.find((child): child is ComponentNode =>
        child.type === 'COMPONENT' && variantKey(child.name) === variantKey(focusName));
      if (existing && !repairExisting) continue;
      const focus = existing ?? source.clone();
      if (!existing) focus.name = focusName;
      const focusTarget = ['Checkbox', 'Radio'].includes(setName)
        ? focus.findOne((node) => node.type === 'FRAME' && node.name === 'Indicator')
        : setName === 'Switch'
          ? focus.findOne((node) => node.type === 'FRAME' && node.name === 'Track')
          : focus;
      if (focusTarget && 'strokes' in focusTarget) {
        focusTarget.strokes = [paint(tokens, 'focus-ring/default')];
        focusTarget.strokeWeight = 2;
        focusTarget.strokeAlign = 'OUTSIDE';
      }
      if (focusTarget !== focus) focus.strokes = [];
      focus.setPluginData('owner', LIBRARY_MARKER);
      if (!existing) set.appendChild(focus);
      updatedSets.add(setName);
    }
  }

  const checkbox = componentSet(page, 'Checkbox');
  if (checkbox) {
    const selectedVariants = checkbox.children.filter((child): child is ComponentNode =>
      child.type === 'COMPONENT' && variantValue(child, 'Selected') === 'True');
    for (const source of selectedVariants) {
      const mixedName = source.name.replace(/\bSelected\s*=\s*True\b/, 'Selected=Mixed');
      if (checkbox.children.some((child) => child.type === 'COMPONENT' && variantKey(child.name) === variantKey(mixedName))) continue;
      const mixed = source.clone();
      mixed.name = mixedName;
      const indicator = mixed.findOne((node) => node.type === 'FRAME' && node.name === 'Indicator');
      if (indicator?.type === 'FRAME') {
        for (const child of [...indicator.children]) child.remove();
        const minus = semanticIcon(tokens, font, 'minus', 14, 'checkbox/icon/selected', '−');
        minus.name = 'Mixed selection';
        indicator.appendChild(minus);
      }
      mixed.setPluginData('owner', LIBRARY_MARKER);
      checkbox.appendChild(mixed);
      updatedSets.add('Checkbox');
    }
  }

  for (const set of page.findAll((node) => node.type === 'COMPONENT_SET')) {
    if (set.type !== 'COMPONENT_SET' || set.getPluginData('owner') !== LIBRARY_MARKER) continue;
    const guidance = ACCESSIBILITY_GUIDANCE[set.name];
    if (guidance) {
      const baseDescription = set.description.split('\n\nAccessibility:')[0];
      set.description = `${baseDescription}\n\nAccessibility: ${guidance}`;
    }
    if (!ACCESSIBLE_TARGET_COMPONENT_SETS.has(set.name)) continue;
    for (const child of set.children) {
      if (child.type === 'COMPONENT') child.minHeight = 44;
    }
  }
  const button = componentSet(page, 'Button');
  if (button) arrangeButtonVariants(button);
  for (const setName of ['Checkbox', 'Radio', 'Switch'] as const) {
    const set = componentSet(page, setName);
    if (!set) continue;
    const selectionStates = setName === 'Checkbox' ? ['False', 'True', 'Mixed'] : ['False', 'True'];
    const interactionStates = ['Default', 'Hover', 'Focus', 'Disabled'];
    set.layoutMode = 'NONE';
    set.paddingLeft = 0;
    set.paddingRight = 0;
    set.paddingTop = 0;
    set.paddingBottom = 0;
    set.resize(900, 40 + selectionStates.length * 80);
    for (const child of set.children) {
      if (child.type !== 'COMPONENT') continue;
      const selectionIndex = Math.max(0, selectionStates.indexOf(variantValue(child, 'Selected') ?? 'False'));
      const stateIndex = Math.max(0, interactionStates.indexOf(variantValue(child, 'State') ?? 'Default'));
      child.x = 32 + stateIndex * 205;
      child.y = 32 + selectionIndex * 80;
    }
  }
  return updatedSets;
}

function migrateAmbiguousSetNames(page: PageNode): void {
  const oldTabs = page
    .findAll((node) => node.type === 'COMPONENT_SET' && node.name === 'Tabs')
    .find((node): node is ComponentSetNode => node.type === 'COMPONENT_SET' && node.children.some((child) =>
      child.type === 'COMPONENT' && variantValue(child, 'State') !== undefined && variantValue(child, 'Size') !== undefined));
  if (oldTabs && !hasComponentSet(page, 'Tab Item')) oldTabs.name = 'Tab Item';
}

function addRecommendedComponentSets(
  page: PageNode,
  root: FrameNode,
  tokens: ComponentTokenResult,
  bodyFamily: string,
  resolveFont: FontResolver,
  shouldCreate: (name: string) => boolean,
): void {
  const regular = resolveFont(bodyFamily, 400);
  const medium = resolveFont(bodyFamily, 500);
  for (const kind of ['checkbox', 'radio'] as const) {
    const setName = kind === 'checkbox' ? 'Checkbox' : 'Radio';
    if (shouldCreate(setName)) {
      const nodes: ComponentNode[] = [];
      for (const selected of [false, true]) for (const state of ['Default', 'Hover', 'Disabled'] as const) nodes.push(createChoice(tokens, regular, kind, selected, state));
      configureSet(figma.combineAsVariants(nodes, root), setName);
    }
  }
  if (shouldCreate('Switch')) {
    const nodes: ComponentNode[] = [];
    for (const selected of [false, true]) for (const state of ['Default', 'Hover', 'Disabled'] as const) nodes.push(createSwitch(tokens, regular, selected, state));
    configureSet(figma.combineAsVariants(nodes, root), 'Switch');
  }
  if (shouldCreate('Select')) {
    const nodes: ComponentNode[] = [];
    for (const state of ['Default', 'Hover', 'Focus', 'Error', 'Disabled'] as const) for (const size of ['Small', 'Medium', 'Large'] as const) nodes.push(createInput(tokens, regular, medium, state, size, 'select'));
    configureSet(figma.combineAsVariants(nodes, root), 'Select');
  }
  if (shouldCreate('Textarea')) {
    const nodes: ComponentNode[] = [];
    for (const state of ['Default', 'Hover', 'Focus', 'Error', 'Disabled'] as const) for (const size of ['Small', 'Medium', 'Large'] as const) nodes.push(createTextarea(tokens, regular, medium, state, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Textarea');
  }
  if (shouldCreate('Alert')) {
    const nodes = (['Success', 'Warning', 'Error', 'Info'] as const).map((status) => createAlert(tokens, regular, medium, status));
    configureSet(figma.combineAsVariants(nodes, root), 'Alert');
  }
  if (shouldCreate('Badge')) {
    const nodes: ComponentNode[] = [];
    for (const tone of ['Neutral', 'Primary', 'Success', 'Warning', 'Error', 'Info'] as const) for (const size of ['Small', 'Medium'] as const) nodes.push(createBadge(tokens, medium, tone, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Badge');
  }
  if (shouldCreate('Tooltip')) {
    const nodes = (['Top', 'Right', 'Bottom', 'Left'] as const).map((placement) => createTooltip(tokens, regular, placement));
    configureSet(figma.combineAsVariants(nodes, root), 'Tooltip');
  }
}

function applyTabLabelSpacing(component: ComponentNode, size: 'Small' | 'Medium'): void {
  component.counterAxisAlignItems = 'CENTER';
  component.paddingTop = size === 'Small' ? 7 : 9;
  component.paddingBottom = size === 'Small' ? 5 : 7;
}

function createTab(
  tokens: ComponentTokenResult,
  font: FontName,
  orientation: 'Horizontal' | 'Vertical',
  state: 'Default' | 'Hover' | 'Selected' | 'Disabled',
  size: 'Small' | 'Medium',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Orientation=${orientation}, State=${state}, Size=${size}`;
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.paddingLeft = size === 'Small' ? 10 : 14;
  component.paddingRight = size === 'Small' ? 10 : 14;
  applyTabLabelSpacing(component, size);
  component.cornerRadius = 8;
  component.fills = [paint(tokens, `tabs/item/${state.toLowerCase()}`)];
  const contentState = state === 'Selected' ? 'selected' : state === 'Disabled' ? 'disabled' : 'default';
  const label = textNode('Tab label', font, size === 'Small' ? 13 : 14, paint(tokens, `tabs/content/${contentState}`));
  label.name = 'Label';
  component.appendChild(label);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createMenuItem(
  tokens: ComponentTokenResult,
  font: FontName,
  state: 'Default' | 'Hover' | 'Selected' | 'Disabled' | 'Destructive',
  size: 'Small' | 'Medium',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}, Size=${size}`;
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'AUTO';
  component.resize(size === 'Small' ? 220 : 260, 10);
  component.primaryAxisAlignItems = 'SPACE_BETWEEN';
  component.counterAxisAlignItems = 'CENTER';
  component.paddingLeft = size === 'Small' ? 10 : 12;
  component.paddingRight = size === 'Small' ? 10 : 12;
  component.paddingTop = size === 'Small' ? 7 : 9;
  component.paddingBottom = size === 'Small' ? 7 : 9;
  component.cornerRadius = 6;
  component.fills = [paint(tokens, `menu-item/container/${state.toLowerCase()}`)];
  const contentState = state === 'Disabled' ? 'disabled' : state === 'Destructive' ? 'destructive' : 'default';
  const label = textNode('Menu item', font, 14, paint(tokens, `menu-item/content/${contentState}`));
  label.name = 'Label';
  component.appendChild(label);
  const shortcut = textNode('⌘K', font, 11, paint(tokens, `menu-item/content/${contentState}`));
  shortcut.name = 'Shortcut';
  component.appendChild(shortcut);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createDropdown(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  size: 'Small' | 'Medium',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Size=${size}`;
  populateDropdown(component, figma.currentPage, tokens, regular, medium, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateDropdown(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, size: 'Small' | 'Medium'): void {
  for (const child of [...component.children]) child.remove();
  const width = size === 'Small' ? 240 : 288;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(width, 10);
  component.itemSpacing = 4;
  component.paddingLeft = 6;
  component.paddingRight = 6;
  component.paddingTop = 8;
  component.paddingBottom = 8;
  component.cornerRadius = 10;
  component.fills = [paint(tokens, 'dropdown/container/default')];
  component.strokes = [paint(tokens, 'dropdown/border/default')];
  component.strokeWeight = 1;
  const title = textNode('Actions', medium, 12, paint(tokens, 'dropdown/content/title'));
  title.name = 'Title';
  component.appendChild(title);
  for (const characters of ['Edit item', 'Duplicate']) {
    const item = nestedInstance(page, 'Menu Item', { State: 'Default', Size: size });
    if (item) {
      item.name = characters;
      item.resize(width - 12, item.height);
      overrideInstanceLabel(item, characters);
      component.appendChild(item);
    }
  }
  const separator = figma.createRectangle();
  separator.name = 'Separator';
  separator.resize(width - 12, 1);
  separator.fills = [paint(tokens, 'dropdown/separator/default')];
  component.appendChild(separator);
  const destructive = nestedInstance(page, 'Menu Item', { State: 'Destructive', Size: size });
  if (destructive) {
    destructive.name = 'Delete';
    destructive.resize(width - 12, destructive.height);
    overrideInstanceLabel(destructive, 'Delete');
    component.appendChild(destructive);
  }
}

function createBreadcrumb(
  tokens: ComponentTokenResult,
  font: FontName,
  state: 'Default' | 'Hover' | 'Current' | 'Collapsed',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}`;
  populateBreadcrumb(component, tokens, font, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateBreadcrumb(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, state: 'Default' | 'Hover' | 'Current' | 'Collapsed'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 8;
  component.fills = [];
  const label = textNode(state === 'Collapsed' ? '…' : state === 'Current' ? 'Current page' : 'Page', font, 13, paint(tokens, `breadcrumb/content/${state.toLowerCase()}`));
  label.name = 'Label';
  component.appendChild(label);
  if (state !== 'Current') {
    const separator = semanticIcon(tokens, font, 'chevron-right', 14, 'breadcrumb/icon/separator', '›');
    separator.name = 'Separator';
    component.appendChild(separator);
  }
}

function createPagination(
  tokens: ComponentTokenResult,
  font: FontName,
  type: 'Previous' | 'Next' | 'Page' | 'Ellipsis',
  state: 'Default' | 'Hover' | 'Selected' | 'Disabled',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Type=${type}, State=${state}`;
  populatePagination(component, tokens, font, type, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populatePagination(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, type: 'Previous' | 'Next' | 'Page' | 'Ellipsis', state: 'Default' | 'Hover' | 'Selected' | 'Disabled'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.primaryAxisAlignItems = 'CENTER';
  component.counterAxisAlignItems = 'CENTER';
  component.paddingLeft = type === 'Page' || type === 'Ellipsis' ? 11 : 12;
  component.paddingRight = type === 'Page' || type === 'Ellipsis' ? 11 : 12;
  component.paddingTop = 8;
  component.paddingBottom = 8;
  component.cornerRadius = 8;
  component.fills = [paint(tokens, `pagination/container/${state.toLowerCase()}`)];
  component.strokes = [paint(tokens, 'pagination/border/default')];
  component.strokeWeight = 1;
  const contentState = state === 'Selected' ? 'selected' : state === 'Disabled' ? 'disabled' : 'default';
  if (type === 'Previous') component.appendChild(semanticIcon(tokens, font, 'chevron-left', 16, `pagination/content/${contentState}`, '‹'));
  const characters = type === 'Previous' ? 'Previous' : type === 'Next' ? 'Next' : type === 'Ellipsis' ? '…' : '1';
  const label = textNode(characters, font, 13, paint(tokens, `pagination/content/${contentState}`));
  label.name = 'Label';
  component.appendChild(label);
  if (type === 'Next') component.appendChild(semanticIcon(tokens, font, 'chevron-right', 16, `pagination/content/${contentState}`, '›'));
}

function createSidebarItem(
  tokens: ComponentTokenResult,
  font: FontName,
  layout: 'Expanded' | 'Collapsed',
  state: 'Default' | 'Hover' | 'Active' | 'Disabled',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Layout=${layout}, State=${state}`;
  populateSidebarItem(component, tokens, font, layout, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateSidebarItem(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, layout: 'Expanded' | 'Collapsed', state: 'Default' | 'Hover' | 'Active' | 'Disabled'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = layout === 'Expanded' ? 'FIXED' : 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  if (layout === 'Expanded') component.resize(240, 10);
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 10;
  component.paddingLeft = 12;
  component.paddingRight = 12;
  component.paddingTop = 10;
  component.paddingBottom = 10;
  component.cornerRadius = 8;
  component.fills = [paint(tokens, `sidebar-item/container/${state.toLowerCase()}`)];
  const contentState = state === 'Active' ? 'active' : state === 'Disabled' ? 'disabled' : 'default';
  const icon = semanticIcon(tokens, font, 'navigation', 18, `sidebar-item/icon/${state === 'Active' ? 'active' : 'default'}`, '□');
  icon.name = 'Icon';
  component.appendChild(icon);
  if (layout === 'Expanded') {
    const label = textNode('Navigation item', font, 14, paint(tokens, `sidebar-item/content/${contentState}`));
    label.name = 'Label';
    component.appendChild(label);
  }
}

function addNavigationComponentSets(
  page: PageNode,
  root: FrameNode,
  tokens: ComponentTokenResult,
  bodyFamily: string,
  resolveFont: FontResolver,
  shouldCreate: (name: string) => boolean,
): void {
  const regular = resolveFont(bodyFamily, 400);
  const medium = resolveFont(bodyFamily, 500);
  if (shouldCreate('Tab Item')) {
    const nodes: ComponentNode[] = [];
    for (const orientation of ['Horizontal', 'Vertical'] as const) for (const state of ['Default', 'Hover', 'Selected', 'Disabled'] as const) for (const size of ['Small', 'Medium'] as const) nodes.push(createTab(tokens, medium, orientation, state, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Tab Item');
  }
  if (shouldCreate('Menu Item')) {
    const nodes: ComponentNode[] = [];
    for (const state of ['Default', 'Hover', 'Selected', 'Disabled', 'Destructive'] as const) for (const size of ['Small', 'Medium'] as const) nodes.push(createMenuItem(tokens, regular, state, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Menu Item');
  }
  if (shouldCreate('Dropdown Menu')) {
    configureSet(figma.combineAsVariants((['Small', 'Medium'] as const).map((size) => createDropdown(tokens, regular, medium, size)), root), 'Dropdown Menu');
  }
  if (shouldCreate('Tabs')) {
    const nodes: ComponentNode[] = [];
    for (const orientation of ['Horizontal', 'Vertical'] as const) {
      for (const size of ['Small', 'Medium'] as const) {
        for (const selected of ['1', '2', '3'] as const) {
          const component = figma.createComponent();
          component.name = `Orientation=${orientation}, Size=${size}, Selected=${selected}`;
          component.layoutMode = orientation === 'Horizontal' ? 'HORIZONTAL' : 'VERTICAL';
          component.primaryAxisSizingMode = 'AUTO';
          component.counterAxisSizingMode = 'AUTO';
          component.itemSpacing = 4;
          component.paddingLeft = 4;
          component.paddingRight = 4;
          component.paddingTop = 4;
          component.paddingBottom = 4;
          component.cornerRadius = 10;
          component.fills = [paint(tokens, 'tabs/container/default')];
          ['Overview', 'Activity', 'Settings'].forEach((label, index) => {
            const item = nestedInstance(page, 'Tab Item', {
              Orientation: orientation,
              State: index + 1 === Number(selected) ? 'Selected' : 'Default',
              Size: size,
            });
            if (item) {
              item.name = label;
              overrideInstanceLabel(item, label);
              component.appendChild(item);
            }
          });
          component.setPluginData('owner', LIBRARY_MARKER);
          nodes.push(component);
        }
      }
    }
    configureSet(figma.combineAsVariants(nodes, root), 'Tabs');
  }
  if (shouldCreate('Breadcrumb')) {
    configureSet(figma.combineAsVariants((['Default', 'Hover', 'Current', 'Collapsed'] as const).map((state) => createBreadcrumb(tokens, regular, state)), root), 'Breadcrumb');
  }
  if (shouldCreate('Pagination')) {
    const nodes: ComponentNode[] = [];
    for (const type of ['Previous', 'Next', 'Page', 'Ellipsis'] as const) for (const state of ['Default', 'Hover', 'Selected', 'Disabled'] as const) nodes.push(createPagination(tokens, medium, type, state));
    configureSet(figma.combineAsVariants(nodes, root), 'Pagination');
  }
  if (shouldCreate('Sidebar Item')) {
    const nodes: ComponentNode[] = [];
    for (const layout of ['Expanded', 'Collapsed'] as const) for (const state of ['Default', 'Hover', 'Active', 'Disabled'] as const) nodes.push(createSidebarItem(tokens, regular, layout, state));
    configureSet(figma.combineAsVariants(nodes, root), 'Sidebar Item');
  }
}

function createAvatar(
  tokens: ComponentTokenResult,
  font: FontName,
  type: 'Initials' | 'Icon' | 'Fallback',
  size: 'XS' | 'Small' | 'Medium' | 'Large' | 'XL',
  status: 'None' | 'Online' | 'Busy' | 'Away',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Type=${type}, Size=${size}, Status=${status}`;
  populateAvatar(component, tokens, font, type, size, status);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateAvatar(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, type: 'Initials' | 'Icon' | 'Fallback', size: 'XS' | 'Small' | 'Medium' | 'Large' | 'XL', status: 'None' | 'Online' | 'Busy' | 'Away'): void {
  for (const child of [...component.children]) child.remove();
  const pixels = size === 'XS' ? 24 : size === 'Small' ? 32 : size === 'Medium' ? 40 : size === 'Large' ? 48 : 64;
  component.resize(pixels, pixels);
  component.cornerRadius = pixels / 2;
  component.fills = [paint(tokens, type === 'Initials' ? 'avatar/container/brand' : 'avatar/container/default')];
  component.clipsContent = false;
  if (type === 'Icon') {
    const icon = semanticIcon(tokens, font, 'user', Math.round(pixels * 0.5), 'avatar/content/default', '●');
    icon.name = 'Avatar icon';
    icon.x = (pixels - icon.width) / 2;
    icon.y = (pixels - icon.height) / 2;
    component.appendChild(icon);
  } else {
    const label = textNode(type === 'Initials' ? 'DD' : '?', font, Math.max(10, Math.round(pixels * 0.34)), paint(tokens, type === 'Initials' ? 'avatar/content/brand' : 'avatar/content/default'));
    label.name = 'Label';
    label.x = Math.max(2, (pixels - label.width) / 2);
    label.y = Math.max(1, (pixels - label.height) / 2);
    component.appendChild(label);
  }
  if (status !== 'None') {
    const indicator = figma.createEllipse();
    const indicatorSize = Math.max(8, Math.round(pixels * 0.28));
    indicator.name = 'Status';
    indicator.resize(indicatorSize, indicatorSize);
    indicator.x = pixels - indicatorSize;
    indicator.y = pixels - indicatorSize;
    indicator.fills = [paint(tokens, `avatar/status/${status.toLowerCase()}`)];
    indicator.strokes = [paint(tokens, 'avatar/border/default')];
    indicator.strokeWeight = 2;
    component.appendChild(indicator);
  }
}

function createTag(
  tokens: ComponentTokenResult,
  font: FontName,
  tone: 'Neutral' | 'Primary' | 'Success' | 'Warning' | 'Error' | 'Info',
  state: 'Default' | 'Selected' | 'Disabled',
  removable: boolean,
  size: 'Small' | 'Medium',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Tone=${tone}, State=${state}, Removable=${removable ? 'True' : 'False'}, Size=${size}`;
  populateTag(component, tokens, font, tone, state, removable, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateTag(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, tone: 'Neutral' | 'Primary' | 'Success' | 'Warning' | 'Error' | 'Info', state: 'Default' | 'Selected' | 'Disabled', removable: boolean, size: 'Small' | 'Medium'): void {
  for (const child of [...component.children]) child.remove();
  const key = tone.toLowerCase();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 5;
  component.paddingLeft = size === 'Small' ? 8 : 10;
  component.paddingRight = size === 'Small' ? 8 : 10;
  component.paddingTop = size === 'Small' ? 4 : 6;
  component.paddingBottom = size === 'Small' ? 4 : 6;
  component.cornerRadius = 7;
  component.fills = [paint(tokens, state === 'Disabled' ? 'tag/disabled/container' : `tag/${key}/container`)];
  component.strokes = [paint(tokens, `tag/${key}/border`)];
  component.strokeWeight = state === 'Selected' ? 2 : 1;
  const content = state === 'Disabled' ? 'tag/disabled/content' : `tag/${key}/content`;
  const label = textNode('Tag', font, size === 'Small' ? 11 : 13, paint(tokens, content));
  label.name = 'Label';
  component.appendChild(label);
  if (removable) {
    const remove = semanticIcon(tokens, font, 'close', size === 'Small' ? 12 : 14, content, '×');
    remove.name = 'Remove';
    component.appendChild(remove);
  }
}

function createAccordion(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  expanded: boolean,
  state: 'Default' | 'Hover' | 'Focus' | 'Disabled',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Expanded=${expanded ? 'True' : 'False'}, State=${state}`;
  populateAccordion(component, tokens, regular, medium, expanded, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateAccordion(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, expanded: boolean, state: 'Default' | 'Hover' | 'Focus' | 'Disabled'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(480, 10);
  component.itemSpacing = 10;
  component.paddingLeft = 16;
  component.paddingRight = 16;
  component.paddingTop = 14;
  component.paddingBottom = 14;
  component.cornerRadius = 8;
  component.fills = [paint(tokens, `accordion/container/${state.toLowerCase()}`)];
  component.strokes = [paint(tokens, 'accordion/border/default')];
  component.strokeWeight = state === 'Focus' ? 2 : 1;
  const content = state === 'Disabled' ? 'accordion/content/disabled' : 'accordion/content/default';
  const header = figma.createFrame();
  header.name = 'Header';
  header.layoutMode = 'HORIZONTAL';
  header.primaryAxisSizingMode = 'FIXED';
  header.counterAxisSizingMode = 'AUTO';
  header.primaryAxisAlignItems = 'SPACE_BETWEEN';
  header.counterAxisAlignItems = 'CENTER';
  header.resize(448, 10);
  header.fills = [];
  component.appendChild(header);
  const title = textNode('Accordion title', medium, 14, paint(tokens, content));
  title.name = 'Title';
  header.appendChild(title);
  const chevron = semanticIcon(tokens, regular, expanded ? 'chevron' : 'chevron-right', 16, content, expanded ? '⌄' : '›');
  chevron.name = 'Chevron';
  header.appendChild(chevron);
  if (expanded) {
    const body = textNode('Expanded supporting content appears in this region.', regular, 13, paint(tokens, content));
    body.name = 'Body';
    component.appendChild(body);
  }
}

function createListItem(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  lines: 'One' | 'Two' | 'Three',
  state: 'Default' | 'Hover' | 'Selected' | 'Disabled',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Lines=${lines}, State=${state}`;
  populateListItem(component, tokens, regular, medium, lines, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateListItem(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, lines: 'One' | 'Two' | 'Three', state: 'Default' | 'Hover' | 'Selected' | 'Disabled'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'AUTO';
  component.resize(440, 10);
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 12;
  component.paddingLeft = 16;
  component.paddingRight = 16;
  component.paddingTop = 12;
  component.paddingBottom = 12;
  component.fills = [paint(tokens, `list-item/container/${state.toLowerCase()}`)];
  component.primaryAxisAlignItems = 'MIN';
  const icon = semanticIcon(tokens, regular, 'list', 20, 'list-item/icon/default', '□');
  icon.name = 'Icon';
  component.appendChild(icon);
  const copy = figma.createFrame();
  copy.layoutMode = 'VERTICAL';
  copy.primaryAxisSizingMode = 'AUTO';
  copy.counterAxisSizingMode = 'FIXED';
  copy.resize(344, 10);
  copy.itemSpacing = 3;
  copy.fills = [];
  component.appendChild(copy);
  const disabled = state === 'Disabled';
  const title = textNode('List item title', medium, 14, paint(tokens, disabled ? 'list-item/content/disabled' : 'list-item/content/primary'));
  title.name = 'Title';
  copy.appendChild(title);
  if (lines !== 'One') {
    const body = textNode(lines === 'Three' ? 'Supporting information\nAdditional metadata' : 'Supporting information', regular, 13, paint(tokens, disabled ? 'list-item/content/disabled' : 'list-item/content/secondary'));
    body.name = 'Body';
    copy.appendChild(body);
  }
  const trailing = semanticIcon(tokens, regular, 'chevron-right', 16, 'list-item/icon/default', '›');
  trailing.name = 'Trailing icon';
  component.appendChild(trailing);
}

function createStatCard(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  tone: 'Neutral' | 'Positive' | 'Negative' | 'Info',
  elevation: 'Default' | 'Raised',
  size: 'Compact' | 'Standard',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Tone=${tone}, Elevation=${elevation}, Size=${size}`;
  populateStatCard(component, tokens, regular, medium, tone, elevation, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateStatCard(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, tone: 'Neutral' | 'Positive' | 'Negative' | 'Info', elevation: 'Default' | 'Raised', size: 'Compact' | 'Standard'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(size === 'Compact' ? 220 : 300, 10);
  component.itemSpacing = 8;
  component.paddingLeft = size === 'Compact' ? 16 : 20;
  component.paddingRight = size === 'Compact' ? 16 : 20;
  component.paddingTop = size === 'Compact' ? 16 : 20;
  component.paddingBottom = size === 'Compact' ? 16 : 20;
  component.cornerRadius = 12;
  component.fills = [paint(tokens, `stat-card/container/${elevation.toLowerCase()}`)];
  component.strokes = [paint(tokens, 'stat-card/border/default')];
  component.strokeWeight = 1;
  const label = textNode('Total revenue', medium, 12, paint(tokens, 'stat-card/content/label'));
  label.name = 'Label';
  component.appendChild(label);
  const value = textNode('$24,800', medium, size === 'Compact' ? 24 : 30, paint(tokens, 'stat-card/content/value'));
  value.name = 'Value';
  component.appendChild(value);
  const trendRow = figma.createFrame();
  trendRow.name = 'Trend';
  trendRow.layoutMode = 'HORIZONTAL';
  trendRow.primaryAxisSizingMode = 'AUTO';
  trendRow.counterAxisSizingMode = 'AUTO';
  trendRow.counterAxisAlignItems = 'CENTER';
  trendRow.itemSpacing = 4;
  trendRow.fills = [];
  component.appendChild(trendRow);
  if (tone !== 'Neutral') {
    const trendIcon = semanticIcon(tokens, regular, tone === 'Negative' ? 'trend-down' : 'trend-up', 14, `stat-card/trend/${tone.toLowerCase()}`, tone === 'Negative' ? '↓' : '↑');
    trendIcon.name = 'Trend icon';
    trendRow.appendChild(trendIcon);
  }
  const trend = textNode(tone === 'Negative' ? '8.2% from last period' : tone === 'Neutral' ? 'No change' : '12.4% from last period', regular, 13, paint(tokens, `stat-card/trend/${tone.toLowerCase()}`));
  trend.name = 'Trend';
  trendRow.appendChild(trend);
}

function createTableCell(
  tokens: ComponentTokenResult,
  font: FontName,
  type: 'Header' | 'Text' | 'Numeric' | 'Badge' | 'Action',
  state: 'Default' | 'Hover' | 'Selected' | 'Error',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Type=${type}, State=${state}`;
  populateTableCell(component, tokens, font, type, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateTableCell(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, type: 'Header' | 'Text' | 'Numeric' | 'Badge' | 'Action', state: 'Default' | 'Hover' | 'Selected' | 'Error'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'AUTO';
  component.resize(type === 'Action' ? 120 : 180, 10);
  component.counterAxisAlignItems = 'CENTER';
  component.primaryAxisAlignItems = type === 'Numeric' || type === 'Action' ? 'MAX' : 'MIN';
  component.itemSpacing = 6;
  component.paddingLeft = 12;
  component.paddingRight = 12;
  component.paddingTop = 10;
  component.paddingBottom = 10;
  const container = type === 'Header' ? 'header' : state === 'Default' ? 'body' : state.toLowerCase();
  component.fills = [paint(tokens, `table-cell/container/${container}`)];
  component.strokes = [paint(tokens, 'table-cell/border/default')];
  component.strokeBottomWeight = 1;
  const characters = type === 'Header' ? 'Column name' : type === 'Numeric' ? '1,240' : type === 'Badge' ? 'Active' : type === 'Action' ? '' : 'Cell content';
  const label = textNode(characters, font, 13, paint(tokens, type === 'Header' ? 'table-cell/content/header' : 'table-cell/content/body'));
  label.name = 'Label';
  if (type !== 'Action') component.appendChild(label);
  if (type === 'Header') {
    const sort = semanticIcon(tokens, font, 'sort', 14, 'table-cell/content/header', '↕');
    sort.name = 'Sort icon';
    component.appendChild(sort);
  } else if (type === 'Action') {
    const more = semanticIcon(tokens, font, 'more', 18, 'table-cell/content/body', '•••');
    more.name = 'More actions';
    component.appendChild(more);
  }
}

function addDataDisplayComponentSets(
  page: PageNode,
  root: FrameNode,
  tokens: ComponentTokenResult,
  bodyFamily: string,
  resolveFont: FontResolver,
  shouldCreate: (name: string) => boolean,
): void {
  const regular = resolveFont(bodyFamily, 400);
  const medium = resolveFont(bodyFamily, 500);
  if (shouldCreate('Avatar')) {
    const nodes: ComponentNode[] = [];
    for (const type of ['Initials', 'Icon', 'Fallback'] as const) for (const size of ['XS', 'Small', 'Medium', 'Large', 'XL'] as const) for (const status of ['None', 'Online', 'Busy', 'Away'] as const) nodes.push(createAvatar(tokens, medium, type, size, status));
    configureSet(figma.combineAsVariants(nodes, root), 'Avatar');
  }
  if (shouldCreate('Tag')) {
    const nodes: ComponentNode[] = [];
    for (const tone of ['Neutral', 'Primary', 'Success', 'Warning', 'Error', 'Info'] as const) for (const state of ['Default', 'Selected', 'Disabled'] as const) for (const removable of [false, true]) for (const size of ['Small', 'Medium'] as const) nodes.push(createTag(tokens, medium, tone, state, removable, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Tag');
  }
  if (shouldCreate('Accordion')) {
    const nodes: ComponentNode[] = [];
    for (const expanded of [false, true]) for (const state of ['Default', 'Hover', 'Focus', 'Disabled'] as const) nodes.push(createAccordion(tokens, regular, medium, expanded, state));
    configureSet(figma.combineAsVariants(nodes, root), 'Accordion');
  }
  if (shouldCreate('List Item')) {
    const nodes: ComponentNode[] = [];
    for (const lines of ['One', 'Two', 'Three'] as const) for (const state of ['Default', 'Hover', 'Selected', 'Disabled'] as const) nodes.push(createListItem(tokens, regular, medium, lines, state));
    configureSet(figma.combineAsVariants(nodes, root), 'List Item');
  }
  if (shouldCreate('Stat Card')) {
    const nodes: ComponentNode[] = [];
    for (const tone of ['Neutral', 'Positive', 'Negative', 'Info'] as const) for (const elevation of ['Default', 'Raised'] as const) for (const size of ['Compact', 'Standard'] as const) nodes.push(createStatCard(tokens, regular, medium, tone, elevation, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Stat Card');
  }
  if (shouldCreate('Table Cell')) {
    const nodes: ComponentNode[] = [];
    for (const type of ['Header', 'Text', 'Numeric', 'Badge', 'Action'] as const) for (const state of ['Default', 'Hover', 'Selected', 'Error'] as const) nodes.push(createTableCell(tokens, regular, type, state));
    configureSet(figma.combineAsVariants(nodes, root), 'Table Cell');
  }
}

function createToast(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  tone: 'Neutral' | 'Success' | 'Warning' | 'Error' | 'Info',
  layout: 'Compact' | 'Standard',
  action: boolean,
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Tone=${tone}, Layout=${layout}, Action=${action ? 'True' : 'False'}`;
  populateToast(component, tokens, regular, medium, tone, layout, action);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateToast(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, tone: 'Neutral' | 'Success' | 'Warning' | 'Error' | 'Info', layout: 'Compact' | 'Standard', action: boolean): void {
  for (const child of [...component.children]) child.remove();
  const key = tone.toLowerCase();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(layout === 'Compact' ? 320 : 400, 10);
  component.counterAxisAlignItems = 'MIN';
  component.itemSpacing = 12;
  component.paddingLeft = 16;
  component.paddingRight = 16;
  component.paddingTop = 14;
  component.paddingBottom = 14;
  component.cornerRadius = 10;
  component.fills = [paint(tokens, `toast/${key}/container`)];
  component.strokes = [paint(tokens, `toast/${key}/border`)];
  component.strokeWeight = 1;
  const icon = semanticIcon(tokens, medium, key === 'neutral' ? 'info' : key, 20, `toast/${key}/icon`, tone === 'Success' ? '✓' : tone === 'Warning' || tone === 'Error' ? '!' : 'i');
  icon.name = 'Status icon';
  component.appendChild(icon);
  const content = figma.createFrame();
  content.name = 'Content';
  content.layoutMode = 'VERTICAL';
  content.primaryAxisSizingMode = 'AUTO';
  content.counterAxisSizingMode = 'FIXED';
  content.resize(layout === 'Compact' ? 232 : 312, 10);
  content.itemSpacing = 4;
  content.fills = [];
  component.appendChild(content);
  const title = textNode(`${tone} notification`, medium, 14, paint(tokens, `toast/${key}/content`));
  title.name = 'Title';
  content.appendChild(title);
  if (layout === 'Standard') {
    const body = textNode('A short explanation of what happened.', regular, 13, paint(tokens, `toast/${key}/content`));
    body.name = 'Body';
    content.appendChild(body);
  }
  if (action) {
    const actionText = textNode('View details', medium, 13, paint(tokens, 'toast/action/default'));
    actionText.name = 'Action';
    content.appendChild(actionText);
  }
  const dismiss = semanticIcon(tokens, regular, 'close', 16, 'toast/dismiss/default', '×');
  dismiss.name = 'Dismiss';
  component.appendChild(dismiss);
}

function createPopover(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  placement: 'Top' | 'Right' | 'Bottom' | 'Left',
  size: 'Small' | 'Medium' | 'Large',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Placement=${placement}, Size=${size}`;
  populatePopover(component, tokens, regular, medium, placement, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populatePopover(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, placement: 'Top' | 'Right' | 'Bottom' | 'Left', size: 'Small' | 'Medium' | 'Large'): void {
  for (const child of [...component.children]) child.remove();
  const width = size === 'Small' ? 240 : size === 'Medium' ? 320 : 400;
  component.layoutMode = placement === 'Top' || placement === 'Bottom' ? 'VERTICAL' : 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.primaryAxisAlignItems = 'CENTER';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 0;
  component.fills = [];
  component.strokes = [];
  const bubble = figma.createFrame();
  bubble.name = 'Popover panel';
  bubble.layoutMode = 'VERTICAL';
  bubble.primaryAxisSizingMode = 'AUTO';
  bubble.counterAxisSizingMode = 'FIXED';
  bubble.resize(width, 10);
  bubble.itemSpacing = 8;
  bubble.paddingLeft = 16;
  bubble.paddingRight = 16;
  bubble.paddingTop = 16;
  bubble.paddingBottom = 16;
  bubble.cornerRadius = 10;
  bubble.fills = [paint(tokens, 'popover/container/default')];
  bubble.strokes = [paint(tokens, 'popover/border/default')];
  bubble.strokeWeight = 1;
  const title = textNode('Popover title', medium, 14, paint(tokens, 'popover/content/title'));
  title.name = 'Title';
  bubble.appendChild(title);
  const body = textNode('Contextual information and lightweight actions appear here.', regular, 13, paint(tokens, 'popover/content/body'));
  body.name = 'Body';
  body.textAutoResize = 'HEIGHT';
  body.resize(width - 32, body.height);
  bubble.appendChild(body);
  const arrow = figma.createPolygon();
  arrow.name = 'Directional arrow';
  arrow.resize(12, 7);
  arrow.fills = [paint(tokens, 'popover/container/default')];
  arrow.rotation = placement === 'Top' ? 180 : placement === 'Left' ? 90 : placement === 'Right' ? -90 : 0;
  if (placement === 'Bottom' || placement === 'Right') {
    component.appendChild(arrow);
    component.appendChild(bubble);
  } else {
    component.appendChild(bubble);
    component.appendChild(arrow);
  }
}

function createPanel(
  page: PageNode,
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  family: 'drawer' | 'bottom-sheet',
  placementOrHeight: string,
  size: 'Small' | 'Medium' | 'Large',
): ComponentNode {
  const component = figma.createComponent();
  component.name = family === 'drawer' ? `Placement=${placementOrHeight}, Size=${size}` : `Height=${placementOrHeight}`;
  if (family === 'drawer') {
    populateDrawer(component, page, tokens, regular, medium, placementOrHeight as 'Left' | 'Right' | 'Top' | 'Bottom', size);
    component.setPluginData('owner', LIBRARY_MARKER);
    return component;
  }
  populateBottomSheet(component, page, tokens, regular, medium, placementOrHeight as 'Compact' | 'Standard' | 'Full');
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateBottomSheet(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, height: 'Compact' | 'Standard' | 'Full'): void {
  for (const child of [...component.children]) child.remove();
  const width = isGeneratedLibraryPage(page, 'mobile-app') ? 390 : 640;
  const pixels = height === 'Compact' ? 240 : height === 'Standard' ? 360 : 520;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(width, pixels);
  component.itemSpacing = 0;
  component.paddingLeft = 0;
  component.paddingRight = 0;
  component.paddingTop = 0;
  component.paddingBottom = 0;
  component.topLeftRadius = 18;
  component.topRightRadius = 18;
  component.bottomLeftRadius = 0;
  component.bottomRightRadius = 0;
  component.fills = [paint(tokens, 'bottom-sheet/container/default')];
  component.strokes = [paint(tokens, 'bottom-sheet/border/default')];
  component.strokeTopWeight = 1;
  component.strokeRightWeight = 0;
  component.strokeBottomWeight = 0;
  component.strokeLeftWeight = 0;
  const handleArea = figma.createFrame();
  handleArea.name = 'Drag handle area';
  handleArea.layoutMode = 'HORIZONTAL';
  handleArea.primaryAxisSizingMode = 'FIXED';
  handleArea.counterAxisSizingMode = 'AUTO';
  handleArea.primaryAxisAlignItems = 'CENTER';
  handleArea.resize(width, 10);
  handleArea.paddingTop = 10;
  handleArea.paddingBottom = 8;
  handleArea.fills = [];
  const handle = figma.createRectangle();
  handle.name = 'Drag handle';
  handle.resize(48, 4);
  handle.cornerRadius = 2;
  handle.fills = [paint(tokens, 'bottom-sheet/handle/default')];
  handleArea.appendChild(handle);
  component.appendChild(handleArea);
  const header = figma.createFrame();
  header.name = 'Header';
  header.layoutMode = 'HORIZONTAL';
  header.primaryAxisSizingMode = 'FIXED';
  header.counterAxisSizingMode = 'AUTO';
  header.primaryAxisAlignItems = 'SPACE_BETWEEN';
  header.counterAxisAlignItems = 'CENTER';
  header.resize(width, 10);
  header.paddingLeft = 24;
  header.paddingRight = 24;
  header.paddingTop = 12;
  header.paddingBottom = 16;
  header.fills = [];
  const title = textNode('Sheet title', medium, 20, paint(tokens, 'bottom-sheet/content/title'));
  title.name = 'Title';
  header.appendChild(title);
  const close = semanticIcon(tokens, regular, 'close', 20, 'bottom-sheet/content/body', '×');
  close.name = 'Close';
  header.appendChild(iconHitTarget(close, 'Close action'));
  component.appendChild(header);
  const bodyFrame = figma.createFrame();
  bodyFrame.name = 'Content';
  bodyFrame.layoutMode = 'VERTICAL';
  bodyFrame.primaryAxisSizingMode = 'FIXED';
  bodyFrame.counterAxisSizingMode = 'FIXED';
  bodyFrame.resize(width, Math.max(64, pixels - 154));
  bodyFrame.paddingLeft = 24;
  bodyFrame.paddingRight = 24;
  bodyFrame.paddingTop = 16;
  bodyFrame.paddingBottom = 16;
  bodyFrame.fills = [];
  const body = textNode('Use this area for a focused mobile task or supporting details.', regular, 14, paint(tokens, 'bottom-sheet/content/body'));
  body.name = 'Body';
  body.textAutoResize = 'HEIGHT';
  body.resize(width - 48, body.height);
  bodyFrame.appendChild(body);
  component.appendChild(bodyFrame);
  const footer = figma.createFrame();
  footer.name = 'Footer';
  footer.layoutMode = 'HORIZONTAL';
  footer.primaryAxisSizingMode = 'FIXED';
  footer.counterAxisSizingMode = 'AUTO';
  footer.primaryAxisAlignItems = 'MAX';
  footer.resize(width, 10);
  footer.paddingLeft = 24;
  footer.paddingRight = 24;
  footer.paddingTop = 16;
  footer.paddingBottom = 16;
  footer.fills = [paint(tokens, 'bottom-sheet/footer/default')];
  const button = nestedInstance(page, 'Button', { Type: 'Primary', State: 'Default', Size: 'Medium' });
  if (button) {
    button.name = 'Primary action';
    overrideInstanceLabel(button, 'Continue');
    footer.appendChild(button);
  }
  component.appendChild(footer);
}

function populateDrawer(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, placement: 'Left' | 'Right' | 'Top' | 'Bottom', size: 'Small' | 'Medium' | 'Large'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'FIXED';
  const sidePlacement = placement === 'Left' || placement === 'Right';
  const width = sidePlacement ? (size === 'Small' ? 320 : size === 'Medium' ? 440 : 560) : 720;
  const height = sidePlacement ? 520 : size === 'Small' ? 240 : size === 'Medium' ? 360 : 480;
  component.resize(width, height);
  component.itemSpacing = 0;
  component.paddingLeft = 0;
  component.paddingRight = 0;
  component.paddingTop = 0;
  component.paddingBottom = 0;
  component.cornerRadius = 0;
  component.fills = [paint(tokens, 'drawer/container/default')];
  component.strokes = [paint(tokens, 'drawer/border/default')];
  component.strokeTopWeight = placement === 'Bottom' ? 1 : 0;
  component.strokeRightWeight = placement === 'Left' ? 1 : 0;
  component.strokeBottomWeight = placement === 'Top' ? 1 : 0;
  component.strokeLeftWeight = placement === 'Right' ? 1 : 0;

  const header = figma.createFrame();
  header.name = 'Header';
  header.layoutMode = 'HORIZONTAL';
  header.primaryAxisSizingMode = 'FIXED';
  header.counterAxisSizingMode = 'AUTO';
  header.primaryAxisAlignItems = 'SPACE_BETWEEN';
  header.counterAxisAlignItems = 'CENTER';
  header.resize(width, 10);
  header.paddingLeft = 24;
  header.paddingRight = 24;
  header.paddingTop = 20;
  header.paddingBottom = 20;
  header.fills = [];
  component.appendChild(header);
  const title = textNode('Drawer title', medium, 20, paint(tokens, 'drawer/content/title'));
  title.name = 'Title';
  header.appendChild(title);
  const close = semanticIcon(tokens, regular, 'close', 20, 'drawer/icon/default', '×');
  close.name = 'Close';
  header.appendChild(iconHitTarget(close, 'Close action'));

  const bodyFrame = figma.createFrame();
  bodyFrame.name = 'Body';
  bodyFrame.layoutMode = 'VERTICAL';
  bodyFrame.primaryAxisSizingMode = 'FIXED';
  bodyFrame.counterAxisSizingMode = 'FIXED';
  bodyFrame.resize(width, Math.max(80, height - 148));
  bodyFrame.paddingLeft = 24;
  bodyFrame.paddingRight = 24;
  bodyFrame.paddingTop = 20;
  bodyFrame.paddingBottom = 20;
  bodyFrame.fills = [];
  component.appendChild(bodyFrame);
  const body = textNode('Use this region for focused content, settings, or a multi-step task.', regular, 14, paint(tokens, 'drawer/content/body'));
  body.name = 'Description';
  body.textAutoResize = 'HEIGHT';
  body.resize(width - 48, body.height);
  bodyFrame.appendChild(body);

  const footer = figma.createFrame();
  footer.name = 'Footer';
  footer.layoutMode = 'HORIZONTAL';
  footer.primaryAxisSizingMode = 'FIXED';
  footer.counterAxisSizingMode = 'AUTO';
  footer.primaryAxisAlignItems = 'MAX';
  footer.counterAxisAlignItems = 'CENTER';
  footer.itemSpacing = 12;
  footer.resize(width, 10);
  footer.paddingLeft = 24;
  footer.paddingRight = 24;
  footer.paddingTop = 16;
  footer.paddingBottom = 16;
  footer.fills = [paint(tokens, 'drawer/footer/default')];
  component.appendChild(footer);
  for (const [name, type] of [['Cancel', 'Outline'], ['Save changes', 'Primary']] as const) {
    const button = nestedInstance(page, 'Button', { Type: type, State: 'Default', Size: 'Medium' });
    if (button) {
      button.name = `${name} action`;
      overrideInstanceLabel(button, name);
      footer.appendChild(button);
    }
  }
}

function createEmptyState(
  page: PageNode,
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  tone: 'Neutral' | 'Search' | 'Error' | 'First-use',
  layout: 'Compact' | 'Full-page',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `Tone=${tone}, Layout=${layout}`;
  populateEmptyState(component, page, tokens, regular, medium, tone, layout);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateEmptyState(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, tone: 'Neutral' | 'Search' | 'Error' | 'First-use', layout: 'Compact' | 'Full-page'): void {
  for (const child of [...component.children]) child.remove();
  const key = tone.toLowerCase();
  const width = layout === 'Compact' ? 360 : 720;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(width, 10);
  component.primaryAxisAlignItems = 'CENTER';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 12;
  component.paddingLeft = layout === 'Compact' ? 24 : 64;
  component.paddingRight = layout === 'Compact' ? 24 : 64;
  component.paddingTop = layout === 'Compact' ? 32 : 72;
  component.paddingBottom = layout === 'Compact' ? 32 : 72;
  component.cornerRadius = 12;
  component.fills = [paint(tokens, `empty-state/${key}/container`)];
  const iconRequest = tone === 'Search' ? 'search' : tone === 'Error' ? 'error' : tone === 'First-use' ? 'plus' : 'empty';
  const illustration = semanticIcon(tokens, medium, iconRequest, layout === 'Compact' ? 48 : 72, `empty-state/${key}/icon`, tone === 'Search' ? '?' : tone === 'Error' ? '!' : tone === 'First-use' ? '+' : '□');
  illustration.name = 'Illustration';
  component.appendChild(illustration);
  const title = textNode(tone === 'Search' ? 'No results found' : tone === 'Error' ? 'Something went wrong' : tone === 'First-use' ? 'Create your first item' : 'Nothing here yet', medium, 20, paint(tokens, 'empty-state/content/title'));
  title.name = 'Title';
  component.appendChild(title);
  const body = textNode(tone === 'Search' ? 'Try changing your search or removing some filters.' : tone === 'Error' ? 'Try again, or contact support if the problem continues.' : tone === 'First-use' ? 'Create your first item to get started.' : 'New content will appear here when it becomes available.', regular, 14, paint(tokens, 'empty-state/content/body'));
  body.name = 'Body';
  body.textAlignHorizontal = 'CENTER';
  body.textAutoResize = 'HEIGHT';
  body.resize(layout === 'Compact' ? 312 : 480, body.height);
  component.appendChild(body);
  const action = nestedInstance(page, 'Button', { Type: 'Primary', State: 'Default', Size: 'Medium' });
  if (action) {
    action.name = 'Primary action';
    overrideInstanceLabel(action, tone === 'Search' ? 'Clear filters' : tone === 'Error' ? 'Try again' : tone === 'First-use' ? 'Create item' : 'Refresh');
    component.appendChild(action);
  }
}

function addOverlayComponentSets(
  page: PageNode,
  root: FrameNode,
  tokens: ComponentTokenResult,
  bodyFamily: string,
  resolveFont: FontResolver,
  shouldCreate: (name: string) => boolean,
): void {
  const regular = resolveFont(bodyFamily, 400);
  const medium = resolveFont(bodyFamily, 500);
  if (shouldCreate('Toast')) {
    const nodes: ComponentNode[] = [];
    for (const tone of ['Neutral', 'Success', 'Warning', 'Error', 'Info'] as const) for (const layout of ['Compact', 'Standard'] as const) for (const action of [false, true]) nodes.push(createToast(tokens, regular, medium, tone, layout, action));
    configureSet(figma.combineAsVariants(nodes, root), 'Toast');
  }
  if (shouldCreate('Popover')) {
    const nodes: ComponentNode[] = [];
    for (const placement of ['Top', 'Right', 'Bottom', 'Left'] as const) for (const size of ['Small', 'Medium', 'Large'] as const) nodes.push(createPopover(tokens, regular, medium, placement, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Popover');
  }
  if (shouldCreate('Drawer')) {
    const nodes: ComponentNode[] = [];
    for (const placement of ['Left', 'Right', 'Top', 'Bottom'] as const) for (const size of ['Small', 'Medium', 'Large'] as const) nodes.push(createPanel(page, tokens, regular, medium, 'drawer', placement, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Drawer');
  }
  if (shouldCreate('Bottom Sheet')) {
    const nodes = (['Compact', 'Standard', 'Full'] as const).map((height) => createPanel(page, tokens, regular, medium, 'bottom-sheet', height, 'Medium'));
    configureSet(figma.combineAsVariants(nodes, root), 'Bottom Sheet');
  }
  if (shouldCreate('Empty State')) {
    const nodes: ComponentNode[] = [];
    for (const tone of ['Neutral', 'Search', 'Error', 'First-use'] as const) for (const layout of ['Compact', 'Full-page'] as const) nodes.push(createEmptyState(page, tokens, regular, medium, tone, layout));
    configureSet(figma.combineAsVariants(nodes, root), 'Empty State');
  }
}

function createAdvancedSelect(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  family: 'combobox' | 'multi-select',
  state: string,
  content: string,
): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}, Content=${content}`;
  populateAdvancedSelect(component, tokens, regular, medium, family, state, content);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateAdvancedSelect(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, family: 'combobox' | 'multi-select', state: string, content: string): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(320, 10);
  component.itemSpacing = 6;
  component.fills = [];
  const field = figma.createFrame();
  field.name = 'Field';
  field.layoutMode = 'HORIZONTAL';
  field.primaryAxisSizingMode = 'FIXED';
  field.counterAxisSizingMode = 'AUTO';
  field.resize(320, 10);
  field.primaryAxisAlignItems = 'SPACE_BETWEEN';
  field.counterAxisAlignItems = 'CENTER';
  field.itemSpacing = 8;
  field.paddingLeft = 12;
  field.paddingRight = 12;
  field.paddingTop = 10;
  field.paddingBottom = 10;
  field.cornerRadius = 8;
  const disabled = state === 'Disabled';
  const open = state === 'Open';
  field.fills = [paint(tokens, `${family}/container/${disabled ? 'disabled' : open ? 'open' : 'default'}`)];
  const borderState = disabled ? 'disabled' : state === 'Error' ? 'error' : state === 'Focus' || open ? 'focus' : state === 'Hover' ? 'hover' : 'default';
  const availableBorder = family === 'multi-select' && borderState === 'hover' ? 'default' : borderState;
  field.strokes = [paint(tokens, `${family}/border/${availableBorder}`)];
  field.strokeWeight = state === 'Focus' || open ? 2 : 1;
  component.appendChild(field);
  const contentToken = disabled ? 'disabled' : content === 'Empty' ? 'placeholder' : 'value';
  const value = textNode(content === 'Selected' || content === 'Populated' ? 'Selected value' : content === 'Loading' ? 'Loading…' : content === 'No-results' ? 'No results' : family === 'combobox' ? 'Search options' : 'Choose options', regular, 14, paint(tokens, `${family}/content/${contentToken}`));
  value.name = 'Body';
  if (family === 'multi-select' && content === 'Selected') {
    const tag = figma.createFrame();
    tag.name = 'Selected tag';
    tag.layoutMode = 'HORIZONTAL';
    tag.primaryAxisSizingMode = 'AUTO';
    tag.counterAxisSizingMode = 'AUTO';
    tag.counterAxisAlignItems = 'CENTER';
    tag.itemSpacing = 4;
    tag.paddingLeft = 8;
    tag.paddingRight = 6;
    tag.paddingTop = 4;
    tag.paddingBottom = 4;
    tag.cornerRadius = 6;
    tag.fills = [paint(tokens, 'multi-select/tag/container')];
    const tagLabel = textNode('Selected', medium, 12, paint(tokens, 'multi-select/tag/content'));
    tagLabel.name = 'Tag label';
    tag.appendChild(tagLabel);
    const remove = semanticIcon(tokens, regular, 'close', 12, 'multi-select/tag/content', '×');
    remove.name = 'Remove';
    tag.appendChild(remove);
    field.appendChild(tag);
  } else {
    field.appendChild(value);
  }
  const fieldIcon = semanticIcon(tokens, regular, content === 'Loading' ? 'spinner' : family === 'combobox' ? 'search' : 'chevron', 16, `${family}/content/${contentToken}`, content === 'Loading' ? '…' : family === 'combobox' ? '⌕' : '⌄');
  fieldIcon.name = content === 'Loading' ? 'Loading indicator' : family === 'combobox' ? 'Search icon' : 'Chevron';
  field.appendChild(fieldIcon);
  if (open) {
    const menu = figma.createFrame();
    menu.name = 'Menu';
    menu.layoutMode = 'VERTICAL';
    menu.primaryAxisSizingMode = 'AUTO';
    menu.counterAxisSizingMode = 'FIXED';
    menu.resize(320, 10);
    menu.itemSpacing = 4;
    menu.paddingLeft = 6;
    menu.paddingRight = 6;
    menu.paddingTop = 6;
    menu.paddingBottom = 6;
    menu.cornerRadius = 8;
    menu.fills = [paint(tokens, `${family}/menu/container`)];
    menu.strokes = [paint(tokens, `${family}/menu/border`)];
    menu.strokeWeight = 1;
    component.appendChild(menu);
    for (const [label, optionState] of [['Option one', 'selected'], ['Option two', 'hover'], ['Option three', 'default']] as const) {
      const row = figma.createFrame();
      row.layoutMode = 'HORIZONTAL';
      row.primaryAxisSizingMode = 'FIXED';
      row.counterAxisSizingMode = 'AUTO';
      row.resize(308, 10);
      row.paddingLeft = 8;
      row.paddingRight = 8;
      row.paddingTop = 8;
      row.paddingBottom = 8;
      row.cornerRadius = 6;
      row.counterAxisAlignItems = 'CENTER';
      row.itemSpacing = 8;
      row.fills = [paint(tokens, `${family}/option/${optionState}`)];
      if (family === 'multi-select') {
        const checkbox = figma.createFrame();
        checkbox.name = 'Checkbox';
        checkbox.layoutMode = 'HORIZONTAL';
        checkbox.primaryAxisSizingMode = 'FIXED';
        checkbox.counterAxisSizingMode = 'FIXED';
        checkbox.primaryAxisAlignItems = 'CENTER';
        checkbox.counterAxisAlignItems = 'CENTER';
        checkbox.resize(16, 16);
        checkbox.cornerRadius = 4;
        checkbox.fills = [paint(tokens, optionState === 'selected' ? 'checkbox/container/selected' : 'checkbox/container/default')];
        checkbox.strokes = [paint(tokens, optionState === 'selected' ? 'checkbox/border/selected' : 'checkbox/border/default')];
        checkbox.strokeWeight = 1;
        if (optionState === 'selected') checkbox.appendChild(semanticIcon(tokens, regular, 'check', 12, 'checkbox/icon/selected', '✓'));
        row.appendChild(checkbox);
      }
      row.appendChild(textNode(label, regular, 13, paint(tokens, `${family}/content/value`)));
      if (optionState === 'selected') {
        const check = semanticIcon(tokens, regular, 'check', 14, `${family}/content/value`, '✓');
        check.name = 'Selected';
        if (family === 'combobox') row.appendChild(check);
      }
      menu.appendChild(row);
    }
  }
}

function createFileUpload(
  tokens: ComponentTokenResult,
  regular: FontName,
  medium: FontName,
  state: 'Default' | 'Hover' | 'Dragging' | 'Uploading' | 'Success' | 'Error' | 'Disabled',
  layout: 'Compact' | 'Drop-zone',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}, Layout=${layout}`;
  populateFileUpload(component, tokens, regular, medium, state, layout);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateFileUpload(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, state: 'Default' | 'Hover' | 'Dragging' | 'Uploading' | 'Success' | 'Error' | 'Disabled', layout: 'Compact' | 'Drop-zone'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(layout === 'Compact' ? 360 : 480, 10);
  component.primaryAxisAlignItems = 'CENTER';
  component.counterAxisAlignItems = 'CENTER';
  component.itemSpacing = 8;
  component.paddingLeft = 20;
  component.paddingRight = 20;
  component.paddingTop = layout === 'Compact' ? 16 : 32;
  component.paddingBottom = layout === 'Compact' ? 16 : 32;
  component.cornerRadius = 10;
  const key = state.toLowerCase();
  component.fills = [paint(tokens, `file-upload/container/${key}`)];
  const borderState = state === 'Dragging' || state === 'Uploading' ? 'active' : ['Success', 'Error', 'Disabled', 'Hover'].includes(state) ? key : 'default';
  component.strokes = [paint(tokens, `file-upload/border/${borderState}`)];
  component.strokeWeight = 1;
  const content = state === 'Disabled' ? 'disabled' : 'primary';
  const iconRequest = state === 'Success' ? 'success' : state === 'Error' ? 'error' : state === 'Uploading' ? 'spinner' : 'upload';
  const icon = semanticIcon(tokens, medium, iconRequest, layout === 'Compact' ? 24 : 32, `file-upload/content/${content}`, state === 'Success' ? '✓' : state === 'Error' ? '!' : state === 'Uploading' ? '…' : '↑');
  icon.name = state === 'Uploading' ? 'Uploading indicator' : 'Upload icon';
  component.appendChild(icon);
  const title = textNode(state === 'Uploading' ? 'Uploading file…' : state === 'Success' ? 'Upload complete' : state === 'Error' ? 'Upload failed' : 'Drop a file or browse', medium, 14, paint(tokens, `file-upload/content/${content}`));
  title.name = 'Title';
  component.appendChild(title);
  const body = textNode('PDF, PNG, JPG up to 10 MB', regular, 12, paint(tokens, state === 'Disabled' ? 'file-upload/content/disabled' : 'file-upload/content/secondary'));
  body.name = 'Body';
  component.appendChild(body);
  if (state === 'Uploading') {
    const track = figma.createFrame();
    track.name = 'Progress track';
    track.resize(layout === 'Compact' ? 300 : 400, 6);
    track.cornerRadius = 3;
    track.fills = [paint(tokens, 'file-upload/progress/track')];
    const value = figma.createRectangle();
    value.name = 'Progress value';
    value.resize(track.width * 0.62, 6);
    value.cornerRadius = 3;
    value.fills = [paint(tokens, 'file-upload/progress/value')];
    track.appendChild(value);
    component.appendChild(track);
    const progressLabel = textNode('62%', regular, 12, paint(tokens, 'file-upload/content/secondary'));
    progressLabel.name = 'Progress label';
    component.appendChild(progressLabel);
  }
}

function createSkeleton(tokens: ComponentTokenResult, type: 'Text' | 'Avatar' | 'Card' | 'Table-row' | 'Block', size: 'Small' | 'Medium' | 'Large'): ComponentNode {
  const component = figma.createComponent();
  component.name = `Type=${type}, Size=${size}`;
  populateSkeleton(component, tokens, type, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateSkeleton(component: ComponentNode, tokens: ComponentTokenResult, type: 'Text' | 'Avatar' | 'Card' | 'Table-row' | 'Block', size: 'Small' | 'Medium' | 'Large'): void {
  for (const child of [...component.children]) child.remove();
  const scale = size === 'Small' ? 0.75 : size === 'Large' ? 1.25 : 1;
  const skeletonPaint = paint(tokens, 'skeleton/container/default');
  if (type === 'Avatar' || type === 'Block') {
    const width = (type === 'Avatar' ? 40 : 240) * scale;
    const height = (type === 'Avatar' ? 40 : 96) * scale;
    component.resize(width, height);
    component.cornerRadius = type === 'Avatar' ? width / 2 : 8 * scale;
    component.fills = [skeletonPaint];
    return;
  }
  component.layoutMode = type === 'Table-row' ? 'HORIZONTAL' : 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize((type === 'Table-row' ? 480 : type === 'Card' ? 280 : 240) * scale, 10);
  component.itemSpacing = 8 * scale;
  component.paddingLeft = type === 'Card' ? 16 * scale : 0;
  component.paddingRight = type === 'Card' ? 16 * scale : 0;
  component.paddingTop = type === 'Card' ? 16 * scale : 0;
  component.paddingBottom = type === 'Card' ? 16 * scale : 0;
  component.cornerRadius = type === 'Card' ? 12 * scale : 0;
  component.fills = [];
  const addBar = (name: string, width: number, height: number, radius = 6): void => {
    const bar = figma.createRectangle();
    bar.name = name;
    bar.resize(width * scale, height * scale);
    bar.cornerRadius = radius * scale;
    bar.fills = [paint(tokens, 'skeleton/container/default')];
    component.appendChild(bar);
  };
  if (type === 'Text') {
    addBar('Line 1', 240, 14);
    addBar('Line 2', 208, 14);
    addBar('Line 3', 152, 14);
  } else if (type === 'Card') {
    addBar('Media', 248, 96, 8);
    addBar('Title', 176, 16);
    addBar('Body', 224, 12);
  } else {
    component.counterAxisAlignItems = 'CENTER';
    component.itemSpacing = 16 * scale;
    addBar('Cell 1', 112, 14);
    addBar('Cell 2', 144, 14);
    addBar('Cell 3', 96, 14);
    addBar('Cell 4', 64, 14);
  }
  component.layoutSizingVertical = 'HUG';
}

function createProgress(tokens: ComponentTokenResult, font: FontName, type: 'Linear' | 'Circular', state: 'Determinate' | 'Indeterminate' | 'Success' | 'Error', size: 'Small' | 'Medium' | 'Large'): ComponentNode {
  const component = figma.createComponent();
  component.name = `Type=${type}, State=${state}, Size=${size}`;
  populateProgress(component, tokens, font, type, state, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateProgress(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, type: 'Linear' | 'Circular', state: 'Determinate' | 'Indeterminate' | 'Success' | 'Error', size: 'Small' | 'Medium' | 'Large'): void {
  for (const child of [...component.children]) child.remove();
  const valueToken = state === 'Success' ? 'success' : state === 'Error' ? 'error' : 'default';
  component.fills = [];
  component.strokes = [];
  if (type === 'Linear') {
    const width = size === 'Small' ? 160 : size === 'Medium' ? 240 : 320;
    const height = size === 'Small' ? 4 : size === 'Medium' ? 8 : 12;
    component.resize(width, height);
    const track = figma.createRectangle();
    track.name = 'Track';
    track.resize(width, height);
    track.cornerRadius = 999;
    track.fills = [paint(tokens, 'progress/track/default')];
    component.appendChild(track);
    const value = figma.createRectangle();
    value.name = 'Value';
    value.resize(state === 'Indeterminate' ? width * 0.35 : state === 'Success' || state === 'Error' ? width : width * 0.68, height);
    value.x = state === 'Indeterminate' ? width * 0.3 : 0;
    value.cornerRadius = 999;
    value.fills = [paint(tokens, `progress/value/${valueToken}`)];
    component.appendChild(value);
  } else {
    const pixels = size === 'Small' ? 32 : size === 'Medium' ? 48 : 64;
    component.resize(pixels, pixels);
    const stroke = size === 'Small' ? 3 : 5;
    const track = figma.createEllipse();
    track.name = 'Track';
    track.resize(pixels, pixels);
    track.fills = [];
    track.strokes = [paint(tokens, 'progress/track/default')];
    track.strokeWeight = stroke;
    component.appendChild(track);
    const value = figma.createEllipse();
    value.name = 'Value';
    value.resize(pixels, pixels);
    value.fills = [];
    value.strokes = [paint(tokens, `progress/value/${valueToken}`)];
    value.strokeWeight = stroke;
    value.strokeCap = 'ROUND';
    value.arcData = { startingAngle: -Math.PI / 2, endingAngle: -Math.PI / 2 + (state === 'Indeterminate' ? Math.PI * 0.65 : state === 'Success' || state === 'Error' ? Math.PI * 2 : Math.PI * 1.36), innerRadius: 0.8 };
    component.appendChild(value);
    if (state !== 'Indeterminate') {
      const label = state === 'Success' || state === 'Error'
        ? semanticIcon(tokens, font, state === 'Success' ? 'success' : 'error', size === 'Small' ? 12 : 16, `progress/value/${valueToken}`, state === 'Success' ? '✓' : '!')
        : textNode('68%', font, size === 'Small' ? 9 : 12, paint(tokens, `progress/value/${valueToken}`));
      label.name = state === 'Success' || state === 'Error' ? 'Status' : 'Value label';
      label.x = Math.max(2, (pixels - label.width) / 2);
      label.y = Math.max(1, (pixels - label.height) / 2);
      component.appendChild(label);
    }
  }
}

function createSpinner(tokens: ComponentTokenResult, tone: 'Neutral' | 'Primary' | 'Inverse', size: 'XS' | 'Small' | 'Medium' | 'Large' | 'XL'): ComponentNode {
  const component = figma.createComponent();
  component.name = `Tone=${tone}, Size=${size}`;
  populateSpinner(component, tokens, tone, size);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateSpinner(component: ComponentNode, tokens: ComponentTokenResult, tone: 'Neutral' | 'Primary' | 'Inverse', size: 'XS' | 'Small' | 'Medium' | 'Large' | 'XL'): void {
  for (const child of [...component.children]) child.remove();
  const pixels = size === 'XS' ? 12 : size === 'Small' ? 16 : size === 'Medium' ? 24 : size === 'Large' ? 32 : 48;
  component.resize(pixels, pixels);
  component.fills = [];
  component.strokes = [];
  const arc = figma.createEllipse();
  arc.name = 'Spinner arc';
  arc.resize(pixels, pixels);
  arc.fills = [];
  arc.strokes = [paint(tokens, `spinner/${tone.toLowerCase()}/default`)];
  arc.strokeWeight = Math.max(2, pixels / 8);
  arc.strokeCap = 'ROUND';
  arc.arcData = { startingAngle: -Math.PI / 2, endingAngle: Math.PI, innerRadius: 0.8 };
  component.appendChild(arc);
}

function createDatePickerDay(tokens: ComponentTokenResult, font: FontName, state: 'Default' | 'Hover' | 'Today' | 'Selected' | 'Disabled' | 'Unavailable' | 'Range-start' | 'Range-middle' | 'Range-end'): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}`;
  populateDatePickerDay(component, tokens, font, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateDatePickerDay(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, state: 'Default' | 'Hover' | 'Today' | 'Selected' | 'Disabled' | 'Unavailable' | 'Range-start' | 'Range-middle' | 'Range-end'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(40, 40);
  component.primaryAxisAlignItems = 'CENTER';
  component.counterAxisAlignItems = 'CENTER';
  component.topLeftRadius = state === 'Range-middle' || state === 'Range-end' ? 0 : 8;
  component.bottomLeftRadius = state === 'Range-middle' || state === 'Range-end' ? 0 : 8;
  component.topRightRadius = state === 'Range-middle' || state === 'Range-start' ? 0 : 8;
  component.bottomRightRadius = state === 'Range-middle' || state === 'Range-start' ? 0 : 8;
  component.fills = [paint(tokens, `date-picker/day/${state.toLowerCase()}`)];
  component.strokes = state === 'Today' ? [paint(tokens, 'date-picker/border/today')] : [];
  component.strokeWeight = state === 'Today' ? 1.5 : 0;
  const content = state === 'Selected' || state === 'Range-start' || state === 'Range-end' ? 'selected' : state === 'Disabled' || state === 'Unavailable' ? 'disabled' : state === 'Range-middle' ? 'range' : 'default';
  const label = textNode('15', font, 13, paint(tokens, `date-picker/content/${content}`));
  label.name = 'Label';
  if (state === 'Unavailable') label.textDecoration = 'STRIKETHROUGH';
  component.appendChild(label);
}

function addAdvancedControlSets(page: PageNode, root: FrameNode, tokens: ComponentTokenResult, bodyFamily: string, resolveFont: FontResolver, shouldCreate: (name: string) => boolean): void {
  const regular = resolveFont(bodyFamily, 400);
  const medium = resolveFont(bodyFamily, 500);
  if (shouldCreate('Combobox')) {
    const nodes: ComponentNode[] = [];
    for (const state of ['Default', 'Hover', 'Focus', 'Open', 'Error', 'Disabled']) for (const content of ['Empty', 'Populated', 'Loading', 'No-results']) nodes.push(createAdvancedSelect(tokens, regular, medium, 'combobox', state, content));
    configureSet(figma.combineAsVariants(nodes, root), 'Combobox');
  }
  if (shouldCreate('Multi-select')) {
    const nodes: ComponentNode[] = [];
    for (const state of ['Default', 'Focus', 'Open', 'Error', 'Disabled']) for (const content of ['Empty', 'Selected', 'Loading']) nodes.push(createAdvancedSelect(tokens, regular, medium, 'multi-select', state, content));
    configureSet(figma.combineAsVariants(nodes, root), 'Multi-select');
  }
  if (shouldCreate('File Upload')) {
    const nodes: ComponentNode[] = [];
    for (const state of ['Default', 'Hover', 'Dragging', 'Uploading', 'Success', 'Error', 'Disabled'] as const) for (const layout of ['Compact', 'Drop-zone'] as const) nodes.push(createFileUpload(tokens, regular, medium, state, layout));
    configureSet(figma.combineAsVariants(nodes, root), 'File Upload');
  }
  if (shouldCreate('Skeleton')) {
    const nodes: ComponentNode[] = [];
    for (const type of ['Text', 'Avatar', 'Card', 'Table-row', 'Block'] as const) for (const size of ['Small', 'Medium', 'Large'] as const) nodes.push(createSkeleton(tokens, type, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Skeleton');
  }
  if (shouldCreate('Progress')) {
    const nodes: ComponentNode[] = [];
    for (const type of ['Linear', 'Circular'] as const) for (const state of ['Determinate', 'Indeterminate', 'Success', 'Error'] as const) for (const size of ['Small', 'Medium', 'Large'] as const) nodes.push(createProgress(tokens, medium, type, state, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Progress');
  }
  if (shouldCreate('Spinner')) {
    const nodes: ComponentNode[] = [];
    for (const tone of ['Neutral', 'Primary', 'Inverse'] as const) for (const size of ['XS', 'Small', 'Medium', 'Large', 'XL'] as const) nodes.push(createSpinner(tokens, tone, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Spinner');
  }
  if (shouldCreate('Date Picker Day')) {
    const nodes = (['Default', 'Hover', 'Today', 'Selected', 'Disabled', 'Unavailable', 'Range-start', 'Range-middle', 'Range-end'] as const).map((state) => createDatePickerDay(tokens, medium, state));
    configureSet(figma.combineAsVariants(nodes, root), 'Date Picker Day');
  }
}

function nestedInstance(page: PageNode, setName: string, properties: Record<string, string>): InstanceNode | undefined {
  const set = componentSet(page, setName);
  if (!set) return undefined;
  const variant = set.children.find((child) =>
    child.type === 'COMPONENT' && Object.entries(properties).every(([key, value]) => variantValue(child, key) === value));
  if (variant?.type !== 'COMPONENT') return undefined;
  const instance = variant.createInstance();
  instance.setPluginData('decision-den-source-set', setName);
  return instance;
}

const OVERLAY_SPECIMEN_SETS = new Set(['Dialog', 'Drawer', 'Bottom Sheet', 'Modal']);

function refineOverlaySpecimens(page: PageNode, preserveActions = false): boolean {
  const buttons = componentSet(page, 'Button');
  let changed = false;
  for (const node of page.findAll(item => item.type === 'COMPONENT' && item.getPluginData('owner') === LIBRARY_MARKER)) {
    if (node.type !== 'COMPONENT' || node.parent?.type !== 'COMPONENT_SET') continue;
    const family = node.parent.name;
    if (!OVERLAY_SPECIMEN_SETS.has(family) || node.getPluginData('overlay-sample-version') === '1') continue;
    // Sample copy and button swaps are one-time defaults, not ongoing overrides.
    node.setPluginData('overlay-sample-version', '1');
    const actions = node.children.find(child => child.name === 'Actions' || child.name === 'Footer');
    if (actions?.type === 'FRAME' && buttons && !preserveActions) {
      const cancel = actions.findOne(child => child.type === 'INSTANCE'
        && child.name === (family === 'Modal' ? 'Secondary action' : 'Cancel action')
        && child.getPluginData('decision-den-source-set') === 'Button');
      if (cancel?.type === 'INSTANCE' && cancel.variantProperties?.Type === 'Secondary') {
        const outline = buttons.children.find(child => child.type === 'COMPONENT'
          && variantValue(child, 'Type') === 'Outline'
          && variantValue(child, 'Size') === cancel.variantProperties?.Size
          && variantValue(child, 'State') === cancel.variantProperties?.State);
        if (outline?.type === 'COMPONENT') { cancel.swapComponent(outline); changed = true; }
      }
    }
    const content = node.children.find(child => child.name === 'Content' || child.name === 'Content slot' || child.name === 'Body');
    const description = content?.type === 'TEXT' ? content :
      (content?.type === 'FRAME' || content?.type === 'SLOT') ? content.children.find(child => child.type === 'TEXT') : undefined;
    if (description?.type !== 'TEXT') continue;
    const title = node.findOne(child => child.type === 'TEXT' && child.name === 'Title');
    if (family === 'Dialog' && description.characters === 'Explain the decision clearly and provide focused actions.') {
      if (title?.type === 'TEXT' && title.characters === 'Dialog title') title.characters = 'Publish changes?';
      description.characters = 'Everyone with access to this workspace will see the updated settings.';
      changed = true;
    }
    if ((content?.type !== 'FRAME' && content?.type !== 'SLOT') || content.children.length !== 1) continue;
    if (family === 'Drawer' && description.characters === 'Use this region for focused content, settings, or a multi-step task.') {
      const input = nestedInstance(page, 'Input', { State: 'Default', Size: 'Medium' });
      if (!input) continue;
      const label = input.findOne(child => child.type === 'TEXT' && child.name === 'Label');
      if (label?.type === 'TEXT') label.characters = 'Workspace name';
      if (title?.type === 'TEXT' && title.characters === 'Drawer title') title.characters = 'Workspace settings';
      description.characters = 'Update the name your team sees.';
      content.itemSpacing = 12;
      input.name = 'Input control';
      content.appendChild(input);
      changed = true;
    } else if (family === 'Bottom Sheet' && description.characters === 'Use this area for a focused mobile task or supporting details.') {
      for (const [selected, label] of [['True', 'Activity summary'], ['False', 'All updates']]) {
        const option = nestedInstance(page, 'Radio', { Selected: selected, State: 'Default' });
        if (!option) continue;
        overrideInstanceLabel(option, label);
        option.name = label;
        content.appendChild(option);
      }
      if (content.children.length === 1) continue;
      if (title?.type === 'TEXT' && title.characters === 'Sheet title') title.characters = 'Notifications';
      description.characters = 'Choose which updates to receive.';
      content.itemSpacing = 8;
      changed = true;
    }
  }
  return changed;
}

const EXPOSED_NESTED_INSTANCES: Readonly<Record<string, ReadonlySet<string>>> = {
  Card: new Set(['Card action']),
  Dialog: new Set(['Cancel action', 'Confirm action']),
  Drawer: new Set(['Cancel action', 'Save changes action']),
  'Bottom Sheet': new Set(['Primary action']),
  'Empty State': new Set(['Primary action']),
  'Form Field': new Set(['Input control', 'Select control', 'Textarea control']),
  Modal: new Set(['Form control', 'Secondary action', 'Primary action']),
  'Command Palette': new Set(['Search control']),
};

function exposeCuratedNestedInstances(page: PageNode): void {
  const components = page
    .findAll((node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');
  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    const exposedNames = EXPOSED_NESTED_INSTANCES[setName];
    if (!exposedNames) continue;
    const owner = componentPropertyOwner(component);
    const hasNativeSlots = Object.values(owner.componentPropertyDefinitions)
      .some((definition) => definition.type === 'SLOT');
    const nestedInstances = component
      .findAll((node) => node.type === 'INSTANCE' && exposedNames.has(node.name))
      .filter((node): node is InstanceNode => node.type === 'INSTANCE' && !isInsideInstance(node));
    for (const instance of nestedInstances) {
      if (hasNativeSlots || isInNativeSlot(instance)) {
        instance.setPluginData('decision-den-exposed-nested-instance', 'blocked-by-native-slot');
        continue;
      }
      try {
        instance.isExposedInstance = true;
        instance.setPluginData('decision-den-exposed-nested-instance', 'true');
      } catch (error) {
        if (error instanceof Error && /cannot expose instances with slots/i.test(error.message)) {
          instance.setPluginData('decision-den-exposed-nested-instance', 'blocked-by-native-slot');
          continue;
        }
        throw error;
      }
    }
  }
}

function createFormField(page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, type: 'Input' | 'Select' | 'Textarea', state: 'Default' | 'Focus' | 'Error' | 'Disabled', layout: 'Vertical' | 'Horizontal'): ComponentNode {
  const component = figma.createComponent();
  component.name = `Type=${type}, State=${state}, Layout=${layout}`;
  populateFormField(component, page, tokens, regular, medium, type, state, layout);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateFormField(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, type: 'Input' | 'Select' | 'Textarea', state: 'Default' | 'Focus' | 'Error' | 'Disabled', layout: 'Vertical' | 'Horizontal'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = layout === 'Vertical' ? 'VERTICAL' : 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(layout === 'Vertical' ? 320 : 520, 10);
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisAlignItems = 'MIN';
  component.itemSpacing = layout === 'Vertical' ? 6 : 20;
  component.fills = [];
  const label = textNode('Field label', medium, 13, paint(tokens, `form-field/label/${state === 'Disabled' ? 'disabled' : 'default'}`));
  label.name = 'Label';
  if (layout === 'Horizontal') {
    label.textAutoResize = 'HEIGHT';
    label.resize(140, label.height);
  }
  component.appendChild(label);
  const content = figma.createFrame();
  content.name = 'Control and helper';
  content.layoutMode = 'VERTICAL';
  content.primaryAxisSizingMode = 'AUTO';
  content.counterAxisSizingMode = 'FIXED';
  content.resize(layout === 'Vertical' ? 320 : 360, 10);
  content.primaryAxisSizingMode = 'AUTO';
  content.itemSpacing = 6;
  content.fills = [];
  component.appendChild(content);
  const control = nestedInstance(page, type, { State: state, Size: 'Medium' }) ?? nestedInstance(page, type, { State: 'Default', Size: 'Medium' });
  if (control) {
    control.name = `${type} control`;
    const nestedLabel = control.findOne((node) => node.name === 'Label');
    if (nestedLabel) nestedLabel.visible = false;
    control.resize(content.width, control.height);
    content.appendChild(control);
  }
  const helper = textNode(state === 'Error' ? 'Explain how to correct this value.' : 'Optional supporting information.', regular, 12, paint(tokens, `form-field/helper/${state === 'Error' ? 'error' : state === 'Disabled' ? 'disabled' : 'default'}`));
  helper.name = 'Helper';
  helper.textAutoResize = 'HEIGHT';
  helper.resize(content.width, helper.height);
  content.appendChild(helper);
}

function createDataTable(page: PageNode, tokens: ComponentTokenResult, font: FontName, density: 'Compact' | 'Comfortable', state: 'Default' | 'Loading' | 'Empty' | 'Error'): ComponentNode {
  const component = figma.createComponent();
  component.name = `Density=${density}, State=${state}`;
  populateDataTable(component, page, tokens, font, density, state);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateDataTable(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, font: FontName, density: 'Compact' | 'Comfortable', state: 'Default' | 'Loading' | 'Empty' | 'Error'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(660, 10);
  component.primaryAxisSizingMode = 'AUTO';
  component.itemSpacing = 0;
  component.cornerRadius = 10;
  component.clipsContent = true;
  component.fills = [paint(tokens, `data-table/container/${state.toLowerCase()}`)];
  component.strokes = [paint(tokens, 'data-table/border/default')];
  component.strokeWeight = 1;
  const types = ['Header', 'Text', 'Numeric', 'Action'] as const;
  const columnWidths = [180, 180, 180, 120];
  const sample = isGeneratedLibraryPage(page, 'saas-admin') ? [
    ['Record', 'Status', 'Record ID', 'Actions'],
    ['Northwind onboarding', 'Active', '1042'],
    ['Harbor account review', 'In review', '1038'],
    ['Summit setup', 'Draft', '1031'],
  ] : [];
  if (state === 'Default') {
    for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
      const row = figma.createFrame();
      row.name = rowIndex === 0 ? 'Header row' : `Body row ${rowIndex}`;
      row.layoutMode = 'HORIZONTAL';
      row.primaryAxisSizingMode = 'FIXED';
      row.counterAxisSizingMode = 'AUTO';
      row.resize(660, 10);
      row.itemSpacing = 0;
      row.fills = [];
      component.appendChild(row);
      for (let columnIndex = 0; columnIndex < types.length; columnIndex += 1) {
        const type = types[columnIndex];
        const cell = nestedInstance(page, 'Table Cell', { Type: rowIndex === 0 ? 'Header' : type, State: 'Default' });
        if (cell) {
          const label = sample[rowIndex]?.[columnIndex];
          if (label) overrideInstanceLabel(cell, label);
          cell.resize(columnWidths[columnIndex], density === 'Compact' ? 40 : 48);
          row.appendChild(cell);
        }
      }
    }
  } else {
    if (state === 'Loading') {
      const padding = density === 'Compact' ? 32 : 56;
      component.paddingLeft = padding;
      component.paddingRight = padding;
      component.paddingTop = padding;
      component.paddingBottom = padding;
      component.counterAxisAlignItems = 'CENTER';
      for (let index = 0; index < 3; index += 1) {
        const skeleton = nestedInstance(page, 'Skeleton', { Type: 'Table-row', Size: density === 'Compact' ? 'Small' : 'Medium' });
        if (skeleton) component.appendChild(skeleton);
      }
      return;
    }
    component.counterAxisAlignItems = 'CENTER';
    component.appendChild(semanticIcon(tokens, font, state === 'Error' ? 'error' : 'empty', 28, state === 'Error' ? 'data-table/icon/error' : 'data-table/icon/default', state === 'Error' ? '!' : '—'));
    const message = textNode(state === 'Empty' ? 'No table records found.' : 'Table data could not be loaded.', font, 14, paint(tokens, 'table-cell/content/body'));
    message.name = 'Body';
    const padding = density === 'Compact' ? 32 : 56;
    component.paddingLeft = padding;
    component.paddingRight = padding;
    component.paddingTop = padding;
    component.paddingBottom = padding;
    component.appendChild(message);
  }
}

function createModal(page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, type: 'Confirmation' | 'Destructive' | 'Information' | 'Form', size: 'Small' | 'Medium' | 'Large'): ComponentNode {
  const width = size === 'Small' ? 400 : size === 'Medium' ? 520 : 640;
  const component = figma.createComponent();
  component.name = `Type=${type}, Size=${size}`;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(width, 10);
  component.itemSpacing = 16;
  component.paddingLeft = 24;
  component.paddingRight = 24;
  component.paddingTop = 24;
  component.paddingBottom = 24;
  component.cornerRadius = 16;
  component.fills = [paint(tokens, 'modal/container/default')];
  component.strokes = [paint(tokens, 'modal/border/default')];
  component.strokeWeight = 1;
  const modalIcon = semanticIcon(
    tokens,
    medium,
    type === 'Destructive' ? 'trash' : type === 'Information' ? 'info' : type === 'Form' ? 'edit' : 'success',
    24,
    type === 'Destructive' ? 'modal/icon/destructive' : 'modal/icon/default',
    type === 'Destructive' ? '!' : 'i',
  );
  modalIcon.name = 'Type icon';
  component.appendChild(modalIcon);
  const title = textNode(type === 'Destructive' ? 'Delete this item?' : `${type} dialog`, medium, 20, paint(tokens, 'modal/content/title'));
  title.name = 'Title';
  component.appendChild(title);
  const body = textNode('Explain the decision and its consequences clearly.', regular, 14, paint(tokens, 'modal/content/body'));
  body.name = 'Body';
  component.appendChild(body);
  if (type === 'Form') {
    const field = nestedInstance(page, 'Input', { State: 'Default', Size: 'Medium' });
    if (field) {
      field.name = 'Form control';
      component.appendChild(field);
    }
  }
  const actions = figma.createFrame();
  actions.name = 'Actions';
  actions.layoutMode = 'HORIZONTAL';
  actions.primaryAxisSizingMode = 'AUTO';
  actions.counterAxisSizingMode = 'AUTO';
  actions.itemSpacing = 8;
  actions.fills = [];
  component.appendChild(actions);
  const secondary = nestedInstance(page, 'Button', { Type: 'Outline', State: 'Default', Size: 'Medium' });
  const primary = nestedInstance(page, 'Button', { Type: type === 'Destructive' ? 'Destructive' : 'Primary', State: 'Default', Size: 'Medium' });
  overrideInstanceLabel(secondary, 'Cancel');
  overrideInstanceLabel(primary, type === 'Destructive' ? 'Delete' : type === 'Form' ? 'Save' : type === 'Information' ? 'Got it' : 'Confirm');
  if (secondary) {
    secondary.name = 'Secondary action';
    actions.appendChild(secondary);
  }
  if (primary) {
    primary.name = 'Primary action';
    actions.appendChild(primary);
  }
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createCommandPalette(page: PageNode, tokens: ComponentTokenResult, font: FontName, state: 'Empty' | 'Populated' | 'Loading' | 'No-results'): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}`;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(560, 10);
  component.itemSpacing = 8;
  component.paddingLeft = 12;
  component.paddingRight = 12;
  component.paddingTop = 12;
  component.paddingBottom = 12;
  component.cornerRadius = 14;
  component.fills = [paint(tokens, 'command-palette/container/default')];
  component.strokes = [paint(tokens, 'command-palette/border/default')];
  component.strokeWeight = 1;
  const input = nestedInstance(page, 'Input', { State: 'Focus', Size: 'Large' });
  if (input) {
    input.name = 'Search control';
    component.appendChild(input);
  }
  const title = textNode('Suggestions', font, 12, paint(tokens, 'command-palette/content/title'));
  title.name = 'Title';
  component.appendChild(title);
  if (state === 'Populated') {
    for (const itemState of ['Selected', 'Default', 'Default'] as const) {
      const item = nestedInstance(page, 'Menu Item', { State: itemState, Size: 'Medium' });
      if (item) component.appendChild(item);
    }
  } else {
    const body = textNode(state === 'Loading' ? 'Loading commands…' : state === 'No-results' ? 'No matching commands.' : 'Start typing to search commands.', font, 14, paint(tokens, 'command-palette/content/body'));
    body.name = 'Body';
    component.appendChild(body);
  }
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

const STEPPER_MARKER_SIZE = 28;

function styleStepperMarker(marker: FrameNode): void {
  marker.name = 'Step marker';
  marker.primaryAxisSizingMode = 'FIXED';
  marker.counterAxisSizingMode = 'FIXED';
  marker.primaryAxisAlignItems = 'CENTER';
  marker.counterAxisAlignItems = 'CENTER';
  marker.resize(STEPPER_MARKER_SIZE, STEPPER_MARKER_SIZE);
  marker.cornerRadius = STEPPER_MARKER_SIZE / 2;
}

function createStepperConnector(tokens: ComponentTokenResult, horizontal: boolean, complete: boolean): SceneNode {
  const line = figma.createRectangle();
  line.name = 'Connector';
  line.resize(horizontal ? 24 : 2, horizontal ? 2 : 16);
  line.cornerRadius = 1;
  line.fills = [paint(tokens, `stepper/line/${complete ? 'complete' : 'default'}`)];
  if (horizontal) return line;

  const guide = figma.createFrame();
  guide.name = 'Connector';
  guide.layoutMode = 'HORIZONTAL';
  guide.layoutSizingHorizontal = 'FIXED';
  guide.layoutSizingVertical = 'HUG';
  guide.resize(STEPPER_MARKER_SIZE, line.height);
  guide.primaryAxisAlignItems = 'CENTER';
  guide.fills = [];
  guide.appendChild(line);
  return guide;
}

function createStepper(tokens: ComponentTokenResult, font: FontName, orientation: 'Horizontal' | 'Vertical', current: '1' | '2' | '3', status: 'Default' | 'Error'): ComponentNode {
  const component = figma.createComponent();
  component.name = `Orientation=${orientation}, Current=${current}, Status=${status}`;
  component.layoutMode = orientation === 'Horizontal' ? 'HORIZONTAL' : 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'AUTO';
  component.counterAxisAlignItems = orientation === 'Horizontal' ? 'CENTER' : 'MIN';
  component.itemSpacing = 8;
  component.fills = [];
  for (let step = 1; step <= 3; step += 1) {
    const state = status === 'Error' && step === Number(current) ? 'error' : step < Number(current) ? 'complete' : step === Number(current) ? 'current' : 'upcoming';
    if (step > 1) {
      component.appendChild(createStepperConnector(tokens, orientation === 'Horizontal', step <= Number(current)));
    }
    const item = figma.createFrame();
    item.layoutMode = 'HORIZONTAL';
    item.primaryAxisSizingMode = 'AUTO';
    item.counterAxisSizingMode = 'AUTO';
    item.counterAxisAlignItems = 'CENTER';
    item.itemSpacing = 8;
    item.fills = [];
    const indicator = figma.createFrame();
    indicator.layoutMode = 'HORIZONTAL';
    styleStepperMarker(indicator);
    indicator.fills = [paint(tokens, `stepper/indicator/${state}`)];
    const indicatorContent = state === 'complete' || state === 'error'
      ? semanticIcon(tokens, font, state === 'complete' ? 'check' : 'error', 12, `stepper/indicator-content/${state}`, state === 'complete' ? '✓' : '!')
      : textNode(String(step), font, 12, paint(tokens, `stepper/indicator-content/${state}`));
    indicatorContent.name = 'Indicator content';
    indicator.appendChild(indicatorContent);
    item.appendChild(indicator);
    const title = textNode(`Step ${step}`, font, 13, paint(tokens, `stepper/content/${state}`));
    title.name = 'Title';
    item.appendChild(title);
    component.appendChild(item);
  }
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function createNotification(tokens: ComponentTokenResult, regular: FontName, medium: FontName, tone: 'Neutral' | 'Success' | 'Warning' | 'Error' | 'Info', state: 'Read' | 'Unread', action: boolean): ComponentNode {
  const component = figma.createComponent();
  component.name = `Tone=${tone}, State=${state}, Action=${action ? 'True' : 'False'}`;
  populateNotification(component, tokens, regular, medium, tone, state, action);
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function populateNotification(component: ComponentNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, tone: 'Neutral' | 'Success' | 'Warning' | 'Error' | 'Info', state: 'Read' | 'Unread', action: boolean): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(400, 10);
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisAlignItems = 'MIN';
  component.itemSpacing = 12;
  component.paddingLeft = 16;
  component.paddingRight = 16;
  component.paddingTop = 14;
  component.paddingBottom = 14;
  component.fills = [paint(tokens, `notification-item/container/${state.toLowerCase()}`)];
  component.strokes = [paint(tokens, 'notification-item/border/default')];
  component.strokeBottomWeight = 1;
  component.appendChild(semanticIcon(tokens, medium, tone === 'Neutral' ? 'info' : tone.toLowerCase(), 20, `notification-item/icon/${tone.toLowerCase()}`, tone === 'Error' ? '!' : 'i'));
  const content = figma.createFrame();
  content.name = 'Content';
  content.layoutMode = 'VERTICAL';
  content.primaryAxisSizingMode = 'AUTO';
  content.counterAxisSizingMode = 'FIXED';
  content.resize(336, 10);
  content.primaryAxisSizingMode = 'AUTO';
  content.itemSpacing = 5;
  content.fills = [];
  component.appendChild(content);
  const title = textNode(`${tone} notification`, medium, 14, paint(tokens, 'notification-item/content/title'));
  title.name = 'Title';
  content.appendChild(title);
  const body = textNode('A useful update with supporting information and timestamp.', regular, 13, paint(tokens, 'notification-item/content/body'));
  body.name = 'Body';
  body.textAutoResize = 'HEIGHT';
  body.resize(336, body.height);
  content.appendChild(body);
  if (action) {
    const actionText = textNode('View details', medium, 13, paint(tokens, 'notification-item/content/action'));
    actionText.name = 'Action';
    content.appendChild(actionText);
  }
}

function createProjectPattern(
  page: PageNode, tokens: ComponentTokenResult, font: FontName,
  family: 'Table Toolbar' | 'Site Header' | 'Lead Form' | 'Bottom Navigation' | 'Navigation Link' | 'Pricing Card' | 'Contact Form', variant: string,
): ComponentNode {
  const component = figma.createComponent();
  component.name = variant;
  const vertical = ['Lead Form', 'Pricing Card', 'Contact Form'].includes(family) || variant === 'Layout=Mobile menu open';
  const width = family === 'Table Toolbar' ? 660 : variant === 'Layout=Desktop' ? 960 : 390;
  component.layoutMode = vertical ? 'VERTICAL' : 'HORIZONTAL';
  component.resize(width, 64);
  component.layoutSizingHorizontal = 'FIXED';
  component.layoutSizingVertical = 'HUG';
  component.paddingLeft = component.paddingRight = 16;
  component.paddingTop = component.paddingBottom = 12;
  component.itemSpacing = 12;
  component.counterAxisAlignItems = vertical ? 'MIN' : 'CENTER';
  component.fills = [paint(tokens, 'dashboard-template/header/default')];
  component.strokes = [paint(tokens, 'dashboard-template/border/default')];
  component.strokeWeight = 1;
  component.cornerRadius = 8;

  function add(setName: string, properties: Record<string, string>, label: string, fill = false): InstanceNode {
    const item = nestedInstance(page, setName, properties);
    if (!item) throw new Error(`Missing ${setName} variant for ${family}: ${Object.values(properties).join(', ')}.`);
    item.name = label;
    overrideInstanceLabel(item, label);
    component.appendChild(item);
    if (fill) {
      item.minWidth = null;
      item.layoutSizingHorizontal = 'FILL';
    }
    return item;
  }
  const button = (label: string, type = 'Primary') => add('Button', { Type: type, State: 'Default', Size: 'Medium' }, label);
  if (family === 'Navigation Link') {
    component.layoutSizingHorizontal = 'HUG';
    component.minHeight = 44;
    component.cornerRadius = 4;
    component.fills = [];
    component.strokes = [];
    const state = variant.slice('State='.length);
    const label = textNode('Navigation link', font, 14, paint(tokens,
      state === 'Default' ? 'dashboard-template/content/title' : 'breadcrumb/content/hover'));
    label.name = 'Label';
    if (state === 'Current') label.textDecoration = 'UNDERLINE';
    if (state === 'Focus') component.strokes = [paint(tokens, 'focus-ring/default')];
    component.appendChild(label);
  } else if (family === 'Pricing Card') {
    const featured = variant === 'Emphasis=Featured';
    if (featured) component.strokes = [paint(tokens, 'button/outline/border/default')];
    for (const [name, label, size] of [
      ['Title', featured ? 'Pro' : 'Starter', 18],
      ['Price', featured ? '$49' : '$19', 28],
      ['Billing', 'USD / month, billed monthly', 13],
      ['Feature', 'Shared workspace and team access', 14],
      ['Feature', featured ? 'Advanced reporting and priority support' : 'Core reports and email support', 14],
    ] as const) {
      const text = textNode(label, font, size, paint(tokens, name === 'Title' || name === 'Price'
        ? 'dashboard-template/content/title' : 'dashboard-template/content/body'));
      text.name = name;
      component.appendChild(text);
      text.textAutoResize = 'HEIGHT';
      text.layoutSizingHorizontal = 'FILL';
    }
    const cta = button(featured ? 'Choose Pro' : 'Choose Starter', featured ? 'Primary' : 'Outline');
    cta.layoutSizingHorizontal = 'FILL';
  } else if (family === 'Contact Form') {
    const state = variant.slice('State='.length);
    if (state === 'Success' || state === 'Error') {
      const alert = add('Alert', { Status: state }, state === 'Success' ? 'Confirmation' : 'Submission error', true);
      const title = alert.findOne(node => node.type === 'TEXT' && node.name === 'Title');
      const body = alert.findOne(node => node.type === 'TEXT' && node.name === 'Body');
      if (title?.type === 'TEXT') title.characters = state === 'Success' ? 'Message sent' : 'Message could not be sent';
      if (body?.type === 'TEXT') body.characters = state === 'Success' ? 'We’ll reply to the email you provided.' : 'Your message is still here. Try again.';
    }
    if (state !== 'Success') {
      for (const [kind, label] of [['Input', 'Name'], ['Input', 'Email'], ['Textarea', 'Message']] as const) {
        const field = add('Form Field', { Type: kind, State: 'Default', Layout: 'Vertical' }, label, true);
        const helper = field.findOne(node => node.name === 'Helper');
        if (helper) helper.visible = false;
      }
      const privacy = add('Navigation Link', { State: 'Default' }, 'Privacy policy');
      privacy.name = 'Privacy policy link';
      if (state === 'Submitting') {
        add('Spinner', { Tone: 'Primary', Size: 'Medium' }, 'Sending indicator');
        add('Button', { Type: 'Primary', State: 'Disabled', Size: 'Medium' }, 'Sending…');
      } else button(state === 'Error' ? 'Try again' : 'Send message');
    } else button('Done');
  } else if (family === 'Table Toolbar') {
    for (const [type, label] of [['Input', 'Search records'], ['Select', 'All statuses']] as const) {
      const field = add(type, { State: 'Default', Size: 'Medium' }, label, type === 'Input');
      const fieldLabel = field.findOne(node => node.name === 'Label');
      if (fieldLabel) fieldLabel.visible = false;
      const value = field.findOne(node => node.type === 'TEXT' && node.name === 'Value');
      if (value?.type === 'TEXT') value.characters = label;
      if (type === 'Select') field.resize(152, field.height);
    }
    button('Create record');
  } else if (family === 'Site Header') {
    const brand = textNode('Brand', font, 20, paint(tokens, 'dashboard-template/content/title'));
    brand.name = 'Brand';
    component.appendChild(brand);
    if (vertical) {
      for (const label of ['Product', 'Pricing', 'Contact']) {
        add('Navigation Link', { State: 'Default' }, label, true);
      }
      button('Request a demo');
    } else if (variant === 'Layout=Desktop') {
      component.primaryAxisAlignItems = 'SPACE_BETWEEN';
      for (const label of ['Product', 'Pricing', 'Contact']) add('Navigation Link', { State: 'Default' }, label);
      button('Request a demo');
    } else {
      component.primaryAxisAlignItems = 'SPACE_BETWEEN';
      button('Menu', 'Outline');
    }
  } else if (family === 'Lead Form') {
    if (variant === 'State=Success') {
      const alert = add('Alert', { Status: 'Success' }, 'Submission confirmation', true);
      const title = alert.findOne(node => node.type === 'TEXT' && node.name === 'Title');
      const body = alert.findOne(node => node.type === 'TEXT' && node.name === 'Body');
      if (title?.type === 'TEXT') title.characters = 'Thanks for reaching out';
      if (body?.type === 'TEXT') body.characters = 'We’ll get back to you soon.';
    } else {
      for (const label of ['Name', 'Work email']) {
        const state = variant === 'State=Error' && label === 'Work email' ? 'Error' : 'Default';
        const field = add('Form Field', { Type: 'Input', State: state, Layout: 'Vertical' }, label, true);
        const helper = field.findOne(node => node.type === 'TEXT' && node.name === 'Helper');
        if (helper?.type === 'TEXT') {
          if (state === 'Error') helper.characters = 'Enter a valid work email address.';
          else helper.visible = false;
        }
      }
      button('Request a demo');
    }
  } else {
    component.counterAxisAlignItems = 'CENTER';
    for (const label of ['Home', 'Activity', 'Profile']) {
      const state = variant === `Selected=${label}` ? 'Selected' : 'Default';
      const item = add('Tab Item', { Orientation: 'Horizontal', State: state, Size: 'Medium' }, label, true);
      item.primaryAxisAlignItems = 'CENTER';
      item.minHeight = 44;
    }
  }
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

function linkExistingSiteHeaderNavigation(page: PageNode): void {
  const header = componentSet(page, 'Site Header');
  for (const variant of header?.children ?? []) {
    if (variant.type !== 'COMPONENT') continue;
    for (const child of [...variant.children]) {
      if (child.type !== 'INSTANCE' || !['Product', 'Pricing', 'Contact'].includes(child.name)) continue;
      const source = child.getPluginData('decision-den-source-set');
      if (source !== 'Button' && source !== 'Menu Item') continue;
      const link = nestedInstance(page, 'Navigation Link', { State: 'Default' });
      if (!link) continue;
      const label = child.findOne(node => node.type === 'TEXT' && node.name === 'Label');
      link.name = child.name;
      overrideInstanceLabel(link, label?.type === 'TEXT' ? label.characters : child.name);
      variant.insertChild(variant.children.indexOf(child), link);
      if (variant.layoutMode === 'VERTICAL') link.layoutSizingHorizontal = 'FILL';
      child.remove();
    }
  }
}

function addCompositeComponentSets(page: PageNode, root: FrameNode, tokens: ComponentTokenResult, bodyFamily: string, resolveFont: FontResolver, shouldCreate: (name: string) => boolean): void {
  const regular = resolveFont(bodyFamily, 400);
  const medium = resolveFont(bodyFamily, 500);
  if (shouldCreate('Form Field')) {
    const nodes: ComponentNode[] = [];
    for (const type of ['Input', 'Select', 'Textarea'] as const) for (const state of ['Default', 'Focus', 'Error', 'Disabled'] as const) for (const layout of ['Vertical', 'Horizontal'] as const) nodes.push(createFormField(page, tokens, regular, medium, type, state, layout));
    configureSet(figma.combineAsVariants(nodes, root), 'Form Field');
  }
  if (shouldCreate('Data Table')) {
    const nodes: ComponentNode[] = [];
    for (const density of ['Compact', 'Comfortable'] as const) for (const state of ['Default', 'Loading', 'Empty', 'Error'] as const) nodes.push(createDataTable(page, tokens, regular, density, state));
    configureSet(figma.combineAsVariants(nodes, root), 'Data Table');
  }
  if (shouldCreate('Modal')) {
    const nodes: ComponentNode[] = [];
    for (const type of ['Confirmation', 'Destructive', 'Information', 'Form'] as const) for (const size of ['Small', 'Medium', 'Large'] as const) nodes.push(createModal(page, tokens, regular, medium, type, size));
    configureSet(figma.combineAsVariants(nodes, root), 'Modal');
  }
  if (shouldCreate('Command Palette')) {
    configureSet(figma.combineAsVariants((['Empty', 'Populated', 'Loading', 'No-results'] as const).map((state) => createCommandPalette(page, tokens, regular, state)), root), 'Command Palette');
  }
  if (shouldCreate('Stepper')) {
    const nodes: ComponentNode[] = [];
    for (const orientation of ['Horizontal', 'Vertical'] as const) for (const current of ['1', '2', '3'] as const) for (const status of ['Default', 'Error'] as const) nodes.push(createStepper(tokens, medium, orientation, current, status));
    configureSet(figma.combineAsVariants(nodes, root), 'Stepper');
  }
  for (const [family, variants] of [
    ['Table Toolbar', ['Layout=Default']],
    ['Navigation Link', ['State=Default', 'State=Current', 'State=Hover', 'State=Focus']],
    ['Pricing Card', ['Emphasis=Standard', 'Emphasis=Featured']],
    ['Contact Form', ['State=Default', 'State=Submitting', 'State=Error', 'State=Success']],
    ['Site Header', ['Layout=Desktop', 'Layout=Mobile', 'Layout=Mobile menu open']],
    ['Lead Form', ['State=Default', 'State=Error', 'State=Success']],
    ['Bottom Navigation', ['Selected=Home', 'Selected=Activity', 'Selected=Profile']],
  ] as const) {
    if (!shouldCreate(family)) continue;
    const pattern = figma.combineAsVariants(variants.map(variant => createProjectPattern(page, tokens, regular, family, variant)), root);
    configureSet(pattern, family);
  }
  if (shouldCreate('Notification Item')) {
    const nodes: ComponentNode[] = [];
    for (const tone of ['Neutral', 'Success', 'Warning', 'Error', 'Info'] as const) for (const state of ['Read', 'Unread'] as const) for (const action of [false, true]) nodes.push(createNotification(tokens, regular, medium, tone, state, action));
    configureSet(figma.combineAsVariants(nodes, root), 'Notification Item');
  }
}

function populateDashboardScreen(
  component: ComponentNode | FrameNode,
  page: PageNode,
  tokens: ComponentTokenResult,
  regular: FontName,
  semibold: FontName,
  state: 'Default' | 'Loading' | 'Empty' | 'Error',
): void {
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(1440, 900);
  component.fills = [paint(tokens, 'dashboard-template/page/default')];

  const sidebar = figma.createFrame();
  sidebar.name = 'Sidebar';
  sidebar.layoutMode = 'VERTICAL';
  sidebar.primaryAxisSizingMode = 'FIXED';
  sidebar.counterAxisSizingMode = 'FIXED';
  sidebar.resize(240, 900);
  sidebar.itemSpacing = 8;
  sidebar.paddingLeft = 16;
  sidebar.paddingRight = 16;
  sidebar.paddingTop = 24;
  sidebar.paddingBottom = 24;
  sidebar.fills = [paint(tokens, 'dashboard-template/sidebar/default')];
  sidebar.strokes = [paint(tokens, 'dashboard-template/border/default')];
  sidebar.strokeRightWeight = 1;
  component.appendChild(sidebar);

  const brand = textNode('Product', semibold, 20, paint(tokens, 'dashboard-template/content/title'));
  brand.name = 'Product name';
  sidebar.appendChild(brand);
  const navigation = figma.createFrame();
  navigation.name = 'Primary navigation';
  navigation.layoutMode = 'VERTICAL';
  navigation.primaryAxisSizingMode = 'AUTO';
  navigation.counterAxisSizingMode = 'FIXED';
  navigation.resize(208, 10);
  navigation.itemSpacing = 4;
  navigation.fills = [];
  sidebar.appendChild(navigation);
  ['Dashboard', 'Analytics', 'Customers', 'Projects', 'Settings'].forEach((label, index) => {
    const item = nestedInstance(page, 'Sidebar Item', {
      Layout: 'Expanded', State: index === 0 ? 'Active' : 'Default',
    });
    if (!item) return;
    item.name = `${label} navigation item`;
    overrideInstanceLabel(item, label);
    navigation.appendChild(item);
  });
  navigation.layoutSizingVertical = 'HUG';
  navigation.clipsContent = false;

  const main = figma.createFrame();
  main.name = 'Main';
  main.layoutMode = 'VERTICAL';
  main.primaryAxisSizingMode = 'FIXED';
  main.counterAxisSizingMode = 'FIXED';
  main.resize(1200, 900);
  main.fills = [paint(tokens, 'dashboard-template/content/default')];
  component.appendChild(main);

  const header = figma.createFrame();
  header.name = 'Header';
  header.layoutMode = 'HORIZONTAL';
  header.primaryAxisSizingMode = 'FIXED';
  header.counterAxisSizingMode = 'FIXED';
  header.primaryAxisAlignItems = 'SPACE_BETWEEN';
  header.counterAxisAlignItems = 'CENTER';
  header.resize(1200, 72);
  header.paddingLeft = 32;
  header.paddingRight = 32;
  header.fills = [paint(tokens, 'dashboard-template/header/default')];
  header.strokes = [paint(tokens, 'dashboard-template/border/default')];
  header.strokeBottomWeight = 1;
  main.appendChild(header);
  const workspace = textNode('Workspace', semibold, 15, paint(tokens, 'dashboard-template/content/title'));
  workspace.name = 'Workspace name';
  header.appendChild(workspace);
  const account = figma.createFrame();
  account.name = 'Account menu';
  account.layoutMode = 'HORIZONTAL';
  account.primaryAxisSizingMode = 'AUTO';
  account.counterAxisSizingMode = 'AUTO';
  account.counterAxisAlignItems = 'CENTER';
  account.itemSpacing = 8;
  account.fills = [];
  const profile = textNode('Account', regular, 14, paint(tokens, 'dashboard-template/content/body'));
  profile.name = 'Account label';
  account.appendChild(profile);
  const avatar = nestedInstance(page, 'Avatar', { Type: 'Initials', Size: 'Small', Status: 'None' });
  if (avatar) {
    avatar.name = 'Account avatar';
    account.appendChild(avatar);
  }
  header.appendChild(account);

  const content = figma.createFrame();
  content.name = 'Dashboard content';
  content.layoutMode = 'VERTICAL';
  content.primaryAxisSizingMode = 'FIXED';
  content.counterAxisSizingMode = 'FIXED';
  content.resize(1200, 828);
  content.itemSpacing = 24;
  content.paddingLeft = 32;
  content.paddingRight = 32;
  content.paddingTop = 32;
  content.paddingBottom = 32;
  content.fills = [];
  main.appendChild(content);

  const titleRow = figma.createFrame();
  titleRow.name = 'Page heading';
  titleRow.layoutMode = 'HORIZONTAL';
  titleRow.primaryAxisSizingMode = 'FIXED';
  titleRow.counterAxisSizingMode = 'AUTO';
  titleRow.primaryAxisAlignItems = 'SPACE_BETWEEN';
  titleRow.counterAxisAlignItems = 'CENTER';
  titleRow.resize(1136, 10);
  titleRow.counterAxisSizingMode = 'AUTO';
  titleRow.fills = [];
  content.appendChild(titleRow);
  const headingCopy = figma.createFrame();
  headingCopy.name = 'Heading copy';
  headingCopy.layoutMode = 'VERTICAL';
  headingCopy.primaryAxisSizingMode = 'AUTO';
  headingCopy.counterAxisSizingMode = 'AUTO';
  headingCopy.itemSpacing = 4;
  headingCopy.fills = [];
  titleRow.appendChild(headingCopy);
  const title = textNode('Dashboard', semibold, 28, paint(tokens, 'dashboard-template/content/title'));
  title.name = 'Page title';
  headingCopy.appendChild(title);
  const subtitle = textNode('Monitor performance and recent activity.', regular, 14, paint(tokens, 'dashboard-template/content/body'));
  subtitle.name = 'Page description';
  headingCopy.appendChild(subtitle);
  const action = nestedInstance(page, 'Button', { Type: 'Primary', State: 'Default', Size: 'Medium' });
  if (action) {
    action.name = 'Primary page action';
    overrideInstanceLabel(action, 'Create new');
    titleRow.appendChild(action);
  }

  const stats = figma.createFrame();
  stats.name = 'Key metrics';
  stats.layoutMode = 'HORIZONTAL';
  stats.primaryAxisSizingMode = 'FIXED';
  stats.counterAxisSizingMode = 'AUTO';
  stats.itemSpacing = 16;
  stats.resize(1136, 10);
  stats.fills = [];
  content.appendChild(stats);
  for (let index = 0; index < 4; index += 1) {
    const card = state === 'Loading'
      ? nestedInstance(page, 'Skeleton', { Type: 'Card', Size: 'Medium' })
      : nestedInstance(page, 'Stat Card', { Tone: 'Neutral', Elevation: 'Default', Size: 'Standard' });
    if (!card) continue;
    card.name = state === 'Loading' ? `Metric skeleton ${index + 1}` : `Metric ${index + 1}`;
    card.resize(272, card.height);
    stats.appendChild(card);
  }

  if (state === 'Error') {
    const alert = nestedInstance(page, 'Alert', { Status: 'Error' });
    if (alert) {
      alert.name = 'Dashboard error';
      alert.resize(1136, alert.height);
      content.appendChild(alert);
    }
  }
  const table = nestedInstance(page, 'Data Table', { Density: 'Comfortable', State: state });
  if (table) {
    table.name = 'Dashboard data';
    table.resize(1136, table.height);
    content.appendChild(table);
  }
}

function createDashboardTemplate(
  page: PageNode, tokens: ComponentTokenResult, regular: FontName, semibold: FontName,
  state: 'Default' | 'Loading' | 'Empty' | 'Error',
): ComponentNode {
  const component = figma.createComponent();
  component.name = `State=${state}`;
  populateDashboardScreen(component, page, tokens, regular, semibold, state);
  component.description = 'Accessible desktop dashboard template composed from generated Decision Studio components.';
  component.setPluginData('owner', LIBRARY_MARKER);
  return component;
}

export const SAAS_STARTER_OWNER = 'decision-studio-saas-admin-starter';

function addTemplateComponentSets(
  page: PageNode,
  root: FrameNode,
  tokens: ComponentTokenResult,
  bodyFamily: string,
  resolveFont: FontResolver,
): void {
  if (hasComponentSet(page, 'Dashboard Template')) return;
  const regular = resolveFont(bodyFamily, 400);
  const semibold = resolveFont(bodyFamily, 600);
  const variants = (['Default', 'Loading', 'Empty', 'Error'] as const)
    .map((state) => createDashboardTemplate(page, tokens, regular, semibold, state));
  const set = figma.combineAsVariants(variants, root);
  configureSet(set, 'Dashboard Template', 1504);
  set.description = `${set.description}\n\nAccessibility: Use semantic landmarks for navigation, header, main content, headings, status messages, and the data region. Preserve logical focus order.`;
}

function populateCard(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, elevation: 'Default' | 'Raised'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(320, 10);
  component.itemSpacing = 12;
  component.paddingLeft = 20;
  component.paddingRight = 20;
  component.paddingTop = 20;
  component.paddingBottom = 20;
  component.cornerRadius = 12;
  component.fills = [paint(tokens, `card/container/${elevation.toLowerCase()}`)];
  component.strokes = [paint(tokens, 'card/border/default')];
  component.strokeWeight = 1;
  const header = figma.createFrame();
  header.name = 'Header';
  header.layoutMode = 'HORIZONTAL';
  header.primaryAxisSizingMode = 'FIXED';
  header.counterAxisSizingMode = 'AUTO';
  header.primaryAxisAlignItems = 'SPACE_BETWEEN';
  header.counterAxisAlignItems = 'CENTER';
  header.resize(280, 10);
  header.fills = [];
  component.appendChild(header);
  const title = textNode('Card title', medium, 18, paint(tokens, 'card/content/title'));
  title.name = 'Title';
  header.appendChild(title);
  const more = semanticIcon(tokens, regular, 'more', 18, 'card/icon/default', '•••');
  more.name = 'More actions';
  header.appendChild(iconHitTarget(more, 'More actions target'));
  const body = textNode('Use cards to group related content and actions.', regular, 14, paint(tokens, 'card/content/body'));
  body.name = 'Body';
  body.textAutoResize = 'HEIGHT';
  body.resize(280, body.height);
  component.appendChild(body);
  const action = nestedInstance(page, 'Button', { Type: 'Tertiary', State: 'Default', Size: 'Small' });
  if (action) {
    action.name = 'Card action';
    overrideInstanceLabel(action, 'View details');
    component.appendChild(action);
  }
}

function populateDialog(component: ComponentNode, page: PageNode, tokens: ComponentTokenResult, regular: FontName, medium: FontName, size: 'Small' | 'Medium' | 'Large'): void {
  for (const child of [...component.children]) child.remove();
  const width = size === 'Small' ? 400 : size === 'Medium' ? 520 : 640;
  component.layoutMode = 'VERTICAL';
  component.primaryAxisSizingMode = 'AUTO';
  component.counterAxisSizingMode = 'FIXED';
  component.resize(width, 10);
  component.itemSpacing = 20;
  component.paddingLeft = 24;
  component.paddingRight = 24;
  component.paddingTop = 24;
  component.paddingBottom = 24;
  component.cornerRadius = 16;
  component.fills = [paint(tokens, 'dialog/container/default')];
  component.strokes = [paint(tokens, 'dialog/border/default')];
  component.strokeWeight = 1;
  const header = figma.createFrame();
  header.name = 'Header';
  header.layoutMode = 'HORIZONTAL';
  header.primaryAxisSizingMode = 'FIXED';
  header.counterAxisSizingMode = 'AUTO';
  header.primaryAxisAlignItems = 'SPACE_BETWEEN';
  header.counterAxisAlignItems = 'CENTER';
  header.resize(width - 48, 10);
  header.fills = [];
  component.appendChild(header);
  const title = textNode('Dialog title', medium, 20, paint(tokens, 'dialog/content/title'));
  title.name = 'Title';
  header.appendChild(title);
  const close = semanticIcon(tokens, regular, 'close', 20, 'dialog/icon/default', '×');
  close.name = 'Close';
  header.appendChild(iconHitTarget(close, 'Close action'));
  const body = textNode('Explain the decision clearly and provide focused actions.', regular, 14, paint(tokens, 'dialog/content/body'));
  body.name = 'Body';
  body.textAutoResize = 'HEIGHT';
  body.resize(width - 48, body.height);
  component.appendChild(body);
  const actions = figma.createFrame();
  actions.name = 'Actions';
  actions.layoutMode = 'HORIZONTAL';
  actions.primaryAxisSizingMode = 'FIXED';
  actions.counterAxisSizingMode = 'AUTO';
  actions.primaryAxisAlignItems = 'MAX';
  actions.counterAxisAlignItems = 'CENTER';
  actions.itemSpacing = 12;
  actions.resize(width - 48, 10);
  actions.fills = [];
  component.appendChild(actions);
  for (const [label, type] of [['Cancel', 'Outline'], ['Confirm', 'Primary']] as const) {
    const action = nestedInstance(page, 'Button', { Type: type, State: 'Default', Size: 'Medium' });
    if (action) {
      action.name = `${label} action`;
      overrideInstanceLabel(action, label);
      actions.appendChild(action);
    }
  }
}

function populateMenuItem(component: ComponentNode, tokens: ComponentTokenResult, font: FontName, state: 'Default' | 'Hover' | 'Selected' | 'Disabled' | 'Destructive', size: 'Small' | 'Medium'): void {
  for (const child of [...component.children]) child.remove();
  component.layoutMode = 'HORIZONTAL';
  component.primaryAxisSizingMode = 'FIXED';
  component.counterAxisSizingMode = 'AUTO';
  component.resize(size === 'Small' ? 220 : 260, 10);
  component.primaryAxisAlignItems = 'SPACE_BETWEEN';
  component.counterAxisAlignItems = 'CENTER';
  component.paddingLeft = size === 'Small' ? 10 : 12;
  component.paddingRight = size === 'Small' ? 10 : 12;
  component.paddingTop = size === 'Small' ? 7 : 9;
  component.paddingBottom = size === 'Small' ? 7 : 9;
  component.cornerRadius = 6;
  component.fills = [paint(tokens, `menu-item/container/${state.toLowerCase()}`)];
  const contentState = state === 'Disabled' ? 'disabled' : state === 'Destructive' ? 'destructive' : 'default';
  const leading = figma.createFrame();
  leading.name = 'Content';
  leading.layoutMode = 'HORIZONTAL';
  leading.primaryAxisSizingMode = 'AUTO';
  leading.counterAxisSizingMode = 'AUTO';
  leading.counterAxisAlignItems = 'CENTER';
  leading.itemSpacing = 8;
  leading.fills = [];
  const icon = semanticIcon(tokens, font, state === 'Destructive' ? 'trash' : 'edit', 16, `menu-item/content/${contentState}`, state === 'Destructive' ? '!' : '□');
  icon.name = 'Leading icon';
  leading.appendChild(icon);
  const label = textNode(state === 'Destructive' ? 'Delete item' : 'Menu item', font, 14, paint(tokens, `menu-item/content/${contentState}`));
  label.name = 'Label';
  leading.appendChild(label);
  component.appendChild(leading);
  if (state === 'Selected') {
    const check = semanticIcon(tokens, font, 'check', 16, 'menu-item/content/default', '✓');
    check.name = 'Selected indicator';
    component.appendChild(check);
  } else {
    const shortcut = textNode('⌘K', font, 11, paint(tokens, `menu-item/content/${contentState}`));
    shortcut.name = 'Shortcut';
    component.appendChild(shortcut);
  }
}

function reconcileCompositeStructures(page: PageNode, tokens: ComponentTokenResult, bodyFamily: string, resolveFont: FontResolver, onlySets?: ReadonlySet<string>): void {
  const regular = resolveFont(bodyFamily, 400);
  const medium = resolveFont(bodyFamily, 500);
  const components = page
    .findAll((node) => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)
    .filter((node): node is ComponentNode => node.type === 'COMPONENT');
  for (const component of components) {
    const setName = component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '';
    if (onlySets && !onlySets.has(setName)) continue;
    if (FOCUSABLE_COMPONENT_SETS.has(setName) && variantValue(component, 'State') === 'Focus') continue;
    // Rebuilding a previously slotted component removes nested overrides.
    if (expectedSlots(setName).length && ownedSlots(component).length) continue;
    if (setName === 'Dashboard Template') {
      // Templates are on hold; preserve existing template structures.
      continue;
    } else if (setName === 'Button') {
      const type = variantValue(component, 'Type') as 'Primary' | 'Secondary' | 'Outline' | 'Tertiary' | 'Destructive' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Pressed' | 'Disabled' | undefined;
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | 'Large' | undefined;
      if (type && state && size) populateButton(component, tokens, medium, type, state, size);
    } else if (setName === 'Card') {
      const elevation = variantValue(component, 'Elevation') as 'Default' | 'Raised' | undefined;
      if (elevation) populateCard(component, page, tokens, regular, medium, elevation);
    } else if (setName === 'Dialog') {
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | 'Large' | undefined;
      if (size) populateDialog(component, page, tokens, regular, medium, size);
    } else if (setName === 'Menu Item') {
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Selected' | 'Disabled' | 'Destructive' | undefined;
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | undefined;
      if (state && size) populateMenuItem(component, tokens, regular, state, size);
    } else if (setName === 'Input' || setName === 'Select') {
      const state = variantValue(component, 'State');
      const field = component.findOne((node) => node.type === 'FRAME' && node.name === 'Field');
      const value = component.findOne((node) => node.type === 'TEXT' && node.name === 'Value');
      if (value?.type === 'TEXT') value.characters = setName === 'Select' ? state === 'Disabled' ? 'Selection unavailable' : 'Select an option' : state === 'Disabled' ? 'Disabled value' : state === 'Error' ? 'Invalid value' : 'Enter a value';
      if (field?.type === 'FRAME') {
        field.primaryAxisAlignItems = 'SPACE_BETWEEN';
        let leading = field.findOne((node) => node.name === 'Leading accessory');
        if (!leading) {
          leading = semanticIcon(tokens, regular, 'search', 16, `${setName.toLowerCase()}/icon/default`, '');
          leading.name = 'Leading accessory';
          leading.visible = false;
          field.insertChild(0, leading);
        }
        const leadingVisible = booleanProperty(component, 'Leading accessory');
        if (leadingVisible) setComponentReferences(leading, { ...(leading.componentPropertyReferences ?? {}), visible: leadingVisible });
        const oldStateIcons = field.findAll((node) =>
          node.name === 'State icon' || node.name === 'Chevron' || node.name === 'Trailing accessory');
        for (const oldStateIcon of oldStateIcons) oldStateIcon.remove();
        if (state === 'Error') {
          const error = semanticIcon(tokens, regular, 'error', 16, `${setName.toLowerCase()}/icon/error`, '!');
          error.name = 'Trailing accessory';
          field.appendChild(error);
        } else if (setName === 'Select') {
          const trailing = selectChevron(tokens, regular);
          trailing.name = 'Trailing accessory';
          field.appendChild(trailing);
        } else {
          const trailing = semanticIcon(tokens, regular, 'chevron-right', 16, 'input/icon/default', '');
          trailing.name = 'Trailing accessory';
          trailing.visible = false;
          field.appendChild(trailing);
        }
        const trailing = field.findOne((node) => node.name === 'Trailing accessory');
        const trailingVisible = booleanProperty(component, 'Trailing accessory', setName === 'Select');
        if (trailing && trailingVisible && state !== 'Error') setComponentReferences(trailing, { ...(trailing.componentPropertyReferences ?? {}), visible: trailingVisible });
      }
    } else if (setName === 'Textarea') {
      const state = variantValue(component, 'State');
      const field = component.findOne((node) => node.type === 'FRAME' && node.name === 'Field');
      const value = component.findOne((node) => node.type === 'TEXT' && node.name === 'Value');
      if (field?.type === 'FRAME') {
        field.layoutMode = 'HORIZONTAL';
        field.primaryAxisSizingMode = 'FIXED';
        field.counterAxisSizingMode = 'FIXED';
        field.primaryAxisAlignItems = 'SPACE_BETWEEN';
        field.counterAxisAlignItems = 'MIN';
      }
      if (value?.type === 'TEXT') {
        value.characters = state === 'Disabled' ? 'Message unavailable' : state === 'Error' ? 'Review this message' : 'Enter a longer message…';
        value.textAutoResize = 'HEIGHT';
        value.resize(Math.max(120, component.width - 48), value.height);
      }
      if (state === 'Error' && field?.type === 'FRAME') {
        const error = semanticIcon(tokens, regular, 'error', 16, 'textarea/icon/error', '!');
        error.name = 'State icon';
        field.appendChild(error);
      }
    } else if (setName === 'Checkbox' && variantValue(component, 'Selected') === 'True') {
      const indicator = component.findOne((node) => node.type === 'FRAME' && node.name === 'Indicator');
      if (indicator?.type === 'FRAME') {
        const selection = indicator.findOne((node) => node.name === 'Selection');
        if (selection) selection.remove();
        const check = semanticIcon(tokens, regular, 'check', 14, 'checkbox/icon/selected', '✓');
        check.name = 'Selection';
        check.x = 3;
        check.y = 3;
        indicator.appendChild(check);
      }
    } else if (setName === 'Badge') {
      const tone = variantValue(component, 'Tone');
      const existingDot = component.findOne((node) => node.name === 'Tone indicator');
      if (existingDot) existingDot.remove();
      if (tone && !['Neutral', 'Primary'].includes(tone)) {
        const dot = figma.createEllipse();
        dot.name = 'Tone indicator';
        dot.resize(6, 6);
        dot.fills = [paint(tokens, `badge/${tone.toLowerCase()}/content`)];
        component.insertChild(0, dot);
      }
    } else if (setName === 'Progress') {
      const type = variantValue(component, 'Type') as 'Linear' | 'Circular' | undefined;
      const state = variantValue(component, 'State') as 'Determinate' | 'Indeterminate' | 'Success' | 'Error' | undefined;
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | 'Large' | undefined;
      if (type && state && size) populateProgress(component, tokens, medium, type, state, size);
    } else if (setName === 'Spinner') {
      const tone = variantValue(component, 'Tone') as 'Neutral' | 'Primary' | 'Inverse' | undefined;
      const size = variantValue(component, 'Size') as 'XS' | 'Small' | 'Medium' | 'Large' | 'XL' | undefined;
      if (tone && size) populateSpinner(component, tokens, tone, size);
    } else if (setName === 'Date Picker Day') {
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Today' | 'Selected' | 'Disabled' | 'Unavailable' | 'Range-start' | 'Range-middle' | 'Range-end' | undefined;
      if (state) populateDatePickerDay(component, tokens, medium, state);
    } else if (setName === 'Bottom Sheet') {
      const height = variantValue(component, 'Height') as 'Compact' | 'Standard' | 'Full' | undefined;
      if (height) populateBottomSheet(component, page, tokens, regular, medium, height);
    } else if (setName === 'Empty State') {
      const tone = variantValue(component, 'Tone') as 'Neutral' | 'Search' | 'Error' | 'First-use' | undefined;
      const layout = variantValue(component, 'Layout') as 'Compact' | 'Full-page' | undefined;
      if (tone && layout) populateEmptyState(component, page, tokens, regular, medium, tone, layout);
    } else if (setName === 'Combobox' || setName === 'Multi-select') {
      const state = variantValue(component, 'State');
      const content = variantValue(component, 'Content');
      if (state && content) populateAdvancedSelect(component, tokens, regular, medium, setName === 'Combobox' ? 'combobox' : 'multi-select', state, content);
    } else if (setName === 'File Upload') {
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Dragging' | 'Uploading' | 'Success' | 'Error' | 'Disabled' | undefined;
      const layout = variantValue(component, 'Layout') as 'Compact' | 'Drop-zone' | undefined;
      if (state && layout) populateFileUpload(component, tokens, regular, medium, state, layout);
    } else if (setName === 'Skeleton') {
      const type = variantValue(component, 'Type') as 'Text' | 'Avatar' | 'Card' | 'Table-row' | 'Block' | undefined;
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | 'Large' | undefined;
      if (type && size) populateSkeleton(component, tokens, type, size);
    } else if (setName === 'List Item') {
      const lines = variantValue(component, 'Lines') as 'One' | 'Two' | 'Three' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Selected' | 'Disabled' | undefined;
      if (lines && state) populateListItem(component, tokens, regular, medium, lines, state);
    } else if (setName === 'Stat Card') {
      const tone = variantValue(component, 'Tone') as 'Neutral' | 'Positive' | 'Negative' | 'Info' | undefined;
      const elevation = variantValue(component, 'Elevation') as 'Default' | 'Raised' | undefined;
      const size = variantValue(component, 'Size') as 'Compact' | 'Standard' | undefined;
      if (tone && elevation && size) populateStatCard(component, tokens, regular, medium, tone, elevation, size);
    } else if (setName === 'Table Cell') {
      const type = variantValue(component, 'Type') as 'Header' | 'Text' | 'Numeric' | 'Badge' | 'Action' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Selected' | 'Error' | undefined;
      if (type && state) populateTableCell(component, tokens, regular, type, state);
    } else if (setName === 'Toast') {
      const tone = variantValue(component, 'Tone') as 'Neutral' | 'Success' | 'Warning' | 'Error' | 'Info' | undefined;
      const layout = variantValue(component, 'Layout') as 'Compact' | 'Standard' | undefined;
      const action = variantValue(component, 'Action') === 'True';
      if (tone && layout) populateToast(component, tokens, regular, medium, tone, layout, action);
    } else if (setName === 'Popover') {
      const placement = variantValue(component, 'Placement') as 'Top' | 'Right' | 'Bottom' | 'Left' | undefined;
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | 'Large' | undefined;
      if (placement && size) populatePopover(component, tokens, regular, medium, placement, size);
    } else if (setName === 'Drawer') {
      const placement = variantValue(component, 'Placement') as 'Left' | 'Right' | 'Top' | 'Bottom' | undefined;
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | 'Large' | undefined;
      if (placement && size) populateDrawer(component, page, tokens, regular, medium, placement, size);
    } else if (setName === 'Breadcrumb') {
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Current' | 'Collapsed' | undefined;
      if (state) populateBreadcrumb(component, tokens, regular, state);
    } else if (setName === 'Pagination') {
      const type = variantValue(component, 'Type') as 'Previous' | 'Next' | 'Page' | 'Ellipsis' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Selected' | 'Disabled' | undefined;
      if (type && state) populatePagination(component, tokens, medium, type, state);
    } else if (setName === 'Sidebar Item') {
      const layout = variantValue(component, 'Layout') as 'Expanded' | 'Collapsed' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Active' | 'Disabled' | undefined;
      if (layout && state) populateSidebarItem(component, tokens, regular, layout, state);
    } else if (setName === 'Avatar') {
      const type = variantValue(component, 'Type') as 'Initials' | 'Icon' | 'Fallback' | undefined;
      const size = variantValue(component, 'Size') as 'XS' | 'Small' | 'Medium' | 'Large' | 'XL' | undefined;
      const status = variantValue(component, 'Status') as 'None' | 'Online' | 'Busy' | 'Away' | undefined;
      if (type && size && status) populateAvatar(component, tokens, medium, type, size, status);
    } else if (setName === 'Tag') {
      const tone = variantValue(component, 'Tone') as 'Neutral' | 'Primary' | 'Success' | 'Warning' | 'Error' | 'Info' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Selected' | 'Disabled' | undefined;
      const removable = variantValue(component, 'Removable') === 'True';
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | undefined;
      if (tone && state && size) populateTag(component, tokens, medium, tone, state, removable, size);
    } else if (setName === 'Accordion') {
      const expanded = variantValue(component, 'Expanded') === 'True';
      const state = variantValue(component, 'State') as 'Default' | 'Hover' | 'Focus' | 'Disabled' | undefined;
      if (state) populateAccordion(component, tokens, regular, medium, expanded, state);
    } else if (setName === 'Alert') {
      const status = variantValue(component, 'Status') as 'Success' | 'Warning' | 'Error' | 'Info' | undefined;
      if (status) populateAlert(component, tokens, regular, medium, status);
    } else if (setName === 'Tooltip') {
      const placement = variantValue(component, 'Placement') as 'Top' | 'Right' | 'Bottom' | 'Left' | undefined;
      if (placement) populateTooltip(component, tokens, regular, placement);
    } else if (setName === 'Tab Item') {
      const size = variantValue(component, 'Size');
      if (size === 'Small' || size === 'Medium') applyTabLabelSpacing(component, size);
      if (variantValue(component, 'State') === 'Selected') {
        component.fills = [paint(tokens, 'tabs/item/selected')];
        component.strokes = [];
        const label = component.children.find(node => node.type === 'TEXT' && node.name === 'Label');
        if (label?.type === 'TEXT') label.fills = [paint(tokens, 'tabs/content/selected')];
      }
    } else if (setName === 'Dropdown Menu') {
      const size = variantValue(component, 'Size') as 'Small' | 'Medium' | undefined;
      if (size) populateDropdown(component, page, tokens, regular, medium, size);
    } else if (setName === 'Form Field') {
      const type = variantValue(component, 'Type') as 'Input' | 'Select' | 'Textarea' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Focus' | 'Error' | 'Disabled' | undefined;
      const layout = variantValue(component, 'Layout') as 'Vertical' | 'Horizontal' | undefined;
      if (type && state && layout) populateFormField(component, page, tokens, regular, medium, type, state, layout);
    } else if (setName === 'Data Table') {
      const density = variantValue(component, 'Density') as 'Compact' | 'Comfortable' | undefined;
      const state = variantValue(component, 'State') as 'Default' | 'Loading' | 'Empty' | 'Error' | undefined;
      if (density && state) populateDataTable(component, page, tokens, regular, density, state);
    } else if (setName === 'Modal') {
      const type = variantValue(component, 'Type') as 'Confirmation' | 'Destructive' | 'Information' | 'Form' | undefined;
      if (type) {
        const currentIcon = component.findOne((node) => node.name === 'Type icon');
        if (currentIcon) currentIcon.remove();
        const icon = semanticIcon(tokens, medium, type === 'Destructive' ? 'trash' : type === 'Information' ? 'info' : type === 'Form' ? 'edit' : 'success', 24, type === 'Destructive' ? 'modal/icon/destructive' : 'modal/icon/default', type === 'Destructive' ? '!' : 'i');
        icon.name = 'Type icon';
        component.insertChild(0, icon);
        const actions = component.findOne((node) => node.type === 'FRAME' && node.name === 'Actions');
        if (actions?.type === 'FRAME') {
          const instances = actions.children.filter((node): node is InstanceNode => node.type === 'INSTANCE');
          overrideInstanceLabel(instances[0], 'Cancel');
          overrideInstanceLabel(instances[1], type === 'Destructive' ? 'Delete' : type === 'Form' ? 'Save' : type === 'Information' ? 'Got it' : 'Confirm');
          if (instances[0]) instances[0].name = 'Secondary action';
          if (instances[1]) instances[1].name = 'Primary action';
        }
      }
    } else if (setName === 'Stepper') {
      const orientation = variantValue(component, 'Orientation') as 'Horizontal' | 'Vertical' | undefined;
      const current = Number(variantValue(component, 'Current'));
      const status = variantValue(component, 'Status');
      if (orientation && current) {
        component.counterAxisAlignItems = orientation === 'Horizontal' ? 'CENTER' : 'MIN';
        component.itemSpacing = 8;
        for (const connector of component.children.filter((node) => node.name === 'Connector')) connector.remove();
        const items = component.children.filter((node): node is FrameNode => node.type === 'FRAME');
        for (let index = 0; index < items.length; index += 1) {
          const step = index + 1;
          const state = status === 'Error' && step === current ? 'error' : step < current ? 'complete' : step === current ? 'current' : 'upcoming';
          const indicator = items[index].children.find((node): node is FrameNode => node.type === 'FRAME');
          if (indicator) {
            styleStepperMarker(indicator);
            indicator.fills = [paint(tokens, `stepper/indicator/${state}`)];
            const oldContent = indicator.findOne((node) => node.name === 'Indicator content' || node.type === 'TEXT');
            if (oldContent) oldContent.remove();
            const value = state === 'complete' || state === 'error'
              ? semanticIcon(tokens, regular, state === 'complete' ? 'check' : 'error', 12, `stepper/indicator-content/${state}`, state === 'complete' ? '✓' : '!')
              : textNode(String(step), regular, 12, paint(tokens, `stepper/indicator-content/${state}`));
            value.name = 'Indicator content';
            indicator.appendChild(value);
          }
          const title = items[index].findOne((node) => node.type === 'TEXT' && node.name === 'Title');
          if (title?.type === 'TEXT') title.fills = [paint(tokens, `stepper/content/${state}`)];
        }
        for (let index = 1; index < items.length; index += 1) {
          const connector = createStepperConnector(tokens, orientation === 'Horizontal', index + 1 <= current);
          component.insertChild(index * 2 - 1, connector);
        }
      }
    } else if (setName === 'Notification Item') {
      const tone = variantValue(component, 'Tone') as 'Neutral' | 'Success' | 'Warning' | 'Error' | 'Info' | undefined;
      const state = variantValue(component, 'State') as 'Read' | 'Unread' | undefined;
      const action = variantValue(component, 'Action') === 'True';
      if (tone && state) populateNotification(component, tokens, regular, medium, tone, state, action);
    } else if (setName === 'Command Palette') {
      const state = variantValue(component, 'State');
      const existingSpinner = component.findOne((node) => node.name === 'Loading indicator');
      if (existingSpinner) existingSpinner.remove();
      if (state === 'Loading') {
        const spinner = nestedInstance(page, 'Spinner', { Tone: 'Primary', Size: 'Medium' });
        if (spinner) {
          spinner.name = 'Loading indicator';
          component.appendChild(spinner);
        }
      } else if (state === 'Populated') {
        const labels = ['Open file', 'Create project', 'Go to settings'];
        const instances = component.children.filter((node): node is InstanceNode => node.type === 'INSTANCE');
        for (let index = 1; index < instances.length; index += 1) overrideInstanceLabel(instances[index], labels[index - 1] ?? 'Command');
      }
    }
  }
}

export function isGeneratedLibraryPage(page: PageNode, projectType?: string): boolean {
  if (page.getPluginData('owner') !== LIBRARY_MARKER) return false;
  return projectType === undefined || (page.getPluginData('library-scope') || 'full') === projectType;
}

async function getOrCreateLibraryPage(projectType: ProjectType): Promise<{ page: PageNode; existing: boolean }> {
  await figma.loadAllPagesAsync();
  const pageName = projectType === 'full' ? PAGE_NAME : `Decision Studio — ${PROJECT_TYPE_LABELS[projectType]}`;
  const page = figma.root.children.find(candidate => isGeneratedLibraryPage(candidate, projectType))
    ?? (projectType === 'full' ? figma.root.children.find(candidate => candidate.name === PAGE_NAME && !isGeneratedLibraryPage(candidate)) : undefined);
  if (page?.type === 'PAGE') {
    await page.loadAsync();
    if (page.getPluginData('owner') === LIBRARY_MARKER) {
      if (projectType === 'full') page.name = PAGE_NAME;
      for (const node of page.findAll(node => node.getPluginData('owner') === LIBRARY_MARKER)) {
        node.name = node.name.replace(/Decision Den/g, 'Decision Studio');
      }
      for (const label of page.findAll(node => node.type === 'TEXT' && (node.characters === 'Decision Den — Component Library' || node.characters === 'DECISION DEN / COMPONENT LIBRARY'))) {
        if (label.type === 'TEXT' && label.fontName !== figma.mixed) {
          await figma.loadFontAsync(label.fontName);
          label.characters = label.characters.replace('Decision Den', 'Decision Studio').replace('DECISION DEN', 'DECISION STUDIO');
        }
      }
    }
    return { page, existing: page.getPluginData('owner') === LIBRARY_MARKER };
  }
  const created = figma.createPage();
  const names = new Set(figma.root.children.filter(candidate => candidate !== created).map(candidate => candidate.name));
  created.name = pageName;
  for (let index = 2; names.has(created.name); index++) created.name = `${pageName} (${index})`;
  created.setPluginData('owner', LIBRARY_MARKER);
  created.setPluginData('library-scope', projectType);
  return { page: created, existing: false };
}

export async function buildComponentLibrary(
  tokens: ComponentTokenResult,
  input: GenerateInput,
  resolveFont: FontResolver,
  geometry?: GeometryBindings,
): Promise<ComponentLibraryResult> {
  generatedSetCache = new Map<string, ComponentSetNode>();
  const includeTemplates = false; // Retained for a future release, never generated now.
  const projectType = normalizeProjectType(input.generationModules?.projectType);
  const { page, existing } = await getOrCreateLibraryPage(projectType);
  const expectedSets = projectComponentFamilies(projectType);
  const requestedSets = new Set(expectedSets);
  const shouldCreate = (name: string) => requestedSets.has(name) && !hasComponentSet(page, name);

  await figma.setCurrentPageAsync(page);
  const bodyFamily = input.fonts?.body ?? 'Inter';
  const existingRoot = page
    .findAll((node) => node.type === 'FRAME' && node.getPluginData('owner') === LIBRARY_MARKER)
    .find((node): node is FrameNode => node.type === 'FRAME');
  const applyVisualGeometry = (changed?: ReadonlySet<string>) => {
    connectLibraryGeometry(page, geometry);
    const signature = JSON.stringify(input.visualStyle ?? { density: 'comfortable', corners: 'soft' });
    const restyled = geometry && (page.getPluginData('visual-style') || JSON.stringify({ density: 'comfortable', corners: 'soft' })) !== signature;
    if (restyled || !changed || changed.size > 0) {
      for (const component of page.findAll(node => node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER)) {
        if (component.type !== 'COMPONENT' || component.parent?.type !== 'COMPONENT_SET') continue;
        const family = component.parent.name;
        if (!RESPONSIVE_COMPONENT_SETS.has(family) || (!restyled && changed && !changed.has(family))) continue;
        for (const button of component.findAll(node => node.type === 'INSTANCE' && node.getPluginData('decision-den-source-set') === 'Button')) {
          const parent = button.parent;
          if (button.type !== 'INSTANCE' || isInsideInstance(button) || !parent || (parent.type !== 'FRAME' && parent.type !== 'SLOT')) continue;
          if (/^(Actions|Footer|Action)( slot)?$/.test(parent.name)) fitActionLabel(parent,button);
        }
      }
    }
    if (restyled) {
      const names = new Set(page.findAll(node => node.type === 'COMPONENT_SET' && node.getPluginData('owner') === LIBRARY_MARKER).map(node => node.name));
      refreshComponentSetLayouts(page, names);
      const root = page.findAll(node => node.type === 'FRAME' && node.getPluginData('owner') === LIBRARY_MARKER)[0];
      if (root?.type === 'FRAME') organizeAtomicDesignSections(page, root, resolveFont(bodyFamily, 400), resolveFont(bodyFamily, 600), tokens);
      page.setPluginData('visual-style', signature);
    }
  };
  const currentIconSource = input.iconPageId ?? '';
  const storedIconSource = page.getPluginData('icon-page-id');
  const iconReport = (currentIconSource || input.iconOptions?.fallbacks)
    ? await inspectLibraryIcons(currentIconSource, input.iconStyle, input.iconOptions) : undefined;
  // The picker catalog can contain thousands of candidates. Only the icon
  // assignments used by generated components affect reconciliation.
  const iconSignature = iconReport ? JSON.stringify({
    matches: iconReport.matches.map(({ request, id }) => [request, id]),
    fallbacks: iconReport.fallbacks,
    missing: iconReport.missing,
  }) : '';
  const iconsChanged = (page.getPluginData('icon-signature') || '') !== iconSignature;
  const storedProjectType = page.getPluginData('project-type') || 'full';
  const scopeAlreadyAvailable = storedProjectType === projectType
    || expectedSets.every(name => hasComponentSet(page, name));
  if (
    existing
    && existingRoot
    && page.getPluginData('library-version') === LIBRARY_VERSION
    && scopeAlreadyAvailable
    && input.foundationMode !== 'reuse'
    && page.getPluginData('includes-templates') === String(includeTemplates)
    && storedIconSource === currentIconSource
    && !iconsChanged
  ) {
    const showcaseMigration = page.getPluginData('library-showcase-version') !== SHOWCASE_VERSION;
    const slotMigration = page.getPluginData('additional-slots-version') !== '1'
      && page.findAll((node) => node.type === 'COMPONENT_SET' && ADDITIONAL_SLOT_SETS.has(node.name)).length > 0;
    if (slotMigration) {
      await upgradeComponentSlots(page, true);
      page.setPluginData('additional-slots-version', '1');
      reconcileVerticalHug(page);
      refreshComponentSetLayouts(page, ADDITIONAL_SLOT_SETS);
    }
    if (showcaseMigration) reconcileVerticalHug(page);
    const overlaysChanged = refineOverlaySpecimens(page, true);
    let modalChanged = false;
    for (const modal of page.findAll(node => node.type === 'COMPONENT' && node.parent?.name === 'Modal' && node.getPluginData('owner') === LIBRARY_MARKER)) {
      if (modal.type === 'COMPONENT' && migrateModalControl(modal)) modalChanged = true;
    }
    const responsiveChanged = reconcileResponsiveLayouts(page, !showcaseMigration && !slotMigration && !overlaysChanged);
    if (modalChanged) responsiveChanged.add('Modal');
    if (projectType === 'mobile-app' && responsiveChanged.size) {
      for (const node of page.findAll(item => item.type === 'COMPONENT' && item.getPluginData('owner') === LIBRARY_MARKER)) {
        if (node.type === 'COMPONENT' && node.parent?.type === 'COMPONENT_SET' && responsiveChanged.has(node.parent.name)) {
          applyMobileComponentLayout(node, node.parent.name);
        }
      }
    }
    const buttons = componentSet(page, 'Button');
    if (buttons?.getPluginData('owner') === LIBRARY_MARKER) {
      for (const child of buttons.children) {
        if (child.type === 'COMPONENT' && child.getPluginData('owner') === LIBRARY_MARKER
          && child.getPluginData('button-controls-version') !== '1') await connectButtonControls(child);
      }
    }
    const buttonsChanged = buttons?.getPluginData('owner') === LIBRARY_MARKER && arrangeButtonVariants(buttons);
    if (responsiveChanged.size) refreshComponentSetLayouts(page, responsiveChanged);
    if (slotMigration || responsiveChanged.size || buttonsChanged || page.getPluginData('library-showcase-version') !== SHOWCASE_VERSION) {
      organizeAtomicDesignSections(page, existingRoot, resolveFont(bodyFamily, 400), resolveFont(bodyFamily, 600), tokens);
    }
    // Reuse generated structures, never their QA result. Designers can edit
    // nodes and foundations without changing our stored library version.
    // An audit error must propagate rather than silently trigger repair writes.
    applyVisualGeometry(responsiveChanged);
    refreshButtonContrast(page, tokens);
    repairGeneratedTextContrast(page, tokens);
    const qa = await auditComponentLibrary(page, tokens, expectedSets);
    const componentCount = page.findAll((node) =>
      node.type === 'COMPONENT' && node.getPluginData('owner') === LIBRARY_MARKER).length;
    page.setPluginData('project-type', projectType);
    page.setPluginData('component-count', String(componentCount));
    page.setPluginData('icon-page-id', currentIconSource);
    if (page.children.length) figma.viewport.scrollAndZoomIntoView([...page.children]);
    return { pageName: page.name, componentCount, textStyleBindingCount: 0, qa };
  }
  resolveIcon = await createIconResolver(input.iconPageId, input.iconStyle, input.iconOptions);
  migrateAmbiguousSetNames(page);
  if (existing && existingRoot) {
    const needsSlotMigration = Number(page.getPluginData('library-version') || '0') < 33;
    const existingSetNames = new Set(page
      .findAll((node) => node.type === 'COMPONENT_SET')
      .filter((node): node is ComponentSetNode => node.type === 'COMPONENT_SET')
      .map((set) => set.name));
    addRecommendedComponentSets(page, existingRoot, tokens, bodyFamily, resolveFont, shouldCreate);
    addNavigationComponentSets(page, existingRoot, tokens, bodyFamily, resolveFont, shouldCreate);
    addDataDisplayComponentSets(page, existingRoot, tokens, bodyFamily, resolveFont, shouldCreate);
    addOverlayComponentSets(page, existingRoot, tokens, bodyFamily, resolveFont, shouldCreate);
    addAdvancedControlSets(page, existingRoot, tokens, bodyFamily, resolveFont, shouldCreate);
    addCompositeComponentSets(page, existingRoot, tokens, bodyFamily, resolveFont, shouldCreate);
    if (requestedSets.has('Navigation Link')) linkExistingSiteHeaderNavigation(page);
    if (includeTemplates) addTemplateComponentSets(page, existingRoot, tokens, bodyFamily, resolveFont);
    ensureButtonVariants(page, tokens, resolveFont(bodyFamily, 600));
    const updatedSets = new Set<string>(['Button', 'Tab Item', 'Stepper']);
    for (const name of ensureAccessibilityVariants(page, tokens, resolveFont(bodyFamily, 500), needsSlotMigration)) updatedSets.add(name);
    if (needsSlotMigration) {
      for (const name of ['Input', 'Select', 'Card', 'Dialog', 'Alert', 'Modal', 'Notification Item', 'Drawer', 'Bottom Sheet', 'Empty State', 'Dashboard Template']) updatedSets.add(name);
    }
    for (const set of page.findAll((node) => node.type === 'COMPONENT_SET')) {
      if (set.type === 'COMPONENT_SET' && !existingSetNames.has(set.name)) updatedSets.add(set.name);
    }
    reconcileCompositeStructures(page, tokens, bodyFamily, resolveFont, updatedSets);
    upgradeLegacySymbolIcons(page, tokens);
    await upgradeComponentSlots(page);
    refineOverlaySpecimens(page);
    page.setPluginData('additional-slots-version', '1');
    exposeCuratedNestedInstances(page);
    reconnectExistingIcons(page, tokens, iconsChanged ? undefined : updatedSets);
    if (iconsChanged) await refreshMatchedIcons(page);
    page.setPluginData('library-version', LIBRARY_VERSION);
    const textStyleBindingCount = await connectGeneratedStyles(page, updatedSets);
    reconcileVerticalHug(page);
    if (projectType === 'mobile-app') {
      const sheets = componentSet(page, 'Bottom Sheet');
      for (const sheet of sheets?.children ?? []) {
        if (sheet.type === 'COMPONENT' && sheet.width === 640) sheet.resize(390, sheet.height);
      }
    }
    reconcileResponsiveLayouts(page);
    reconcileProjectLayouts(page);
    alignGeneratedComponents(page);
    const layoutRepairSets = new Set([
      ...updatedSets,
      'Input', 'Select', 'Card', 'Dialog', 'Alert', 'Modal', 'Notification Item',
      ...ALIGNMENT_FAMILIES,
      ...(projectType === 'marketing-website' ? ['Site Header', 'Lead Form'] : []),
      ...ADDITIONAL_SLOT_SETS,
    ]);
    refreshComponentSetLayouts(page, layoutRepairSets);
    organizeAtomicDesignSections(
      page,
      existingRoot,
      resolveFont(bodyFamily, 400),
      resolveFont(bodyFamily, 600),
      tokens,
    );
    applyVisualGeometry();
    refreshButtonContrast(page, tokens);
    repairGeneratedTextContrast(page, tokens);
    const qa = await auditComponentLibrary(page, tokens, expectedSets);
    page.setPluginData('project-type', projectType);
    page.setPluginData('includes-templates', String(includeTemplates));
    const count = page.findAll((node) => node.type === 'COMPONENT').length;
    page.setPluginData('component-count', String(count));
    page.setPluginData('icon-page-id', currentIconSource);
    page.setPluginData('icon-signature', iconSignature);
    if (page.children.length) figma.viewport.scrollAndZoomIntoView([...page.children]);
    return { pageName: page.name, componentCount: count, textStyleBindingCount, qa };
  }

  // Never replace an existing generated library: doing so would detach every
  // instance. Future schema versions are added alongside the preserved set.
  const root = figma.createFrame();
  root.name = `Decision Studio Component Library v${LIBRARY_VERSION}`;
  root.layoutMode = 'VERTICAL';
  root.primaryAxisSizingMode = 'AUTO';
  root.counterAxisSizingMode = 'AUTO';
  root.itemSpacing = 48;
  root.paddingLeft = 80;
  root.paddingRight = 80;
  root.paddingTop = 80;
  root.paddingBottom = 80;
  root.fills = [{ type: 'SOLID', color: { r: 0.985, g: 0.985, b: 0.99 } }];
  root.setPluginData('owner', LIBRARY_MARKER);
  page.appendChild(root);

  root.appendChild(textNode('Decision Studio — Component Library', resolveFont(bodyFamily, 700), 36, { type: 'SOLID', color: { r: 0.08, g: 0.09, b: 0.12 } }));
  root.appendChild(textNode('Accessible starter components connected to Component Tokens. Switch collection modes to preview Light and Dark.', resolveFont(bodyFamily, 400), 16, { type: 'SOLID', color: { r: 0.35, g: 0.38, b: 0.44 } }));

  const buttons: ComponentNode[] = [];
  for (const type of ['Primary', 'Secondary', 'Outline', 'Tertiary', 'Destructive'] as const) {
    for (const size of ['Small', 'Medium', 'Large'] as const) {
      for (const state of ['Default', 'Hover', 'Pressed', 'Disabled'] as const) {
        buttons.push(createButton(tokens, resolveFont(bodyFamily, 600), type, state, size));
      }
    }
  }
  const buttonSet = figma.combineAsVariants(buttons, root);
  configureSet(buttonSet, 'Button');
  arrangeButtonVariants(buttonSet);

  const inputs: ComponentNode[] = [];
  for (const state of ['Default', 'Hover', 'Focus', 'Error', 'Disabled'] as const) {
    for (const size of ['Small', 'Medium', 'Large'] as const) {
      inputs.push(createInput(tokens, resolveFont(bodyFamily, 400), resolveFont(bodyFamily, 500), state, size));
    }
  }
  const inputSet = figma.combineAsVariants(inputs, root);
  configureSet(inputSet, 'Input');

  const cards = (['Default', 'Raised'] as const).map((elevation) =>
    createCard(tokens, resolveFont(bodyFamily, 400), resolveFont(bodyFamily, 600), elevation));
  const cardSet = figma.combineAsVariants(cards, root);
  configureSet(cardSet, 'Card');

  const dialogs = (['Small', 'Medium', 'Large'] as const).map((size) =>
    createDialog(tokens, resolveFont(bodyFamily, 400), resolveFont(bodyFamily, 600), size));
  const dialogSet = figma.combineAsVariants(dialogs, root);
  configureSet(dialogSet, 'Dialog');

  addRecommendedComponentSets(page, root, tokens, bodyFamily, resolveFont, shouldCreate);
  addNavigationComponentSets(page, root, tokens, bodyFamily, resolveFont, shouldCreate);
  addDataDisplayComponentSets(page, root, tokens, bodyFamily, resolveFont, shouldCreate);
  addOverlayComponentSets(page, root, tokens, bodyFamily, resolveFont, shouldCreate);
  addAdvancedControlSets(page, root, tokens, bodyFamily, resolveFont, shouldCreate);
  addCompositeComponentSets(page, root, tokens, bodyFamily, resolveFont, shouldCreate);
  if (includeTemplates) addTemplateComponentSets(page, root, tokens, bodyFamily, resolveFont);
  ensureAccessibilityVariants(page, tokens, resolveFont(bodyFamily, 500));
  reconcileCompositeStructures(page, tokens, bodyFamily, resolveFont);
  upgradeLegacySymbolIcons(page, tokens);
  await upgradeComponentSlots(page);
  refineOverlaySpecimens(page);
  page.setPluginData('additional-slots-version', '1');
  exposeCuratedNestedInstances(page);
  reconnectExistingIcons(page, tokens);

  page.setPluginData('owner', LIBRARY_MARKER);
  page.setPluginData('library-version', LIBRARY_VERSION);
  const textStyleBindingCount = await connectGeneratedStyles(page);
  reconcileVerticalHug(page);
  reconcileResponsiveLayouts(page);
  reconcileProjectLayouts(page);
  alignGeneratedComponents(page);
  organizeAtomicDesignSections(
    page,
    root,
    resolveFont(bodyFamily, 400),
    resolveFont(bodyFamily, 600),
    tokens,
  );
  applyVisualGeometry();
  refreshButtonContrast(page, tokens);
  repairGeneratedTextContrast(page, tokens);
  const qa = await auditComponentLibrary(page, tokens, expectedSets);
  page.setPluginData('project-type', projectType);
  page.setPluginData('includes-templates', String(includeTemplates));
  if (page.children.length) figma.viewport.scrollAndZoomIntoView([...page.children]);
  const count = page.findAll((node) => node.type === 'COMPONENT').length;
  page.setPluginData('component-count', String(count));
  page.setPluginData('icon-page-id', currentIconSource);
  page.setPluginData('icon-signature', iconSignature);
  return { pageName: page.name, componentCount: count, textStyleBindingCount, qa };
}

