import assert from 'node:assert/strict';
import test from 'node:test';
import './existing-foundations.test';
import './component-library.test';
import './button-showcase.test';
import './responsive-layout.test';
import './icons.test';
import './component-qa.test';
import './component-repair.test';
import './accessibility-checks.test';
import './geometry.test';
import './library-showcase.test';
import './developer-tokens.test';
import './pilot-impact.test';
import { normalizeProductState } from '../src/product';
import { componentSemanticRoles, controlContrastColors, darkenForWhiteButtonLabel, generateComponentColors } from '../src/generators/components';
import { hexToRgb as buttonHexToRgb, rgbToHex as buttonRgbToHex } from '../src/color/oklch';

test('white button labels pass on the teal and red fills reported in Figma', () => {
  for (const fill of ['#497777', '#345858', '#224042', '#FF2634', '#E90020']) {
    const adjusted = buttonRgbToHex(darkenForWhiteButtonLabel(buttonHexToRgb(fill)));
    assert.ok(contrastRatio('#FFFFFF', adjusted) >= 4.5, `White on ${adjusted}`);
  }
  assert.deepEqual(darkenForWhiteButtonLabel(buttonHexToRgb('#224042')), buttonHexToRgb('#224042'));
});

test('Community release requires a complete verified license for persisted Pro', () => {
  for (const plan of ['pro', 'team', 'free']) {
    const state = normalizeProductState({plan, license:{status:'active'}, usage:{generations:3}});
    assert.equal(state.plan, 'free');
    assert.equal(state.usage.generations, 3);
  }
  assert.equal(normalizeProductState({plan:'free', license:{status:'active',key:'license-key-1234',instanceId:'instance-id-1234',validatedAt:1},usage:{}}).plan, 'pro');
  assert.equal(normalizeProductState({plan:'pro'}).plan, 'free');
});
import { generateBrandNeutralScale, generateScaleFromBase, hexToRgb, rgbToHex, rgbToOklch } from '../src/color/oklch';
import { SEMANTIC_COLORS } from '../src/tokens/semantic-colors';
import { contrastRatio, resolveSemanticMappings } from '../src/tokens/semantic-mappings';
import { buildPrimitiveHexValues, buildPrimitiveScales } from '../src/generators/primitives';
import { COMPONENT_COLORS, validateComponentColorDefinitions } from '../src/tokens/component-colors';
import { generateRadiusVariables, generateOpacityVariables } from '../src/generators/dimensions';
import { generateGeometryVariables } from '../src/generators/geometry';
import { generateTypographyVariables } from '../src/generators/typography-vars';
import type { GenerateInput } from '../src/types';
import { getOrCreateCollection, getOrCreatePrimitiveColor, type ReconciliationContext } from '../src/utils/variables';

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

test('all component color values alias semantic roles and migration preserves variable IDs', () => {
  const prior = globalThis.figma;
  const collection = { name: '04 · Components', modes: [{ name: 'Light', modeId: 'l' }, { name: 'Dark', modeId: 'd' }] } as VariableCollection;
  const fakeVariable = (name: string, id = name) => ({
    name, id, resolvedType: 'COLOR',
    valuesByMode: {} as Record<string, VariableValue>,
    setValueForMode(mode: string, value: VariableValue) { this.valuesByMode[mode] = value; },
    setVariableCodeSyntax() {},
  }) as unknown as Variable;
  const existing = fakeVariable('tabs/item/selected', 'existing-tab-id');
  const context: ReconciliationContext = {
    collections: new Map([[collection.name, collection]]),
    variables: new Map([[collection.name, new Map([[existing.name, existing]])]]),
    textStyles: new Map(), effectStyles: new Map(),
  };
  Object.assign(globalThis, { figma: { variables: {
    createVariableAlias: (variable: Variable) => ({ type: 'VARIABLE_ALIAS', id: variable.id }),
    createVariable: (name: string) => fakeVariable(name, `component:${name}`),
  } } });
  try {
    const light = new Map(SEMANTIC_COLORS.map(token => [token.name, hexToRgb('#666666')]));
    const dark = new Map(light);
    const roles = componentSemanticRoles(light, dark);
    for (const role of roles.values()) {
      light.set(role.name, role.light);
      dark.set(role.name, role.dark);
    }
    const semanticVariables = new Map([...light.keys()].map(name => [name, fakeVariable(name, `semantic:${name}`)]));
    const result = generateComponentColors({ collection, modeIds: {}, variables: semanticVariables, lightColors: light, darkColors: dark }, context);
    assert.equal(result.variables.get(existing.name), existing);
    assert.equal(result.variables.size, COMPONENT_COLORS.length + 4);
    for (const variable of result.variables.values()) {
      for (const mode of ['l', 'd']) {
        assert.equal((variable.valuesByMode[mode] as VariableAlias).type, 'VARIABLE_ALIAS');
        assert.match((variable.valuesByMode[mode] as VariableAlias).id, /^semantic:/);
      }
    }
    assert.deepEqual(existing.valuesByMode.l, { type: 'VARIABLE_ALIAS', id: 'semantic:accessible/tabs/item/selected' });
  } finally {
    Object.assign(globalThis, { figma: prior });
  }
});

