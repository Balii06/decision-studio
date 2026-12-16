// Original, code-native 24px outline drawings. No external assets or network requests.
export const FALLBACK_PATHS: Record<string, string> = {
  navigation: 'M3 11L12 3L21 11V21H15V14H9V21H3Z',
  list: 'M8 6H21M8 12H21M8 18H21M3 6H4M3 12H4M3 18H4',
  user: 'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21V19A8 8 0 0 1 20 19V21',
  search: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
  error: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M9 9L15 15M15 9L9 15',
  upload: 'M12 16V3M7 8L12 3L17 8M4 15V21H20V15',
  chevron: 'M5 9L12 16L19 9',
  check: 'M4 12L9 17L20 6',
  empty: 'M3 13L6 4H18L21 13V20H3ZM3 13H8L10 16H14L16 13H21',
  plus: 'M12 4V20M4 12H20',
  sort: 'M8 3V21M4 7L8 3L12 7M16 21V3M12 17L16 21L20 17',
  success: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M7 12L10 15L17 8',
  warning: 'M12 3L22 21H2ZM12 9V14M12 17V18',
  info: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 11V17M12 7V7.1',
  trash: 'M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17',
  edit: 'M4 16L16 4L20 8L8 20L3 21ZM13 7L17 11',
  close: 'M5 5L19 19M19 5L5 19',
  'chevron-right': 'M9 5L16 12L9 19',
  'chevron-left': 'M15 5L8 12L15 19',
  more: 'M5 12H5.1M12 12H12.1M19 12H19.1',
  'trend-up': 'M3 17L9 11L13 15L21 5M15 5H21V11',
  'trend-down': 'M3 7L9 13L13 9L21 19M15 19H21V13',
  spinner: 'M12 3A9 9 0 1 1 3 12',
  minus: 'M4 12H20',
};

export function fallbackIcon(request: string): ComponentNode | undefined {
  const path = FALLBACK_PATHS[request];
  if (!path) return undefined;
  let page = figma.root.children.find(node => node.getPluginData('dd-fallback-icons') === '1');
  if (!page) {
    page = figma.createPage(); page.name = 'Decision Studio — Built-in Icons';
    page.setPluginData('dd-fallback-icons', '1');
  }
  page.name = 'Decision Studio — Built-in Icons';
  const existing = page.children.find(node => node.type === 'COMPONENT' && node.getPluginData('dd-fallback-request') === request);
  if (existing?.type === 'COMPONENT') return existing;
  const svg = figma.createNodeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="${path}" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  const component = figma.createComponent();
  component.name = `Decision Studio / ${request} / Outline`;
  component.description = 'Built-in outline fallback. Replace using the plugin icon overrides or instance swap.';
  component.resize(24, 24); component.fills = [];
  component.setPluginData('dd-fallback-request', request);
  for (const child of [...svg.children]) component.appendChild(child);
  svg.remove(); page.appendChild(component);
  component.x = (page.children.length - 1) % 8 * 64;
  component.y = Math.floor((page.children.length - 1) / 8) * 64;
  return component;
}
