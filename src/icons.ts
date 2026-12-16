import { FALLBACK_PATHS, fallbackIcon } from './fallback-icons';
import { catalogCredits, catalogDefaultIcon, catalogIndex, catalogPrefix, catalogSvg, loadCatalogArtwork } from './icon-catalog';
export interface IconPageOption {
  id: string;
  name: string;
  componentCount: number;
  confidence: number;
}

export type IconResolver = (name: string, size: number) => InstanceNode | undefined;
export type IconStyle = 'outline' | 'filled' | 'any';
export interface IconPreflight {
  sourceCredits?: string;
  thumbnails?: Record<string, string>;
  style: IconStyle;
  matches: Array<{ request: string; id: string; name: string; style: string }>;
  missing: string[];
  fallbacks?: string[];
  candidates?: Array<{ id: string; name: string }>;
  overrides?: Record<string, string>;
  invalidOverrides?: string[];
  fallbackPaths?: Record<string, string>;
  automaticMatches?: Record<string, string>;
}

export interface IconOptions { fallbacks?: boolean; overrides?: Record<string, string>; requireCatalog?: boolean }

function savedOverrides(pageId?: string): Record<string, string> {
  try { return JSON.parse(figma.root.getPluginData('dd-icon-overrides:' + (pageId ?? '')) || '{}'); } catch { return {}; }
}

const ICON_PAGE_KEY = 'decision-den-icon-page-id';

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b[\w-]+\s*=\s*/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(icon|icons|outline|outlined|filled|regular|solid|line)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALIASES: Record<string, string[]> = {
  navigation: ['home', 'grid', 'dashboard', 'menu'],
  list: ['list', 'list checks', 'rows', 'document', 'file'],
  user: ['user', 'person', 'account'],
  search: ['search', 'magnify'],
  error: ['circle x', 'alert circle', 'error', 'x circle'],
  upload: ['upload', 'cloud upload', 'file up'],
  chevron: ['chevron down', 'caret down', 'arrow down'],
  check: ['check', 'tick'],
  empty: ['inbox', 'box', 'archive'],
  plus: ['plus', 'add', 'create'],
  sort: ['arrow up down', 'sort', 'selector vertical'],
  success: ['circle check', 'check circle', 'success'],
  warning: ['triangle alert', 'alert triangle', 'warning'],
  info: ['info', 'circle info', 'info circle', 'information'],
  trash: ['trash', 'delete', 'bin'],
  edit: ['pencil', 'edit', 'pen'],
  close: ['x', 'close', 'dismiss', 'times'],
  'chevron-right': ['chevron right', 'caret right', 'arrow right'],
  'chevron-left': ['chevron left', 'caret left', 'arrow left'],
  more: ['ellipsis', 'more horizontal', 'dots horizontal'],
  'trend-up': ['trending up', 'chart up', 'arrow up right'],
  'trend-down': ['trending down', 'chart down', 'arrow down right'],
  spinner: ['loader', 'loading', 'spinner', 'progress activity'],
  minus: ['minus', 'subtract', 'remove'],
};

export function matchIcon<T extends { id: string; name: string }>(entries: T[], request: string, style: IconStyle): T | undefined {
  const candidates = entries.map((entry) => {
    const declaredStyle = iconStyle(entry.name);
    if (style !== 'any' && declaredStyle !== 'unspecified' && declaredStyle !== style) return { entry, score: 0 };
    const name = normalize(entry.name);
    const score = Math.max(...(ALIASES[request] ?? [request]).map((term) => {
      const normalized = normalize(term);
      return name === normalized ? 100 : ` ${name} `.includes(` ${normalized} `) ? 60 : 0;
    }));
    return { entry, score: score ? score + (declaredStyle === style ? 10 : 0) : 0 };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name) || a.entry.id.localeCompare(b.entry.id));
  return candidates[0]?.entry;
}

function iconStyle(name: string): 'outline' | 'filled' | 'unspecified' {
  const words = name.toLowerCase().split(/[^a-z]+/);
  if (words.some((word) => ['filled', 'solid'].includes(word))) return 'filled';
  if (words.some((word) => ['outline', 'outlined', 'regular', 'line'].includes(word))) return 'outline';
  return 'unspecified';
}

async function iconIndex(pageId?: string) {
  if (!pageId) return [];
  const page = await figma.getNodeByIdAsync(pageId);
  if (!page || page.type !== 'PAGE') return [];
  await page.loadAsync();
  return page.findAll((node) => node.type === 'COMPONENT')
    .filter((node): node is ComponentNode => node.type === 'COMPONENT' && Math.max(node.width, node.height) <= 64 && Math.min(node.width, node.height) > 0 && Math.max(node.width, node.height) / Math.min(node.width, node.height) <= 2)
    .map((component) => ({ id: component.id, component, name: [component.parent?.type === 'COMPONENT_SET' ? component.parent.name : '', component.name].filter(Boolean).join(' ') }));
}

