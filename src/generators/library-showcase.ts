import { normalizeProjectType, PROJECT_TYPE_LABELS } from '../types';
import type { ComponentTokenResult } from './components';

export const SHOWCASE_VERSION = '11';

const showcaseInk: SolidPaint = { type: 'SOLID', color: { r: 0.10, g: 0.14, b: 0.23 } };
const showcaseAccent: SolidPaint = { type: 'SOLID', color: { r: 0.23, g: 0.32, b: 0.61 } };
const showcaseSurface: SolidPaint = { type: 'SOLID', color: { r: 0.96, g: 0.97, b: 0.99 } };
const showcasePaper: SolidPaint = { type: 'SOLID', color: { r: 1, g: 1, b: 1 } };

function readableVariant(name: string): string {
  return name.split(', ').map(value => value.replace(/^(State|Size|Tone|Placement)=/, '')).join(' · ');
}

function appendThemeExamples(parent: FrameNode, family: string, width: number, semibold: FontName, tokens: ComponentTokenResult, createInstance: () => InstanceNode): void {
  const surface = tokens.variables.get('input/container/default');
  if (!surface || !tokens.semanticCollection || !tokens.modeIds.Dark) {
    parent.appendChild(createInstance());
    return;
  }
  for (const mode of ['Light', 'Dark'] as const) {
    const preview = figma.createFrame();
    preview.name = `${family} · ${mode}`;
    preview.layoutMode = 'VERTICAL';
    preview.resize(width, 10);
    preview.paddingLeft = preview.paddingRight = preview.paddingTop = preview.paddingBottom = 16;
    preview.itemSpacing = 12;
    preview.cornerRadius = 8;
    const colors = mode === 'Light' ? tokens.lightColors : tokens.darkColors;
    preview.fills = [figma.variables.setBoundVariableForPaint(
      { type: 'SOLID', color: colors.get('input/container/default')! }, 'color', surface,
    )];
    preview.setExplicitVariableModeForCollection(tokens.collection, tokens.modeIds[mode]);
    const semanticMode = tokens.semanticCollection.modes.find(item => item.name === mode);
    if (semanticMode) preview.setExplicitVariableModeForCollection(tokens.semanticCollection, semanticMode.modeId);
    const label = text(mode, semibold, 14, width - 32);
    label.fills = [{ type: 'SOLID', color: colors.get('input/content/value')! }];
    preview.appendChild(label);
    preview.appendChild(createInstance());
    parent.appendChild(preview);
    preview.layoutSizingVertical = 'HUG';
  }
}

const starterExamples = [
  { family: 'Form Field', variant: 'Type=Input, State=Error, Layout=Vertical', task: 'Correct a field', usage: 'Keep the label visible and explain how to fix the value. Try changing State to Default.' },
  { family: 'Button', variant: 'Type=Primary, State=Default, Size=Medium', task: 'Choose the main action', usage: 'Use Primary for Publish and Outline for Cancel. Change the label to describe the action.' },
  { family: 'Dialog', variant: 'Size=Medium', task: 'Confirm the change', usage: 'Explain what publishing changes. Try replacing the Content slot and keep Publish as the main action.' },
] as const;

const marketingExamples = [
  { family: 'Site Header', variant: 'Layout=Desktop', task: 'Set up site navigation', usage: 'Use Desktop for wider layouts. Switch to Mobile or Mobile menu open when reviewing the compact navigation.' },
  { family: 'Pricing Card', variant: 'Emphasis=Featured', task: 'Compare plans', usage: 'Use Featured for one recommended plan and Standard for alternatives. Update the price, billing period, features, and call to action.' },
  { family: 'Contact Form', variant: 'State=Default', task: 'Collect an inquiry', usage: 'Review Default, Submitting, Error, and Success. Keep the visitor’s message available when retrying a failed submission.' },
  { family: 'Lead Form', variant: 'State=Default', task: 'Collect a lead', usage: 'Use Default for entry, Error for validation, and Success for confirmation.' },
  { family: 'Accordion', variant: 'Expanded=False, State=Default', task: 'Answer common questions', usage: 'Use concise questions and group related answers.' },
] as const;

