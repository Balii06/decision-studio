export interface ShowcaseVariant { name: string; width: number; height: number }
export function buttonShowcaseLayout(variants: readonly ShowcaseVariant[]) {
  const value = (name: string, key: string) => name.match(new RegExp(`(?:^|,\\s*)${key}=([^,]+)`))?.[1] ?? 'Other';
  const ordered = (defaults: string[], actual: string[]) => [...new Set([...defaults.filter((item) => actual.includes(item)), ...actual])];
  const states = ordered(['Default', 'Hover', 'Focus', 'Pressed', 'Disabled'], variants.map((item) => value(item.name, 'State')));
  const types = ordered(['Primary', 'Secondary', 'Outline', 'Tertiary', 'Destructive'], variants.map((item) => value(item.name, 'Type')));
  const sizes = ordered(['Small', 'Medium', 'Large'], variants.map((item) => value(item.name, 'Size')));
  const columns: Array<{ label: string; x: number; width: number }> = [];
  let x = 170;
  for (const state of states) {
    const width = Math.max(110, ...variants.filter((item) => value(item.name, 'State') === state).map((item) => item.width));
    columns.push({ label: state, x, width });
    x += width + 32;
  }
  const placements: Array<{ index: number; x: number; y: number }> = [];
  const rows: Array<{ label: string; y: number }> = [];
  let y = 64;
  for (const type of types) {
    for (const size of sizes) {
      // Figma host-node properties are getters, not enumerable own fields.
      // Object spread loses name/geometry even though direct reads work.
      const items = variants.map((item, index) => ({ name: item.name, width: item.width, height: item.height, index })).filter((item) => value(item.name, 'Type') === type && value(item.name, 'Size') === size);
      if (!items.length) continue;
      rows.push({ label: `${type} / ${size}`, y });
      let rowHeight = 44;
      for (const column of columns) {
        let offset = 0;
        for (const item of items.filter((entry) => value(entry.name, 'State') === column.label)) {
          placements.push({ index: item.index, x: column.x, y: y + offset });
          offset += Math.max(44, item.height) + 12;
        }
        rowHeight = Math.max(rowHeight, offset ? offset - 12 : 0);
      }
      y += rowHeight + 24;
    }
    y += 16;
  }
  return { width: Math.max(320, x), height: Math.max(128, y + 8), columns, rows, placements };
}