export async function inspectLibraryIcons(pageId?: string, style: IconStyle = 'any', options: IconOptions = {}, includeThumbnails = false): Promise<IconPreflight> {
  const prefix = catalogPrefix(pageId);
  if (options.requireCatalog && !prefix) throw new Error('Choose an icon library before previewing components.');
  const entries = prefix ? await catalogIndex(prefix) : await iconIndex(pageId);
  const sourceCredits = prefix ? await catalogCredits(prefix) : undefined;
  const matches: IconPreflight['matches'] = [];
  const missing: string[] = [];
  const fallbacks: string[] = [];
  const invalidOverrides: string[] = [];
  const automaticMatches: Record<string, string> = {};
  const thumbnails: Record<string, string> = {};
  const saved = options.overrides ?? (options.fallbacks ? savedOverrides(pageId) : {});
  const overrides = options.requireCatalog ? Object.fromEntries(Object.entries(saved).filter(([, id]) => id !== '__builtin__')) : saved;
  const byName = new Map(entries.map(entry => [entry.name, entry]));
  const selections = Object.keys(ALIASES).map(request => {
    const automatic = prefix
      ? byName.get(catalogDefaultIcon(prefix, request) ?? '')
        ?? [...ALIASES[request], request].map(name => byName.get(name.replace(/ /g, '-'))).find(Boolean)
      : matchIcon(entries, request, style);
    if (automatic) automaticMatches[request] = automatic.id;
    const override = overrides[request];
    const manual = entries.find(entry => entry.id === override);
    if (override && override !== '__builtin__' && !manual) invalidOverrides.push(request);
    const match = override === '__builtin__' ? undefined : manual ?? automatic;
    return { request, override, match };
  });
  if (prefix) await loadCatalogArtwork(prefix, selections.flatMap(({ match }) => match ? [match.id] : []));
  await Promise.all(selections.map(async ({ request, override, match }) => {
    if (match && !prefix) return { request, match };
    const svg = match ? await catalogSvg(match.id).catch(() => undefined) : undefined;
    if (match && svg) {
      if (includeThumbnails) thumbnails[match.id] = svg;
      return { request, match };
    }
    if (match && override === match.id) invalidOverrides.push(request);
    delete automaticMatches[request];
    return { request, match: undefined };
  })).then(results => {
    for (const { request, match } of results) {
      if (match) matches.push({ request, id: match.id, name: match.name, style: iconStyle(match.name) });
      else if (options.fallbacks && !options.requireCatalog && FALLBACK_PATHS[request]) fallbacks.push(request);
      else missing.push(request);
    }
  });
  return { style, matches, missing, sourceCredits, ...(includeThumbnails ? { thumbnails } : {}), ...(options.fallbacks ? { fallbacks, invalidOverrides: invalidOverrides.sort(), overrides, automaticMatches, fallbackPaths: options.requireCatalog ? undefined : FALLBACK_PATHS, candidates: entries.map(({ id, name }) => ({ id, name })) } : {}) };
}

export async function previewIconImages(pageId: string | undefined, ids: string[]): Promise<Array<{ id: string; url?: string; svg?: string }>> {
  const prefix = catalogPrefix(pageId);
  if (prefix) {
    const selected = ids.slice(0, 50).filter(id => id.startsWith(`iconify:${prefix}:`));
    try { await loadCatalogArtwork(prefix, selected); }
    catch { return []; }
    const images = await Promise.allSettled(selected
      .map(async id => ({ id, svg: await catalogSvg(id) })));
    return images.flatMap(image => image.status === 'fulfilled' ? [image.value] : []);
  }
  const entries = await iconIndex(pageId);
  const requested = new Set(ids.slice(0, 50));
  const images: Array<{ id: string; url: string }> = [];
  for (const entry of entries.filter(item => requested.has(item.id))) {
    try {
      const bytes = await entry.component.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } });
      images.push({ id: entry.id, url: `data:image/png;base64,${figma.base64Encode(bytes)}` });
    } catch { /* A deleted or unexportable component must not break the picker. */ }
  }
  return images;
}