test('new files separate Brand from Foundations while legacy collections retain their variables', () => {
  const prior = globalThis.figma;
  const fakeCollection = (name: string) => ({
    name, defaultModeId: 'value', modes: [{ name: 'Value', modeId: 'value' }],
  }) as VariableCollection;
  Object.assign(globalThis, { figma: { variables: {
    createVariableCollection: fakeCollection,
    createVariableAlias: (variable: Variable) => ({ type: 'VARIABLE_ALIAS', id: variable.id }),
    createVariable: (name: string, _: VariableCollection, resolvedType: VariableResolvedDataType) => ({
      name, resolvedType, id: name, valuesByMode: {} as Record<string, VariableValue>,
      setValueForMode(id: string, value: VariableValue) { this.valuesByMode[id] = value; },
      setVariableCodeSyntax() {},
    }),
  } } });
  const context: ReconciliationContext = { collections: new Map(), variables: new Map(), textStyles: new Map(), effectStyles: new Map() };
  try {
    const { collection } = getOrCreateCollection(context, 'Color Primitives', ['Value']);
    const color = getOrCreatePrimitiveColor(context, collection, 'primary/500');
    generateRadiusVariables(context);
    const geometry = generateGeometryVariables(context);
    const typography = generateTypographyVariables(context, {} as GenerateInput);
    generateOpacityVariables(context);
    assert.deepEqual([...context.collections.keys()], ['01 · Brand', '02 · Foundations']);
    const foundations = context.variables.get('02 · Foundations')!;
    assert.equal(context.variables.get('01 · Brand')?.get('color/primary/500'), color);
    assert.ok(foundations.has('radius/md'));
    assert.equal(foundations.get('spacing/16'), geometry.spacing.get(16));
    assert.equal(typography.collection.name, '02 · Foundations');
    assert.ok(foundations.has('typography/font/body'));
    assert.ok(foundations.has('opacity/50'));

    const old = fakeCollection('DD / Component Geometry');
    const spacing = geometry.spacing.get(16)!;
    context.collections.set(old.name, old);
    context.variables.set(old.name, new Map([[spacing.name, spacing]]));
    generateGeometryVariables(context);
    assert.equal(context.collections.get('Foundations · Spacing'), old);
    assert.equal(context.variables.get(old.name)?.get(spacing.name), spacing);

    const previousBrand = fakeCollection('01 · Foundations');
    const originalRadius = foundations.get('radius/md')!;
    const previous: ReconciliationContext = {
      collections: new Map([[previousBrand.name, previousBrand]]),
      variables: new Map([[previousBrand.name, new Map([[originalRadius.name, originalRadius]])]]),
      textStyles: new Map(), effectStyles: new Map(),
    };
    generateRadiusVariables(previous);
    assert.equal(previous.collections.get('01 · Brand'), previousBrand);
    assert.equal(previous.variables.get('01 · Brand')?.get(originalRadius.name), originalRadius);
    const copiedRadius = previous.variables.get('02 · Foundations')?.get(originalRadius.name)!;
    assert.equal(copiedRadius.valuesByMode.value, originalRadius.valuesByMode.value);
    copiedRadius.description = 'Aliases 01 · Brand / radius/md to preserve existing bindings.';
    copiedRadius.setValueForMode('value', { type: 'VARIABLE_ALIAS', id: originalRadius.id });
    generateRadiusVariables(previous);
    assert.equal(previous.variables.get('02 · Foundations')?.get(originalRadius.name), copiedRadius);
    assert.equal(copiedRadius.valuesByMode.value, originalRadius.valuesByMode.value);
  } finally {
    Object.assign(globalThis, { figma: prior });
  }
});