const mobileExamples = [
  { family: 'Bottom Navigation', variant: 'Selected=Home', task: 'Navigate between app sections', usage: 'Keep the labels short and use the Selected property to mark the current section.' },
  { family: 'List Item', variant: 'State=Default', task: 'Build a list', usage: 'Use a clear primary label and keep supporting detail short enough to scan.' },
  { family: 'Form Field', variant: 'Type=Input, State=Error, Layout=Vertical', task: 'Help users correct an input', usage: 'Keep the label visible and use the helper text to explain how to fix the value.' },
  { family: 'Bottom Sheet', variant: 'Height=Standard', task: 'Show a focused task', usage: 'Use the sheet for a short action or a set of choices while retaining the current screen context.' },
] as const;

const saasExamples = [
  { family: 'Table Toolbar', variant: 'Layout=Default', task: 'Search and filter records', usage: 'Place the toolbar above Data Table. Keep search, filters, and the primary action together.' },
  { family: 'Data Table', variant: 'Density=Comfortable, State=Default', task: 'Display records', usage: 'Pair with Table Toolbar. Switch State to Loading, Empty, or Error to review how the table behaves.' },
  { family: 'Form Field', variant: 'Type=Input, State=Error, Layout=Vertical', task: 'Correct a record field', usage: 'Keep the label visible and explain how to fix the value.' },
] as const;

function starterSpecimen(set: ComponentSetNode, regular: FontName, semibold: FontName, width: number, link: boolean, tokens?: ComponentTokenResult, examples: readonly { family: string; variant: string; task: string; usage: string }[] = starterExamples): FrameNode | undefined {
  const example = examples.find(item => item.family === set.name);
  const preferred = set.children.find(node => node.type === 'COMPONENT'
    && example?.variant.split(', ').every(property => node.name.split(', ').includes(property)));
  const variants = set.children.filter((node): node is ComponentNode => node.type === 'COMPONENT');
  const variant = preferred?.type === 'COMPONENT' ? preferred : variants.find(node =>
    node.name.split(', ').includes('State=Default') && node.name.split(', ').includes('Size=Medium'))
    ?? variants.find(node => node.name.split(', ').includes('State=Default'))
    ?? set.defaultVariant ?? variants[0];
  if (!variant) return undefined;
  const panel = figma.createFrame();
  panel.name = example?.task ?? `Start with ${set.name}`;
  panel.setPluginData('library-starter-example', '1');
  panel.setPluginData('library-showcase-decoration', '1');
  panel.layoutMode = 'VERTICAL';
  panel.primaryAxisSizingMode = 'AUTO';
  panel.counterAxisSizingMode = 'FIXED';
  panel.resize(width, 10);
  panel.itemSpacing = 12;
  panel.paddingLeft = panel.paddingRight = panel.paddingTop = panel.paddingBottom = 24;
  panel.cornerRadius = 12;
  panel.fills = [showcaseSurface];
  const heading = text(link && example ? example.task : 'Copy this example', semibold, 22, width - 48);
  heading.fills = [showcaseInk];
  panel.appendChild(heading);
  const variantLabel = text(readableVariant(variant.name), semibold, 14, width - 48);
  variantLabel.fills = [showcaseAccent];
  panel.appendChild(variantLabel);
  const usage = example?.usage ?? `Select the instance to change its properties in the Design panel.`;
  panel.appendChild(text(usage, regular, 15, width - 48));
  function createInstance() {
    const instance = variant!.createInstance();
    const actionName = set.name === 'Button' ? 'Label' : set.name === 'Dialog' ? 'Confirm action' : undefined;
    const action = actionName ? instance.findOne(node => node.name === actionName) : undefined;
    const label = action?.type === 'TEXT' ? action : action?.type === 'INSTANCE'
      ? action.findOne(node => node.type === 'TEXT' && node.name === 'Label') : undefined;
    const labelFont = label?.type === 'TEXT' ? label.fontName : undefined;
    if (label?.type === 'TEXT' && labelFont && labelFont !== figma.mixed
      && [regular, semibold].some(font => font.family === labelFont.family && font.style === labelFont.style)) {
      label.characters = 'Publish';
    }
    return instance;
  }
  if (tokens) appendThemeExamples(panel, set.name, width - 48, semibold, tokens, createInstance);
  else panel.appendChild(createInstance());
  if (link) {
    const guide = set.parent?.parent;
    const target = guide?.type === 'FRAME' && guide.getPluginData('library-showcase-for') === set.id ? guide : set;
    const jump = text(`Open ${set.name} component guide →`, semibold, 15, width - 48);
    jump.hyperlink = { type: 'NODE', value: target.id };
    panel.appendChild(jump);
  }
  panel.clipsContent = false;
  panel.layoutSizingVertical = 'HUG';
  return panel;
}

