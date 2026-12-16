import assert from 'node:assert/strict';
import test from 'node:test';
import { libraryShowcase, libraryWelcome, specimenLayout } from '../src/generators/library-showcase';

test('specimens keep tall variants and multiline labels within non-overlapping rows', () => {
  const items = [
    { width: 80, height: 24, labelHeight: 16 },
    { width: 320, height: 480, labelHeight: 48 },
    { width: 720, height: 160, labelHeight: 32 },
    { width: 1600, height: 900, labelHeight: 80 },
    { width: 100, height: 32, labelHeight: 16 },
  ];
  const result = specimenLayout(items);
  result.placements.forEach((point, index) => {
    const item = items[index];
    assert.ok(point.x + Math.max(240, item.width) <= result.width - 32);
    assert.ok(point.y >= point.labelY + item.labelHeight + 16);
    assert.ok(point.y + item.height <= result.height - 32);
    for (let previous = 0; previous < index; previous++) {
      const other = result.placements[previous];
      assert.ok(point.x >= other.x + Math.max(240, items[previous].width) + 32 ||
        point.labelY >= other.y + items[previous].height + 32);
    }
  });
});

test('empty showcase keeps a valid frame and layout is deterministic', () => {
  assert.deepEqual(specimenLayout([]), { width: 1100, height: 96, placements: [] });
  const items = [{ width: 320, height: 100, labelHeight: 32 }];
  assert.deepEqual(specimenLayout(items), specimenLayout(items));
});

test('repeat showcase organization reuses wrappers and preserves component identities', () => {
  let id = 0;
  const make = (type: string): any => ({
    id: String(++id), type, name: '', width: 320, height: 48, children: [], parent: null,
    data: new Map(),
    getPluginData(key: string) { return this.data.get(key) ?? ''; },
    setPluginData(key: string, value: string) { this.data.set(key, value); },
    resize(width: number, height: number) { this.width = width; this.height = height; this.layoutSizingVertical = 'FIXED'; },
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((child: any) => child !== this); },
    appendChild(child: any) { child.remove(); child.parent = this; this.children.push(child); },
    insertChild(index: number, child: any) { child.remove(); child.parent = this; this.children.splice(index, 0, child); },
    findAll(predicate: any): any[] { return this.children.flatMap((child: any) => [...(predicate(child) ? [child] : []), ...child.findAll(predicate)]); },
  });
  const previous = (globalThis as any).figma;
  (globalThis as any).figma = { createFrame: () => make('FRAME'), createText: () => make('TEXT') };
  try {
    const page = make('PAGE'), set = make('COMPONENT_SET'), component = make('COMPONENT');
    set.name = 'Input'; set.description = 'Associate a visible label.';
    component.name = 'State=Default, Size=Medium';
    component.createInstance = () => make('INSTANCE');
    set.appendChild(component); page.appendChild(set);
    const font = { family: 'Inter', style: 'Regular' };
    const first = libraryShowcase(page, set, font, font);
    page.appendChild(first);
    const nodeCount = page.findAll(() => true).length;
    const second = libraryShowcase(page, set, font, font);
    assert.equal(second, first);
    assert.equal(second.layoutSizingVertical, 'HUG');
    const header = second.children.find((child: any) => child.name === 'Showcase heading');
    assert.equal(header.layoutSizingVertical, 'HUG');
    assert.equal(header.layoutSizingHorizontal, 'FILL');
    for (const label of header.children) {
      assert.equal(label.layoutSizingVertical, 'HUG');
      assert.equal(label.layoutSizingHorizontal, 'FILL');
      assert.equal(label.textAutoResize, 'HEIGHT');
    }
    assert.equal(page.findAll(() => true).length, nodeCount);
    assert.equal(second.findAll((node: any) => node.type === 'INSTANCE').length, 1);
    assert.equal(set.children[0], component);
    assert.equal(component.parent, set);
    assert.equal(set.description, 'Associate a visible label.');
    assert.equal(page.findAll((node: any) => node.characters === 'Default · Medium').length, 2);
    const root = make('FRAME');
    libraryWelcome(root, 1, 1, font, font);
    assert.equal(root.layoutSizingVertical, 'HUG');
    assert.equal(root.children[0].layoutSizingVertical, 'HUG');
  } finally { (globalThis as any).figma = previous; }
});