export async function scanIconPages(): Promise<{ pages: IconPageOption[]; selectedPageId: string }> {
  await figma.loadAllPagesAsync();
  const pages: IconPageOption[] = [];
  for (const page of figma.root.children) {
    await page.loadAsync();
    if (page.getPluginData('dd-fallback-icons') === '1') continue;
    const components = page
      .findAll((node) => node.type === 'COMPONENT')
      .filter((node): node is ComponentNode => node.type === 'COMPONENT');
    const iconSized = components.filter((component) => {
      const longest = Math.max(component.width, component.height);
      const shortest = Math.max(1, Math.min(component.width, component.height));
      return longest <= 64 && longest / shortest <= 2;
    });
    const pageNameScore = /(^|[\s/_-])(icons?|symbols?|glyphs?)([\s/_-]|$)/i.test(page.name) ? 100 : 0;
    const sizeRatio = components.length ? iconSized.length / components.length : 0;
    const confidence = pageNameScore + Math.round(sizeRatio * 50);
    if (iconSized.length > 0 && !['Decision Studio — Component Library', 'Decision Den — Component Library'].includes(page.name)) {
      pages.push({ id: page.id, name: page.name, componentCount: iconSized.length, confidence });
    }
  }
  pages.sort((a, b) => b.confidence - a.confidence || b.componentCount - a.componentCount || a.name.localeCompare(b.name));
  const storedPageId = figma.root.getPluginData(ICON_PAGE_KEY);
  const stored = pages.find((page) => page.id === storedPageId);
  const recommended = pages[0];
  const selectedPageId = stored?.id ?? recommended?.id ?? '';
  return {
    pages,
    selectedPageId,
  };
}

export async function createIconResolver(pageId?: string, style: IconStyle = 'any', options: IconOptions = {}): Promise<IconResolver> {
  if (!pageId && !options.fallbacks) return () => undefined;
  const prefix = catalogPrefix(pageId);
  const indexed = prefix ? [] : await iconIndex(pageId);
  const report = await inspectLibraryIcons(pageId, style, options);
  if (options.requireCatalog && report.missing.length) {
    throw new Error(`Missing icons: ${report.missing.join(', ')}. Review icon matches before generating the component library.`);
  }
  const svgs = new Map<string, string>();
  let catalogPage: PageNode | undefined;
  if (prefix && report.matches.length) {
    await Promise.all(report.matches.map(async ({ id }) => { svgs.set(id, await catalogSvg(id)); }));
    catalogPage = figma.root.children.find(page => page.getPluginData('dd-catalog-icons') === '1');
    if (catalogPage) await catalogPage.loadAsync();
  }
  figma.root.setPluginData(ICON_PAGE_KEY, pageId ?? '');
  if (options.fallbacks) {
    figma.root.setPluginData('dd-icon-overrides:' + (pageId ?? ''), JSON.stringify(report.overrides ?? {}));
    const page = figma.root.children.find(node => node.getPluginData('dd-fallback-icons') === '1');
    if (page) await page.loadAsync();
  }
  const cache = new Map<string, ComponentNode>();
  return (request, size) => {
    const selected = report.matches.find(match => match.request === request);
    let component = indexed.find(entry => entry.id === selected?.id)?.component;
    if (prefix && selected && svgs.has(selected.id)) {
      catalogPage ??= figma.createPage();
      catalogPage.name = 'Decision Studio — Library Icons';
      catalogPage.setPluginData('dd-catalog-icons', '1');
      const existing = catalogPage.children.find(node => node.type === 'COMPONENT' && node.getPluginData('dd-catalog-icon') === selected.id);
      if (existing?.type === 'COMPONENT') component = existing;
      else {
        const svg = figma.createNodeFromSvg(svgs.get(selected.id)!);
        component = figma.createComponent();
        component.name = `${prefix} / ${selected.name}`;
        component.description = report.sourceCredits ?? '';
        component.resize(svg.width, svg.height);
        component.fills = [];
        component.setPluginData('dd-catalog-icon', selected.id);
        for (const child of [...svg.children]) component.appendChild(child);
        svg.remove();
        const index = catalogPage.children.length;
        catalogPage.appendChild(component);
        component.x = index % 8 * 64;
        component.y = Math.floor(index / 8) * 64;
      }
    }
    if (!component && options.fallbacks && !options.requireCatalog) {
      component = cache.get(request) ?? fallbackIcon(request);
      if (component) cache.set(request, component);
    }
    if (!component) return undefined;
    const instance = component.createInstance();
    instance.name = `Icon / ${request}`;
    instance.setPluginData('icon-request', request);
    instance.setPluginData('icon-source-component-id', component.id);
    if (report.fallbacks?.includes(request)) instance.setPluginData('icon-fallback', 'outline');
    instance.setPluginData('icon-slot-size', String(size));
    instance.rescale(size / Math.max(instance.width, instance.height));
    return instance;
  };
}