export async function buildLibraryStartPage(library: PageNode, regular: FontName, semibold: FontName, tokens?: ComponentTokenResult): Promise<string> {
  const scope = normalizeProjectType(library.getPluginData('library-scope'));
  const examples = scope === 'marketing-website' ? marketingExamples : scope === 'mobile-app' ? mobileExamples
    : scope === 'saas-admin' ? saasExamples : starterExamples;
  const sets = library.findAll(node => node.type === 'COMPONENT_SET' && examples.some(example => example.family === node.name));
  const guideScope = scope === 'full' ? '1' : scope;
  const existing = figma.root.children.find(page => page.getPluginData('decision-studio-start-page') === guideScope);
  const page = existing ?? figma.createPage();
  if (existing) await page.loadAsync();
  else {
    const name = scope === 'full' ? 'Start here' : `Start here · ${PROJECT_TYPE_LABELS[scope]}`;
    const names = new Set(figma.root.children.filter(candidate => candidate !== page).map(candidate => candidate.name));
    page.name = name;
    for (let index = 2; names.has(page.name); index++) page.name = `${name} (${index})`;
    page.setPluginData('decision-studio-start-page', guideScope);
  }
  const previous = page.children.find(node => node.getPluginData('decision-studio-start-guide') === '1');
  const guide = figma.createFrame();
  guide.name = scope === 'marketing-website' ? 'Build a marketing website'
    : scope === 'mobile-app' ? 'Build a mobile app' : scope === 'saas-admin' ? 'Build a records workflow' : 'Publish workspace settings';
  guide.setPluginData('decision-studio-start-guide', '1');
  guide.layoutMode = 'VERTICAL';
  guide.primaryAxisSizingMode = 'AUTO';
  guide.counterAxisSizingMode = 'FIXED';
  guide.resize(840, 10);
  guide.itemSpacing = 20;
  guide.paddingLeft = guide.paddingRight = guide.paddingTop = guide.paddingBottom = 40;
  guide.cornerRadius = 20;
  guide.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  guide.appendChild(text('Decision Studio · Start here', semibold, 16, 760));
  guide.appendChild(text(guide.name, semibold, 36, 760));
  guide.appendChild(text('Copy these instances into your design, then use the component guides to explore their variants.', regular, 16, 760));
  for (const example of examples) {
    const set = sets.find(node => node.name === example.family);
    if (set?.type !== 'COMPONENT_SET') continue;
    const sample = starterSpecimen(set, regular, semibold, 760, true, tokens, examples);
    if (sample) {
      guide.appendChild(sample);
      sample.layoutSizingVertical = 'HUG';
    }
  }
  const reference = figma.root.children.find(candidate => candidate.name === 'Token Reference');
  if (reference) {
    const jump = text('Open Token Reference →', semibold, 15, 760);
    jump.hyperlink = { type: 'NODE', value: reference.id };
    guide.appendChild(jump);
  }
  page.appendChild(guide);
  guide.clipsContent = false;
  guide.layoutSizingVertical = 'HUG';
  if (previous) { guide.x = previous.x; guide.y = previous.y; previous.remove(); }
  return page.name;
}