test('hex conversion accepts web shorthand and preserves canonical colors', () => {
  assert.equal(rgbToHex(hexToRgb('#fff')), '#FFFFFF');
  assert.equal(rgbToHex(hexToRgb('#6366F1')), '#6366F1');
  assert.throws(() => hexToRgb('#12'), /Invalid hex color/);
});

test('generated scales contain every expected step and preserve the brand at 500', () => {
  const scale = generateScaleFromBase('#6366F1');
  assert.deepEqual(Object.keys(scale).map(Number), STEPS);
  assert.equal(scale[500], '#6366F1');
});

test('generated scale lightness is monotonic from 50 through 950', () => {
  for (const brand of ['#6366F1', '#FFFFFF', '#000000', '#EC4899', '#00FF00']) {
    const scale = generateScaleFromBase(brand);
    for (let index = 1; index < STEPS.length; index += 1) {
      const previousLightness = rgbToOklch(hexToRgb(scale[STEPS[index - 1]])).l;
      const currentLightness = rgbToOklch(hexToRgb(scale[STEPS[index]])).l;
      assert.ok(
        previousLightness >= currentLightness,
        `${brand}: ${STEPS[index - 1]} should not be darker than ${STEPS[index]}`,
      );
      assert.match(scale[STEPS[index]], /^#[0-9A-F]{6}$/);
    }
  }
});

test('status foundations use fixed Tailwind ramps while neutral follows primary hue', () => {
  const scales = buildPrimitiveScales({
    primary: '#6366F1',
    secondary: '#EC4899',
    tertiary: '#8B5CF6',
  });
  assert.deepEqual(scales.neutral, generateBrandNeutralScale('#6366F1'));
  assert.notEqual(scales.neutral[50], '#FAFAFA');
  for (const family of ['success', 'warning', 'error', 'info'] as const) {
    assert.deepEqual(Object.keys(scales[family]).map(Number), STEPS);
  }
});

test('brand neutral scale stays restrained, monotonic, and changes with primary hue', () => {
  const indigo = generateBrandNeutralScale('#6366F1');
  const orange = generateBrandNeutralScale('#F97316');

  assert.notDeepEqual(indigo, orange);
  for (let index = 0; index < STEPS.length; index += 1) {
    const color = rgbToOklch(hexToRgb(indigo[STEPS[index]]));
    assert.ok(color.c <= 0.024, `${STEPS[index]} neutral is too saturated`);
    if (index > 0) {
      const previous = rgbToOklch(hexToRgb(indigo[STEPS[index - 1]])).l;
      assert.ok(previous > color.l, `${STEPS[index]} neutral must be darker than the prior step`);
    }
  }
});

test('surface hierarchy includes a distinct subtle surface and valid elevation modes', () => {
  const tokens = new Map(SEMANTIC_COLORS.map((token) => [token.name, token]));
  assert.equal(tokens.get('surface/subtle')?.dark, 'neutral/950');
  assert.equal(tokens.get('surface/default')?.dark, 'neutral/900');
  assert.equal(tokens.get('surface/default')?.light, 'neutral/50');
  assert.equal(tokens.get('surface/raised')?.dark, 'neutral/800');
  assert.equal(tokens.get('surface/overlay')?.dark, 'neutral/800');
});

test('semantic taxonomy includes complete action, status, and icon groups', () => {
  const names = new Set(SEMANTIC_COLORS.map((token) => token.name));
  for (const family of ['primary', 'secondary', 'tertiary']) {
    for (const state of ['default', 'hover', 'active', 'subtle', 'muted', 'on-primary', 'on-primary-muted', 'icon']) {
      assert.ok(names.has(`action/${family}/${state}`), `Missing action/${family}/${state}`);
    }
  }
  for (const status of ['success', 'warning', 'error', 'info']) {
    for (const state of ['default', 'hover', 'subtle', 'muted', 'border', 'text', 'on-color', 'icon']) {
      assert.ok(names.has(`status/${status}/${state}`), `Missing status/${status}/${state}`);
    }
  }
  for (const strength of ['subtle', 'default', 'strong']) {
    assert.ok(names.has(`icon/${strength}`), `Missing icon/${strength}`);
  }
});

test('component tokens cover core families and reference valid semantic colors', () => {
  const semanticNames = new Set(SEMANTIC_COLORS.map((token) => token.name));
  assert.doesNotThrow(() => validateComponentColorDefinitions(semanticNames));
  const names = new Set(COMPONENT_COLORS.map(token => token.name));
  for (const family of ['primary', 'secondary', 'tertiary', 'destructive']) {
    for (const state of ['default', 'hover', 'pressed']) {
      assert.ok(names.has(`button/${family}/content/${state}`));
    }
  }
  for (const family of ['button', 'input', 'card', 'dialog', 'checkbox', 'radio', 'switch', 'select', 'textarea', 'alert', 'badge', 'tooltip', 'tabs', 'menu-item', 'dropdown', 'breadcrumb', 'pagination', 'sidebar-item', 'avatar', 'tag', 'accordion', 'list-item', 'stat-card', 'table-cell', 'toast', 'popover', 'drawer', 'bottom-sheet', 'empty-state', 'combobox', 'multi-select', 'file-upload', 'skeleton', 'progress', 'spinner', 'date-picker', 'form-field', 'data-table', 'modal', 'command-palette', 'stepper', 'notification-item']) {
    assert.ok(COMPONENT_COLORS.some((token) => token.name.startsWith(`${family}/`)));
  }
  for (const token of COMPONENT_COLORS) assert.ok(semanticNames.has(token.semantic));
});

test('solid action and status foregrounds automatically meet WCAG AA', () => {
  const input = {
    primary: '#6366F1',
    secondary: '#EC4899',
    tertiary: '#8B5CF6',
  };
  const hexValues = new Map<string, string>([['white', '#FFFFFF'], ['black', '#000000']]);
  for (const [scaleName, scale] of Object.entries(buildPrimitiveScales(input))) {
    for (const step of STEPS) hexValues.set(`${scaleName}/${step}`, scale[step]);
  }
  const mappings = resolveSemanticMappings(input, hexValues);
  for (const family of ['primary', 'secondary', 'tertiary']) {
    const foreground = mappings.get(`action/${family}/on-primary`)!;
    const background = mappings.get(`action/${family}/default`)!;
    assert.ok(contrastRatio(hexValues.get(foreground.light)!, hexValues.get(background.light)!) >= 4.5);
    assert.ok(contrastRatio(hexValues.get(foreground.dark)!, hexValues.get(background.dark)!) >= 4.5);
  }
  for (const status of ['success', 'warning', 'error', 'info']) {
    const foreground = mappings.get(`status/${status}/on-color`)!;
    const background = mappings.get(`status/${status}/default`)!;
    assert.ok(contrastRatio(hexValues.get(foreground.light)!, hexValues.get(background.light)!) >= 4.5);
    assert.ok(contrastRatio(hexValues.get(foreground.dark)!, hexValues.get(background.dark)!) >= 4.5);
  }
});
import './component-slots.test';
import './effect-modes.test';

import './visual-style.test';

test('control contrast survives light and dark palettes from saturated, light, and dark brands', () => {
  for (const primary of ['#4C6BB1', '#FF2634', '#00FF00', '#FFFFFF', '#000000']) {
    const input = { primary, secondary: '#EC4899', tertiary: '#497777' };
    const hexValues = new Map([['white', '#FFFFFF'], ['black', '#000000']]);
    for (const [name, scale] of Object.entries(buildPrimitiveScales(input))) {
      for (const step of STEPS) hexValues.set(`${name}/${step}`, scale[step]);
    }
    const mappings = resolveSemanticMappings(input, hexValues);
    for (const mode of ['light', 'dark'] as const) {
      const semantics = new Map([...mappings].map(([name, mapping]) => [name, hexToRgb(hexValues.get(mapping[mode])!)]));
      const colors = controlContrastColors(semantics);
      const check = (foreground: string, background: string, minimum: number) => {
        const ratio = contrastRatio(rgbToHex(colors.get(foreground)!), rgbToHex(colors.get(background) ?? semantics.get(background)!));
        assert.ok(ratio >= minimum, `${primary} ${mode}: ${foreground} on ${background} = ${ratio}:1`);
      };
      check('tabs/item/selected', 'surface/default', 3);
      check('tabs/content/selected', 'tabs/item/selected', 4.5);
      for (const state of ['upcoming', 'current', 'complete', 'error']) {
        check(`stepper/indicator-content/${state}`, `stepper/indicator/${state}`, 4.5);
      }
      for (const state of ['off', 'hover', 'on']) {
        check(`switch/track/${state}`, 'surface/default', 3);
        check(`switch/thumb/${state}`, `switch/track/${state}`, 3);
      }
      for (const control of ['checkbox', 'radio']) {
        check(`${control}/icon/selected`, `${control}/container/selected`, 3);
        check(`${control}/label/disabled`, 'surface/default', 4.5);
      }
    }
  }
});

test('all action states pair readable semantic labels and generated component colors', () => {
  for (const brand of ['#6366F1', '#FFFFFF', '#000000', '#747474', '#00FF00', '#FF2634', '#FFE300']) {
    const input = { primary: brand, secondary: brand, tertiary: brand };
    const hex = buildPrimitiveHexValues(input);
    const map = resolveSemanticMappings(input, hex);
    const resolved = (mode: 'light' | 'dark') => new Map([...map].map(([name, mapping]) =>
      [name, hexToRgb(hex.get(mapping[mode])!)]));
    const roles = componentSemanticRoles(resolved('light'), resolved('dark'));
    for (const mode of ['light','dark'] as const) {
      for (const family of ['primary','secondary','tertiary']) {
        for (const state of ['default','hover','active']) {
          const label = state === 'default' ? 'on-primary' : 'on-' + state;
          const ink = hex.get(map.get('action/' + family + '/' + label)![mode])!;
          const fill = hex.get(map.get('action/' + family + '/' + state)![mode])!;
          assert.ok(contrastRatio(ink,fill) >= 4.5, [brand,mode,family,state,ink,fill].join(' '));
          const componentState = state === 'active' ? 'pressed' : state;
          const component = (part: string) => rgbToHex(roles.get('button/' + family + '/' + part + '/' + componentState)![mode]);
          assert.ok(contrastRatio(component('content'),component('container')) >= 4.5);
        }
      }
    }
  }
});

test('state overrides take precedence without changing other states', () => {
  const input = { primary:'#6366F1',secondary:'#EC4899',tertiary:'#8B5CF6' };
  const hex = buildPrimitiveHexValues(input);
  const original = resolveSemanticMappings(input, hex);
  const name = 'action/primary/on-hover';
  assert.equal(original.get(name)?.light, 'white');
  assert.equal(original.get('action/primary/on-primary')?.light, 'black');
  const forced = { light:'black',dark:'white' };
  const changed = resolveSemanticMappings({ ...input, semanticOverrides: { [name]:forced } }, hex);
  assert.deepEqual(changed.get(name),forced);
  assert.deepEqual(changed.get('action/primary/on-active'),original.get('action/primary/on-active'));
  assert.deepEqual(changed.get('action/primary/hover'),original.get('action/primary/hover'));
});
