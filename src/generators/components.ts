import { COMPONENT_COLORS, validateComponentColorDefinitions } from '../tokens/component-colors';
import { SEMANTIC_COLORS } from '../tokens/semantic-colors';
import { COMPONENT_TOKENS_COLLECTION } from '../types';
import { configureVariable, getOrCreateCollection, getOrCreateVariable } from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';
import type { SemanticResult } from './semantic';
import { contrastRatio } from '../tokens/semantic-mappings';
import { rgbToHex } from '../color/oklch';

const solidButtonContent = /^button\/(primary|secondary|tertiary|destructive)\/content\/(default|hover|pressed)$/;
const solidButtonContainer = /^button\/(primary|secondary|tertiary|destructive)\/container\/(default|hover|pressed|disabled)$/;
const disabledButtonLabel = /^button\/(primary|secondary|tertiary|destructive|outline)\/content\/disabled$/;
const whiteLabelButton = /^button\/(tertiary|destructive)\/(content|container)\/(default|hover|pressed)$/;

export function darkenForWhiteButtonLabel(color: RGB): RGB {
  if (contrastRatio('#FFFFFF', rgbToHex(color)) >= 4.5) return color;
  let low = 0;
  let high = 1;
  const shade = (scale: number): RGB => ({ r: color.r * scale, g: color.g * scale, b: color.b * scale });
  for (let iteration = 0; iteration < 16; iteration++) {
    const scale = (low + high) / 2;
    if (contrastRatio('#FFFFFF', rgbToHex(shade(scale))) >= 4.52) low = scale;
    else high = scale;
  }
  return shade(low);
}

function adjustContrast(color: RGB, background: RGB, minimum = 4.5): RGB {
  const surface = rgbToHex(background);
  if (contrastRatio(rgbToHex(color), surface) >= minimum) return color;
  const target = contrastRatio('#FFFFFF', surface) >= contrastRatio('#000000', surface) ? 1 : 0;
  let low = 0;
  let high = 1;
  const mix = (amount: number): RGB => ({
    r: color.r + (target - color.r) * amount,
    g: color.g + (target - color.g) * amount,
    b: color.b + (target - color.b) * amount,
  });
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (contrastRatio(rgbToHex(mix(mid)), surface) >= minimum + 0.02) high = mid;
    else low = mid;
  }
  return mix(high);
}

export interface ComponentTokenResult {
  semanticCollection?: VariableCollection;
  collection: VariableCollection;
  modeIds: Record<string, string>;
  variables: Map<string, Variable>;
  fallbackColors: Map<string, RGB>;
  lightColors: Map<string, RGB>;
  darkColors: Map<string, RGB>;
}

export function switchContrastColors(source: ReadonlyMap<string, RGB>): Map<string, RGB> {
  const surface = source.get('surface/default')!;
  const neutral = source.get('background/muted')!;
  const off = adjustContrast(neutral, surface, 3);
  const hover = adjustContrast(neutral, surface, 3.35);
  const on = adjustContrast(source.get('action/primary/default')!, surface, 3);
  return new Map([
    ['switch/track/off', off],
    ['switch/track/hover', hover],
    ['switch/track/on', on],
    ['switch/track/disabled', neutral],
    ['switch/thumb/off', adjustContrast(source.get('surface/raised')!, off, 3)],
    ['switch/thumb/hover', adjustContrast(source.get('surface/raised')!, hover, 3)],
    ['switch/thumb/on', adjustContrast(source.get('action/primary/on-primary')!, on, 3)],
    ['switch/thumb/disabled', adjustContrast(source.get('surface/subtle')!, neutral, 3)],
    ['switch/label/disabled', adjustContrast(source.get('text/disabled')!, surface)],
  ]);
}

export function controlContrastColors(source: ReadonlyMap<string, RGB>): Map<string, RGB> {
  const colors = switchContrastColors(source);
  const surface = source.get('surface/default')!;
  const selected = adjustContrast(source.get('action/primary/default')!, surface, 3);
  colors.set('tabs/item/selected', selected);
  colors.set('tabs/content/selected', adjustContrast(source.get('action/primary/on-primary')!, selected));
  for (const [state, fill, content] of [
    ['upcoming', 'background/muted', 'text/secondary'],
    ['current', 'action/primary/default', 'action/primary/on-primary'],
    ['complete', 'status/success/default', 'status/success/on-color'],
    ['error', 'status/error/default', 'status/error/on-color'],
  ] as const) {
    const marker = adjustContrast(source.get(fill)!, surface, state === 'upcoming' ? 2 : 3);
    colors.set(`stepper/indicator/${state}`, marker);
    colors.set(`stepper/indicator-content/${state}`, adjustContrast(source.get(content)!, marker));
  }
  for (const control of ['checkbox', 'radio']) {
    colors.set(`${control}/container/selected`, selected);
    colors.set(`${control}/border/selected`, selected);
    colors.set(`${control}/icon/selected`, adjustContrast(source.get('action/primary/on-primary')!, selected, 3));
    colors.set(`${control}/label/disabled`, adjustContrast(source.get('text/disabled')!, surface));
  }
  for (const token of COMPONENT_COLORS) {
    if (/^(input|textarea|select|combobox|multi-select|checkbox|radio)\/border\/(default|hover|focus|error)$/.test(token.name) || token.name === 'focus-ring/default') {
      colors.set(token.name, adjustContrast(source.get(token.semantic)!, surface, 3));
    }
  }
  return colors;
}