export function specimenLayout(items: readonly { width: number; height: number; labelHeight: number; group?: string }[]) {
  const width = Math.max(1100, ...items.map(item => item.width + 64));
  const placements: { x: number; y: number; labelY: number }[] = [];
  let x = 32, y = 32, rowHeight = 0;
  let group: string | undefined;
  for (const item of items) {
    const cellWidth = Math.max(240, item.width);
    if (x > 32 && (group !== item.group || x + cellWidth > width - 32)) { x = 32; y += rowHeight + 32; rowHeight = 0; }
    group = item.group;
    placements.push({ x, y: y + item.labelHeight + 16, labelY: y });
    rowHeight = Math.max(rowHeight, item.labelHeight + 16 + item.height);
    x += cellWidth + 32;
  }
  return { width, height: Math.max(96, y + rowHeight + 32), placements };
}

function text(value: string, font: FontName, size: number, width: number): TextNode {
  const node = figma.createText();
  node.fontName = font;
  node.fontSize = size;
  node.characters = value;
  node.fills = [{ type: 'SOLID', color: { r: 0.20, g: 0.23, b: 0.29 } }];
  node.resize(width, node.height);
  node.textAutoResize = 'HEIGHT';
  node.setPluginData('library-showcase-decoration', '1');
  return node;
}

export function libraryWelcome(root: FrameNode, families: number, variants: number, regular: FontName, semibold: FontName): FrameNode {
  for (const child of [...root.children]) {
    if (child.getPluginData('library-welcome') === '1' || (child.type === 'TEXT' && (
      child.characters === 'Decision Studio — Component Library' || child.characters === 'Decision Den — Component Library' ||
      child.characters === 'Accessible starter components connected to Component Tokens. Switch collection modes to preview Light and Dark.'
    ))) child.remove();
  }
  const panel = figma.createFrame();
  panel.name = 'Start here — library guide';
  panel.setPluginData('library-welcome', '1');
  panel.layoutMode = 'VERTICAL'; panel.primaryAxisSizingMode = 'AUTO'; panel.counterAxisSizingMode = 'FIXED';
  panel.resize(1100, 10); panel.itemSpacing = 20;
  panel.paddingLeft = 40; panel.paddingRight = 40; panel.paddingTop = 40; panel.paddingBottom = 40;
  panel.cornerRadius = 24;
  panel.fills = [{ type: 'SOLID', color: { r: 0.065, g: 0.09, b: 0.16 } }];
  const lines: [string, number, FontName][] = [
    ['Decision Studio components', 36, semibold],
    [`${families} component families · ${variants} variants`, 16, regular],
    ['Jump to a component family or search in Assets.', 16, regular],
  ];
  for (const [value, size, font] of lines) {
    const label = text(value, font, size, 1020);
    label.fills = [{ type: 'SOLID', color: { r: 0.90, g: 0.93, b: 0.99 } }];
    panel.appendChild(label);
    label.layoutSizingHorizontal = 'FILL';
    label.layoutSizingVertical = 'HUG';
  }
  root.insertChild(0, panel);
  root.name = 'Component library index';
  root.layoutMode = 'VERTICAL'; root.primaryAxisSizingMode = 'AUTO'; root.counterAxisSizingMode = 'AUTO';
  panel.layoutSizingVertical = 'HUG';
  root.layoutSizingVertical = 'HUG';
  return panel;
}

