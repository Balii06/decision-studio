import { SEMANTIC_COLORS } from '../tokens/semantic-colors';
import { resolveSemanticMappings } from '../tokens/semantic-mappings';
import {
  EFFECT_STYLE_DEFS,
  RADIUS_TOKENS,
  TEXT_STYLES,
} from '../tokens/definitions';
import { scopeLabel } from '../tokens/scopes';
import { getOrCreateReferencePage } from '../utils/variables';
import type { FontResolver } from '../utils/variables';
import type { PrimitiveResult } from './primitives';
import type { GenerateInput } from '../types';

const PAGE_PADDING = 80;
const CARD_WIDTH = 280;

function hexToRgbColor(hex: string): RGB {
  const normalized = hex.replace('#', '');
  const int = parseInt(normalized, 16);
  return {
    r: ((int >> 16) & 255) / 255,
    g: ((int >> 8) & 255) / 255,
    b: (int & 255) / 255,
  };
}

function weightFromRef(ref: string): number {
  if (ref.includes('semibold')) return 600;
  if (ref.includes('bold')) return 700;
  if (ref.includes('medium')) return 500;
  return 400;
}

export async function buildReferencePage(
  primitives: PrimitiveResult,
  input: GenerateInput,
  resolveFont: FontResolver,
): Promise<void> {
  const semanticMappings = resolveSemanticMappings(input, primitives.hexValues);
  const page = await getOrCreateReferencePage();
  await figma.setCurrentPageAsync(page);

  const canvas = figma.createFrame();
  canvas.name = 'Decision Studio — Token Reference';
  canvas.layoutMode = 'VERTICAL';
  canvas.primaryAxisSizingMode = 'AUTO';
  canvas.counterAxisSizingMode = 'AUTO';
  canvas.itemSpacing = 56;
  canvas.paddingLeft = PAGE_PADDING;
  canvas.paddingRight = PAGE_PADDING;
  canvas.paddingTop = PAGE_PADDING;
  canvas.paddingBottom = PAGE_PADDING;
  canvas.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.99 } }];
  page.appendChild(canvas);

  const bodyFont = input.fonts?.body ?? 'Inter';
  const hero = figma.createText();
  hero.fontName = resolveFont(bodyFont, 700);
  hero.characters = 'Decision Studio — Design Token Reference';
  hero.fontSize = 36;
  hero.fills = [{ type: 'SOLID', color: { r: 0.08, g: 0.09, b: 0.12 } }];
  canvas.appendChild(hero);

  const intro = figma.createText();
  intro.fontName = resolveFont(bodyFont, 400);
  intro.characters =
    'Auto-generated token documentation with usage, scope, and light/dark mappings. Bind semantic tokens in components — use primitives only when necessary.';
  intro.fontSize = 16;
  intro.textAutoResize = 'HEIGHT';
  intro.resize(960, intro.height);
  intro.fills = [{ type: 'SOLID', color: { r: 0.35, g: 0.38, b: 0.44 } }];
  canvas.appendChild(intro);

  const semanticSection = figma.createFrame();
  semanticSection.name = 'Color Tokens';
  semanticSection.layoutMode = 'VERTICAL';
  semanticSection.primaryAxisSizingMode = 'AUTO';
  semanticSection.counterAxisSizingMode = 'AUTO';
  semanticSection.itemSpacing = 24;
  semanticSection.fills = [];
  canvas.appendChild(semanticSection);

  const sectionTitle = figma.createText();
  sectionTitle.fontName = resolveFont(bodyFont, 700);
  sectionTitle.characters = 'Color Tokens (Semantic)';
  sectionTitle.fontSize = 24;
  sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.08, g: 0.09, b: 0.12 } }];
  semanticSection.appendChild(sectionTitle);

  const grid = figma.createFrame();
  grid.name = 'Semantic Grid';
  grid.layoutMode = 'HORIZONTAL';
  grid.layoutWrap = 'WRAP';
  grid.primaryAxisSizingMode = 'AUTO';
  grid.counterAxisSizingMode = 'AUTO';
  grid.itemSpacing = 16;
  grid.counterAxisSpacing = 16;
  grid.resize(960, grid.height);
  grid.fills = [];
  semanticSection.appendChild(grid);

  for (const token of SEMANTIC_COLORS) {
    const mappingDef = semanticMappings.get(token.name)!;
    const lightHex = primitives.hexValues.get(mappingDef.light) ?? '#CCCCCC';
    const cardInner = figma.createFrame();
    cardInner.layoutMode = 'VERTICAL';
    cardInner.primaryAxisSizingMode = 'AUTO';
    cardInner.counterAxisSizingMode = 'FIXED';
    cardInner.resize(CARD_WIDTH, 10);
    cardInner.itemSpacing = 8;
    cardInner.paddingLeft = 16;
    cardInner.paddingRight = 16;
    cardInner.paddingTop = 16;
    cardInner.paddingBottom = 16;
    cardInner.cornerRadius = 12;
    cardInner.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
    cardInner.strokes = [{ type: 'SOLID', color: { r: 0.9, g: 0.91, b: 0.94 } }];
    cardInner.strokeWeight = 1;
    grid.appendChild(cardInner);

    const swatch = figma.createRectangle();
    swatch.resize(CARD_WIDTH - 32, 48);
    swatch.cornerRadius = 8;
    swatch.fills = [{ type: 'SOLID', color: hexToRgbColor(lightHex) }];
    cardInner.appendChild(swatch);

    const title = figma.createText();
    title.fontName = resolveFont(bodyFont, 600);
    title.characters = token.name;
    title.fontSize = 14;
    cardInner.appendChild(title);

    const mapping = figma.createText();
    mapping.fontName = resolveFont(bodyFont, 400);
    mapping.characters = `Light: ${mappingDef.light}\nDark: ${mappingDef.dark}`;
    mapping.fontSize = 12;
    mapping.fills = [{ type: 'SOLID', color: { r: 0.42, g: 0.45, b: 0.52 } }];
    cardInner.appendChild(mapping);

    const badge = figma.createFrame();
    badge.layoutMode = 'HORIZONTAL';
    badge.primaryAxisSizingMode = 'AUTO';
    badge.counterAxisSizingMode = 'AUTO';
    badge.paddingLeft = 8;
    badge.paddingRight = 8;
    badge.paddingTop = 4;
    badge.paddingBottom = 4;
    badge.cornerRadius = 999;
    badge.fills = [{ type: 'SOLID', color: { r: 0.93, g: 0.94, b: 0.97 } }];
    cardInner.appendChild(badge);
    const badgeText = figma.createText();
    badgeText.fontName = resolveFont(bodyFont, 500);
    badgeText.characters = scopeLabel(token.meta.scopes);
    badgeText.fontSize = 11;
    badge.appendChild(badgeText);

    const usage = figma.createText();
    usage.fontName = resolveFont(bodyFont, 400);
    usage.characters = `${token.meta.usage}\n✓ ${token.meta.example}\n✗ ${token.meta.dont}`;
    usage.fontSize = 12;
    usage.textAutoResize = 'HEIGHT';
    usage.resize(CARD_WIDTH - 32, usage.height);
    cardInner.appendChild(usage);
  }

  const typographySection = figma.createFrame();
  typographySection.name = 'Typography';
  typographySection.layoutMode = 'VERTICAL';
  typographySection.primaryAxisSizingMode = 'AUTO';
  typographySection.counterAxisSizingMode = 'AUTO';
  typographySection.itemSpacing = 16;
  typographySection.fills = [];
  canvas.appendChild(typographySection);

  const typographyTitle = figma.createText();
  typographyTitle.fontName = resolveFont(bodyFont, 700);
  typographyTitle.characters = 'Typography Styles';
  typographyTitle.fontSize = 24;
  typographySection.appendChild(typographyTitle);

  for (const style of TEXT_STYLES) {
    const row = figma.createFrame();
    row.layoutMode = 'VERTICAL';
    row.primaryAxisSizingMode = 'AUTO';
    row.counterAxisSizingMode = 'AUTO';
    row.itemSpacing = 4;
    row.paddingBottom = 12;
    row.fills = [];
    typographySection.appendChild(row);

    const sample = figma.createText();
    const role = style.name.startsWith('Display/') || style.name.startsWith('Heading/')
      ? 'display'
      : style.name.startsWith('Code/')
        ? 'mono'
        : 'body';
    sample.fontName = resolveFont(input.fonts?.[role] ?? (role === 'mono' ? 'Roboto Mono' : 'Inter'), weightFromRef(style.fontWeightRef));
    sample.characters = style.name;
    sample.fontSize =
      style.fontSizeRef === 'size/7xl'
        ? 48
        : style.fontSizeRef === 'size/6xl'
          ? 40
          : style.fontSizeRef === 'size/5xl'
            ? 32
            : 24;
    row.appendChild(sample);

    const meta = figma.createText();
    meta.fontName = resolveFont(bodyFont, 400);
    meta.characters = `${style.meta.usage} — ${style.meta.example}`;
    meta.fontSize = 12;
    meta.fills = [{ type: 'SOLID', color: { r: 0.42, g: 0.45, b: 0.52 } }];
    row.appendChild(meta);
  }

  const radiusSection = figma.createFrame();
  radiusSection.name = 'Radius & Opacity';
  radiusSection.layoutMode = 'VERTICAL';
  radiusSection.itemSpacing = 16;
  radiusSection.fills = [];
  canvas.appendChild(radiusSection);

  const radiusTitle = figma.createText();
  radiusTitle.fontName = resolveFont(bodyFont, 700);
  radiusTitle.characters = 'Border Radius';
  radiusTitle.fontSize = 24;
  radiusSection.appendChild(radiusTitle);

  const radiusRow = figma.createFrame();
  radiusRow.layoutMode = 'HORIZONTAL';
  radiusRow.itemSpacing = 16;
  radiusRow.fills = [];
  radiusSection.appendChild(radiusRow);

  for (const token of RADIUS_TOKENS) {
    const sample = figma.createFrame();
    sample.resize(96, 96);
    sample.cornerRadius = Math.min(token.value, 48);
    sample.fills = [{ type: 'SOLID', color: { r: 0.88, g: 0.9, b: 0.95 } }];
    sample.strokes = [{ type: 'SOLID', color: { r: 0.55, g: 0.58, b: 0.65 } }];
    sample.strokeWeight = 1;
    radiusRow.appendChild(sample);

    const label = figma.createText();
    label.fontName = resolveFont(bodyFont, 500);
    label.characters = `${token.name}\n${token.value}px`;
    label.fontSize = 11;
    label.y = 104;
    sample.appendChild(label);
  }

  const effectsTitle = figma.createText();
  effectsTitle.fontName = resolveFont(bodyFont, 700);
  effectsTitle.characters = 'Effects';
  effectsTitle.fontSize = 24;
  radiusSection.appendChild(effectsTitle);

  const effectsRow = figma.createFrame();
  effectsRow.layoutMode = 'HORIZONTAL';
  effectsRow.itemSpacing = 24;
  effectsRow.fills = [];
  radiusSection.appendChild(effectsRow);

  for (const effect of EFFECT_STYLE_DEFS) {
    const card = figma.createFrame();
    card.resize(160, 120);
    card.cornerRadius = 12;
    card.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
    card.effects = effect.layers.map((layer) => ({
      type: 'DROP_SHADOW',
      color: { r: 0, g: 0, b: 0, a: layer.alpha },
      offset: { x: layer.x, y: layer.y },
      radius: layer.blur,
      spread: layer.spread,
      visible: true,
      blendMode: 'NORMAL',
    }));
    effectsRow.appendChild(card);

    const label = figma.createText();
    label.fontName = resolveFont(bodyFont, 500);
    label.characters = `${effect.name}\n${effect.usage}`;
    label.fontSize = 11;
    label.y = 130;
    card.appendChild(label);
  }

  figma.viewport.scrollAndZoomIntoView([canvas]);
}