const componentSemanticNames = new Map(COMPONENT_COLORS.map(token => [token.name, token.semantic]));

export function componentColorValue(
  name: string,
  semantic: string,
  source: ReadonlyMap<string, RGB>,
  controls: ReadonlyMap<string, RGB>,
): { color: RGB; direct: boolean } {
  const button = solidButtonContent.exec(name);
  const background = button && componentSemanticNames.get(`button/${button[1]}/container/${button[2]}`);
  let color = source.get(semantic)!;
  let direct = false;
  const whiteLabel = whiteLabelButton.exec(name);
  const controlColor = controls.get(name);
  if (controlColor) {
    color = controlColor;
    direct = true;
  } else if (disabledButtonLabel.test(name)) {
    const surface = name.startsWith('button/outline/') ? 'surface/default' : 'background/muted';
    color = adjustContrast(color, source.get(surface)!);
    direct = true;
  } else if (whiteLabel) {
    color = whiteLabel[2] === 'content' ? { r: 1, g: 1, b: 1 } : darkenForWhiteButtonLabel(color);
  } else if (background) {
    const surface = rgbToHex(source.get(background)!);
    if (contrastRatio(rgbToHex(color), surface) < 4.5) {
      const channel = contrastRatio('#FFFFFF', surface) >= contrastRatio('#000000', surface) ? 1 : 0;
      color = { r: channel, g: channel, b: channel };
    }
  }
  // Give solid button fills and labels paired roles in Semantic Colors.
  if (background || solidButtonContainer.test(name)) direct = true;
  return { color, direct };
}

export function componentSemanticRoles(light: ReadonlyMap<string, RGB>, dark: ReadonlyMap<string, RGB>) {
  const roles = new Map<string, { name: string; light: RGB; dark: RGB; source?: string }>();
  const lightControls = controlContrastColors(light);
  const darkControls = controlContrastColors(dark);
  for (const token of COMPONENT_COLORS) {
    const l = componentColorValue(token.name, token.semantic, light, lightControls);
    const d = componentColorValue(token.name, token.semantic, dark, darkControls);
    if (l.direct || d.direct) {
      roles.set(token.name, { name: `accessible/${token.name}`, light: l.color, dark: d.color, source: token.semantic });
    }
  }
  const neutral = (shade: 'black' | 'white'): RGB => {
    const channel = shade === 'white' ? 1 : 0;
    return { r: channel, g: channel, b: channel };
  };
  for (const l of ['black', 'white'] as const) {
    for (const d of ['black', 'white'] as const) {
      const name = `accessibility/text/${l}-${d}`;
      roles.set(name, { name, light: neutral(l), dark: neutral(d) });
    }
  }
  return roles;
}

export function generateComponentColors(
  semantics: SemanticResult,
  context: ReconciliationContext,
): ComponentTokenResult {
  validateComponentColorDefinitions(new Set(SEMANTIC_COLORS.map((token) => token.name)));
  const { collection, modeIds } = getOrCreateCollection(
    context,
    COMPONENT_TOKENS_COLLECTION,
    ['Light', 'Dark'],
  );
  const variables = new Map<string, Variable>();
  const fallbackColors = new Map<string, RGB>();
  const lightColors = new Map<string, RGB>();
  const darkColors = new Map<string, RGB>();
  const roles = componentSemanticRoles(semantics.lightColors, semantics.darkColors);

  const bind = (name: string, semanticName: string): Variable => {
    const semantic = semantics.variables.get(semanticName);
    const light = semantics.lightColors.get(semanticName);
    const dark = semantics.darkColors.get(semanticName);
    if (!semantic || !light || !dark) throw new Error(`Missing semantic color ${semanticName}. Use Create / update foundations to add it.`);
    const variable = getOrCreateVariable(context, collection, name, 'COLOR');
    const alias = figma.variables.createVariableAlias(semantic);
    variable.setValueForMode(modeIds.Light, alias);
    variable.setValueForMode(modeIds.Dark, alias);
    variables.set(name, variable);
    fallbackColors.set(name, light);
    lightColors.set(name, light);
    darkColors.set(name, dark);
    return variable;
  };

  for (const token of COMPONENT_COLORS) {
    const semanticName = roles.get(token.name)?.name ?? token.semantic;
    const variable = bind(token.name, semanticName);
    configureVariable(variable, token.meta, token.meta.scopes, `component/${token.name}`);
    variable.description += ` Aliases Semantic Colors / ${semanticName}.`;
  }
  for (const [name, role] of roles) {
    if (role.source) continue;
    const variable = bind(name, role.name);
    variable.description = `Contrast repair for text. Aliases Semantic Colors / ${role.name}.`;
    variable.scopes = ['TEXT_FILL'];
  }
  return { collection, semanticCollection: semantics.collection, modeIds, variables, fallbackColors, lightColors, darkColors };
}