export function libraryShowcase(
  page: PageNode, set: ComponentSetNode, regular: FontName, semibold: FontName,
  buttonFrame?: FrameNode, tokens?: ComponentTokenResult,
): FrameNode {
  const existing = page.findAll(node => node.type === 'FRAME' && node.getPluginData('library-showcase-for') === set.id)[0];
  const frame = existing?.type === 'FRAME' ? existing : figma.createFrame();
  frame.name = `${set.name} — component guide`;
  frame.setPluginData('library-showcase-for', set.id);
  frame.layoutMode = 'VERTICAL';
  frame.primaryAxisSizingMode = 'AUTO';
  frame.counterAxisSizingMode = 'FIXED';
  frame.itemSpacing = 16;
  frame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  frame.cornerRadius = 20;
  frame.clipsContent = false;
  for (const child of [...frame.children]) if (child.getPluginData('library-showcase-decoration') === '1') child.remove();

  const variants = set.children.filter((node): node is ComponentNode => node.type === 'COMPONENT');
  let stage = buttonFrame;
  if (!stage) {
    const found = frame.children.find(node => node.type === 'FRAME' && node.getPluginData('library-specimen-stage') === '1');
    stage = found?.type === 'FRAME' ? found : figma.createFrame();
    stage.setPluginData('library-specimen-stage', '1');
    stage.name = `${set.name} — labelled variants`;
    stage.layoutMode = 'NONE';
    stage.fills = [];
    stage.clipsContent = false;
    for (const child of [...stage.children]) if (child.getPluginData('library-showcase-decoration') === '1') child.remove();
    const groupProperty = set.name === 'Drawer' ? 'Placement' : ['Tag', 'Badge'].includes(set.name) ? 'Tone' : undefined;
    const property = (variant: ComponentNode, key: string) => variant.name.split(', ').find(value => value.startsWith(key + '='))?.split('=')[1] ?? '';
    if (groupProperty) {
      const order = [...new Set(variants.map(variant => property(variant, groupProperty)))];
      variants.sort((a, b) => order.indexOf(property(a, groupProperty)) - order.indexOf(property(b, groupProperty)));
    }
    const labels = variants.map(variant => text(readableVariant(variant.name), regular, 14, Math.max(240, variant.width)));
    const layout = specimenLayout(variants.map((variant, index) => ({ width: variant.width, height: variant.height, labelHeight: labels[index].height, group: groupProperty ? property(variant, groupProperty) : undefined })));
    stage.appendChild(set);
    set.layoutMode = 'NONE';
    set.resize(layout.width, layout.height);
    set.x = 0; set.y = 0;
    set.clipsContent = false;
    stage.resize(layout.width, layout.height);
    layout.placements.forEach((position, index) => {
      variants[index].x = position.x; variants[index].y = position.y;
      stage!.appendChild(labels[index]);
      labels[index].x = position.x; labels[index].y = position.labelY;
      labels[index].locked = true;
    });
  }
  const width = Math.max(1100, stage.width);
  frame.resize(width, Math.max(frame.height, 10));
  const heading = text(set.name, semibold, 32, width - 64);
  heading.fills = [showcaseInk];
  heading.name = 'Component title';
  const guidance = set.description.split('\n').find(line => line.startsWith('Accessibility:'));
  const detail = text(guidance ?? 'Select an instance to see its editable properties.', regular, 15, width - 64);
  detail.name = 'Component usage';
  const header = figma.createFrame();
  header.name = 'Showcase heading';
  header.setPluginData('library-showcase-decoration', '1');
  header.layoutMode = 'VERTICAL'; header.primaryAxisSizingMode = 'AUTO'; header.counterAxisSizingMode = 'FIXED';
  header.resize(width, 10); header.itemSpacing = 8;
  header.paddingTop = 28; header.paddingLeft = 32; header.paddingRight = 32;
  header.fills = []; header.appendChild(heading); header.appendChild(detail);
  frame.insertChild(0, header);
  const starter = starterSpecimen(set, regular, semibold, width, false, tokens);
  if (starter) {
    frame.appendChild(starter);
    starter.layoutSizingVertical = 'HUG';
  }
  const reference = figma.createFrame();
  reference.name = 'Variant reference heading';
  reference.setPluginData('library-showcase-decoration', '1');
  reference.layoutMode = 'VERTICAL';
  reference.resize(width, 10);
  reference.paddingLeft = reference.paddingRight = 32;
  reference.paddingTop = 12;
  reference.fills = [showcasePaper];
  reference.appendChild(text(`Variant reference · ${variants.length}`, semibold, 18, width - 64));
  frame.appendChild(reference);
  reference.layoutSizingVertical = 'HUG';
  frame.appendChild(stage);
  // Apply unified sizing after resize/reparent operations, which can reset it.
  header.layoutSizingHorizontal = 'FILL';
  header.layoutSizingVertical = 'HUG';
  for (const label of [heading, detail]) {
    label.layoutSizingHorizontal = 'FILL';
    label.layoutSizingVertical = 'HUG';
  }
  frame.layoutSizingVertical = 'HUG';
  return frame;
}
