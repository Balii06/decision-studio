import { EFFECT_STYLE_DEFS, TEXT_STYLES } from '../tokens/definitions';
import {
  configureVariable,
  getOrCreateCollection,
  getOrCreateEffectStyle,
  getOrCreateTextStyle,
  getOrCreateVariable,
} from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';
import type { FontResolver } from '../utils/variables';
import type { GenerateInput } from '../types';
import type { TypographyResult } from './typography-vars';

function getNumberVariable(
  typography: TypographyResult,
  name: string,
): number {
  const variable = typography.variables.get(name);
  if (!variable) throw new Error(`Missing typography variable: ${name}`);
  const value = variable.valuesByMode[typography.modeId];
  if (typeof value !== 'number') throw new Error(`Typography variable ${name} is not numeric`);
  return value;
}

function getVariable(typography: TypographyResult, name: string): Variable {
  const variable = typography.variables.get(name);
  if (!variable) throw new Error(`Missing typography variable: ${name}`);
  return variable;
}

const LEGACY_TEXT_STYLE_NAMES: Record<string, string[]> = {
  'Body/Large/Regular': ['DD / Body/Large'],
  'Body/Medium/Regular': ['DD / Body/Medium'],
  'Body/Small/Regular': ['DD / Body/Small'],
  'Overline/Medium': ['DD / Overline/Regular'],
};

export function generateTextStyles(
  typography: TypographyResult,
  context: ReconciliationContext,
  input: GenerateInput,
  resolveFont: FontResolver,
): number {
  let count = 0;

  for (const styleDef of TEXT_STYLES) {
    const fontSize = getNumberVariable(typography, styleDef.fontSizeRef);
    const fontWeight = getNumberVariable(typography, styleDef.fontWeightRef);
    const lineHeight = getNumberVariable(typography, styleDef.lineHeightRef);
    const letterSpacing = getNumberVariable(typography, styleDef.letterSpacingRef);
    const role = styleDef.name.startsWith('Display/') || styleDef.name.startsWith('Heading/')
      ? 'display'
      : styleDef.name.startsWith('Code/')
        ? 'mono'
        : 'body';
    const family = input.fonts?.[role] ?? (role === 'mono' ? 'Roboto Mono' : 'Inter');
    const fontName = resolveFont(family, fontWeight);

    const textStyle = getOrCreateTextStyle(
      context,
      `DD / ${styleDef.name}`,
      LEGACY_TEXT_STYLE_NAMES[styleDef.name],
    );
    textStyle.fontName = fontName;
    textStyle.fontSize = fontSize;
    textStyle.lineHeight = { unit: 'PIXELS', value: lineHeight };
    textStyle.letterSpacing = { unit: 'PIXELS', value: letterSpacing };
    textStyle.textCase = styleDef.textCase;

    textStyle.setBoundVariable('fontFamily', getVariable(typography, `font/${role}`));
    textStyle.setBoundVariable('fontSize', getVariable(typography, styleDef.fontSizeRef));
    textStyle.setBoundVariable('fontWeight', getVariable(typography, styleDef.fontWeightRef));
    textStyle.setBoundVariable('lineHeight', getVariable(typography, styleDef.lineHeightRef));
    textStyle.setBoundVariable(
      'letterSpacing',
      getVariable(typography, styleDef.letterSpacingRef),
    );

    textStyle.description = [
      'All typography properties are bound to reusable shared typography variables.',
      'Recommended color: text/primary',
      `Usage: ${styleDef.meta.usage}`,
      `Example: ${styleDef.meta.example}`,
      `Do: ${styleDef.meta.do}`,
      `Don't: ${styleDef.meta.dont}`,
    ].join('\n');

    count += 1;
  }

  return count;
}

export function generateEffectStyles(context: ReconciliationContext, includeDark = true): number {
  let count = 0;
  const { collection, modeIds } = getOrCreateCollection(context, 'Effects', includeDark ? ['Light', 'Dark'] : ['Light']);

  for (const effectDef of EFFECT_STYLE_DEFS) {
    const style = getOrCreateEffectStyle(context, `DD / ${effectDef.name}`);
    style.effects = effectDef.layers.map((layer, layerIndex) => {
      const darkLayer = effectDef.darkLayers[layerIndex] ?? layer;
      const prefix = `${effectDef.name.toLowerCase()}/layer-${layerIndex + 1}`;
      const values = {
        color: { value: { r: 0, g: 0, b: 0, a: layer.alpha }, type: 'COLOR' as const },
        offsetX: { value: layer.x, type: 'FLOAT' as const },
        offsetY: { value: layer.y, type: 'FLOAT' as const },
        radius: { value: layer.blur, type: 'FLOAT' as const },
        spread: { value: layer.spread, type: 'FLOAT' as const },
      };
      const darkValues = {
        color: { value: { r: 0, g: 0, b: 0, a: darkLayer.alpha }, type: 'COLOR' as const },
        offsetX: { value: darkLayer.x, type: 'FLOAT' as const },
        offsetY: { value: darkLayer.y, type: 'FLOAT' as const },
        radius: { value: darkLayer.blur, type: 'FLOAT' as const },
        spread: { value: darkLayer.spread, type: 'FLOAT' as const },
      };

      const variables = new Map<VariableBindableEffectField, Variable>();
      for (const [field, definition] of Object.entries(values) as Array<
        [VariableBindableEffectField, (typeof values)[keyof typeof values]]
      >) {
        const variableName = `${prefix}/${field}`;
        const variable = getOrCreateVariable(
          context,
          collection,
          variableName,
          definition.type,
        );
        variable.setValueForMode(modeIds.Light, definition.value);
        if (includeDark) variable.setValueForMode(modeIds.Dark, darkValues[field].value);
        configureVariable(
          variable,
          {
            usage: `${effectDef.name} layer ${layerIndex + 1} ${field}`,
            example: `Variable-bound property in DD / ${effectDef.name}`,
            do: 'Edit this variable to update the connected effect style',
            dont: 'Do not detach the variable from the effect style',
            category: 'effect',
          },
          definition.type === 'COLOR' ? ['EFFECT_COLOR'] : ['EFFECT_FLOAT'],
          variableName,
        );
        variables.set(field, variable);
      }

      let effect: Effect = {
        type: 'DROP_SHADOW',
        color: values.color.value,
        offset: { x: layer.x, y: layer.y },
        radius: layer.blur,
        spread: layer.spread,
        visible: true,
        blendMode: 'NORMAL',
      };
      for (const [field, variable] of variables) {
        effect = figma.variables.setBoundVariableForEffect(effect, field, variable);
      }
      return effect;
    });
    style.description = [
      `Usage: ${effectDef.usage}`,
      `Example: ${effectDef.example}`,
      includeDark ? 'All effect properties are bound to Light and Dark 05 · Effects variables.' : 'All effect properties are bound to Light 05 · Effects variables.',
      'Do: Apply from the Effects panel',
      "Don't: Recreate with manual shadow values",
    ].join('\n');
    count += 1;
  }

  return count;
}
