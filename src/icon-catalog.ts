import { FALLBACK_PATHS } from './fallback-icons';

const API = 'https://api.iconify.design';
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const libraryMatches: Record<string, Record<string, string>> = {
  lucide: {
    navigation: 'house', list: 'list', user: 'user', search: 'search', error: 'circle-x', upload: 'upload',
    chevron: 'chevron-down', check: 'check', empty: 'inbox', plus: 'plus', sort: 'arrow-up-down',
    success: 'circle-check', warning: 'triangle-exclamation-point', info: 'info', trash: 'trash', edit: 'pencil',
    close: 'x', 'chevron-right': 'chevron-right', 'chevron-left': 'chevron-left', more: 'ellipsis',
    'trend-up': 'trending-up', 'trend-down': 'trending-down', spinner: 'loader-circle', minus: 'minus',
  },
  tabler: {
    navigation: 'home', list: 'list', user: 'user', search: 'search', error: 'circle-x', upload: 'upload',
    chevron: 'chevron-down', check: 'check', empty: 'inbox', plus: 'plus', sort: 'arrows-sort',
    success: 'circle-check', warning: 'alert-triangle', info: 'info-circle', trash: 'trash', edit: 'pencil',
    close: 'x', 'chevron-right': 'chevron-right', 'chevron-left': 'chevron-left', more: 'dots',
    'trend-up': 'trending-up', 'trend-down': 'trending-down', spinner: 'loader-2', minus: 'minus',
  },
  heroicons: {
    navigation: 'home', list: 'list-bullet', user: 'user', search: 'magnifying-glass', error: 'x-circle', upload: 'arrow-up-tray',
    chevron: 'chevron-down', check: 'check', empty: 'inbox', plus: 'plus', sort: 'arrows-up-down',
    success: 'check-circle', warning: 'exclamation-triangle', info: 'information-circle', trash: 'trash', edit: 'pencil',
    close: 'x-mark', 'chevron-right': 'chevron-right', 'chevron-left': 'chevron-left', more: 'ellipsis-horizontal',
    'trend-up': 'arrow-trending-up', 'trend-down': 'arrow-trending-down', spinner: 'arrow-path', minus: 'minus',
  },
};

export function catalogDefaultIcon(prefix: string, role: string): string | undefined {
  return libraryMatches[prefix]?.[role];
}

interface CollectionInfo {
  name: string;
  total: number;
  category?: string;
  license?: { title?: string; spdx?: string; url?: string };
  author?: { name?: string };
}

let catalogRequest: Promise<Record<string, CollectionInfo>> | undefined;
const indexes = new Map<string, Promise<Array<{ id: string; name: string }>>>();
const svgCache = new Map<string, string>();

interface IconData { body: string; width?: number; height?: number; left?: number; top?: number }
interface IconResponse { icons?: Record<string, IconData>; width?: number; height?: number; left?: number; top?: number }

async function request(path: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      fetch(`${API}${path}`),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error('The icon library took too long to respond. Retry the icon check.')), 8000);
      }),
    ]);
    if (!response.ok) throw new Error('Iconify is unavailable. Try again in a moment.');
    return response;
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

function catalog() {
  catalogRequest ??= request('/collections').then(response => response.json()).catch(error => {
    catalogRequest = undefined;
    throw error;
  });
  return catalogRequest;
}

export function catalogPrefix(source?: string): string | undefined {
  const prefix = source?.startsWith('iconify:') ? source.slice(8) : '';
  return slug.test(prefix) ? prefix : undefined;
}

export async function catalogOptions() {
  const collections = await catalog();
  const checked = await Promise.allSettled(Object.entries(libraryMatches).map(async ([prefix, matches]) => {
    const info = collections[prefix];
    if (!info?.license?.title || !info.license.url || !info.total) return undefined;
    const names = new Set((await catalogIndex(prefix)).map(entry => entry.name));
    if (!Object.keys(FALLBACK_PATHS).every(role => names.has(matches[role]))) return undefined;
    return { id: `iconify:${prefix}`, name: info.name, componentCount: info.total,
      category: info.category ?? '', license: info.license.spdx || info.license.title };
  }));
  const supported = checked.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : []);
  if (!supported.length) throw new Error('No supported icon libraries are available right now.');
  return supported;
}

export async function catalogIndex(prefix: string) {
  const cached = indexes.get(prefix);
  if (cached) return cached;
  const load = async () => {
    const info = (await catalog())[prefix];
    if (!info?.license?.url || !info.license.title) throw new Error('This icon library is unavailable. Choose another library.');
    const data = await (await request(`/collection?prefix=${prefix}`)).json() as {
      uncategorized?: string[]; categories?: Record<string, string[]>;
    };
    const names = new Set([...(data.uncategorized ?? []), ...Object.values(data.categories ?? {}).flat()]);
    return [...names].filter(name => slug.test(name)).sort().map(name => ({ id: `iconify:${prefix}:${name}`, name }));
  };
  const pending = load().catch(error => { indexes.delete(prefix); throw error; });
  indexes.set(prefix, pending);
  return pending;
}

export async function loadCatalogArtwork(prefix: string, ids: string[]) {
  if (!slug.test(prefix)) return;
  const base = `iconify:${prefix}:`;
  const names = [...new Set(ids.flatMap(id => {
    if (!id.startsWith(base) || svgCache.has(id)) return [];
    const name = id.slice(base.length);
    return slug.test(name) ? [name] : [];
  }))];
  for (let start = 0; start < names.length; start += 30) {
    const batch = names.slice(start, start + 30);
    const data = await (await request(`/${prefix}.json?icons=${batch.join(',')}`)).json() as IconResponse;
    for (const name of batch) {
      const icon = data.icons?.[name];
      if (!icon || typeof icon.body !== 'string' || icon.body.length > 100000 || /<!|<\?|<(?:script|foreignObject|image|style|use|a)\b|\bon\w+\s*=|\bhref\s*=|url\s*\(/i.test(icon.body)) continue;
      const width = icon.width ?? data.width ?? 16;
      const height = icon.height ?? data.height ?? 16;
      const left = icon.left ?? data.left ?? 0;
      const top = icon.top ?? data.top ?? 0;
      if (![width, height, left, top].every(Number.isFinite) || width <= 0 || height <= 0) continue;
      const body = icon.body.replace(/currentColor/gi, '#252238');
      svgCache.set(`${base}${name}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}">${body}</svg>`);
    }
  }
}

export async function catalogSvg(id: string): Promise<string> {
  const [provider, prefix, name, extra] = id.split(':');
  if (provider !== 'iconify' || extra !== undefined || !slug.test(prefix ?? '') || !slug.test(name ?? '')) throw new Error('Invalid icon selection.');
  if (!svgCache.has(id)) await loadCatalogArtwork(prefix, [id]);
  const svg = svgCache.get(id);
  if (!svg) throw new Error('This icon could not be imported. Choose another icon.');
  return svg;
}

export async function catalogCredits(prefix: string) {
  const info = (await catalog())[prefix];
  return [info?.name, info?.author?.name, info?.license?.title, info?.license?.url].filter(Boolean).join(' · ');
}
