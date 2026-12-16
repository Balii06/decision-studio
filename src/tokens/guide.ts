import type { GenerateInput, GuideEntry, TokenMeta } from '../types';
import { scopeLabel } from './scopes';
import { SEMANTIC_COLORS } from './semantic-colors';
import { COMPONENT_COLORS } from './component-colors';
import { resolveSemanticMappings } from './semantic-mappings';
import { buildPrimitiveScales } from '../generators/primitives';
import { COLOR_STEPS } from '../types';
import {
  EFFECT_STYLE_DEFS,
  OPACITY_TOKENS,
  RADIUS_TOKENS,
  TEXT_STYLES,
  TYPOGRAPHY_NUMBERS,
} from './definitions';

export function formatDescription(meta: TokenMeta): string {
  return [
    `Usage: ${meta.usage}`,
    `Scope: ${scopeLabel(meta.scopes)}`,
    `Example: ${meta.example}`,
    `Do: ${meta.do}`,
    `Don't: ${meta.dont}`,
  ].join('\n');
}

export function toCodeSyntax(name: string): string {
  return `--${name.replace(/\//g, '-')}`;
}

export function buildGuideEntries(input?: GenerateInput): GuideEntry[] {
  const entries: GuideEntry[] = [];
  const hexValues = new Map<string, string>([['white', '#FFFFFF'], ['black', '#000000']]);
  if (input) {
    for (const [scaleName, scale] of Object.entries(buildPrimitiveScales(input))) {
      for (const step of COLOR_STEPS) hexValues.set(`${scaleName}/${step}`, scale[step]);
    }
  }
  const mappings = input ? resolveSemanticMappings(input, hexValues) : undefined;

  for (const token of SEMANTIC_COLORS) {
    const mapping = mappings?.get(token.name) ?? token;
    entries.push({
      name: token.name,
      ...token.meta,
      scopeLabel: scopeLabel(token.meta.scopes),
      lightRef: mapping.light,
      darkRef: mapping.dark,
    });
  }

  for (const token of COMPONENT_COLORS) {
    entries.push({
      name: token.name,
      ...token.meta,
      scopeLabel: scopeLabel(token.meta.scopes),
      lightRef: token.semantic,
      darkRef: token.semantic,
    });
  }

  for (const token of TYPOGRAPHY_NUMBERS) {
    entries.push({
      name: token.name,
      ...token.meta,
      scopeLabel: scopeLabel(token.meta.scopes),
      value: String(token.value),
    });
  }

  for (const style of TEXT_STYLES) {
    entries.push({
      name: style.name,
      ...style.meta,
      scopeLabel: 'Text Style',
      value: `${style.fontSizeRef} / ${style.fontWeightRef}`,
    });
  }

  for (const token of RADIUS_TOKENS) {
    entries.push({
      name: token.name,
      ...token.meta,
      scopeLabel: scopeLabel(token.meta.scopes),
      value: `${token.value}px`,
    });
  }

  for (const token of OPACITY_TOKENS) {
    entries.push({
      name: token.name,
      ...token.meta,
      scopeLabel: scopeLabel(token.meta.scopes),
      value: `${Math.round(token.value * 100)}%`,
    });
  }

  for (const effect of EFFECT_STYLE_DEFS) {
    entries.push({
      name: effect.name,
      usage: effect.usage,
      example: effect.example,
      do: 'Apply from the Effects panel on elevated surfaces',
      dont: 'Do not recreate shadows with manual values',
      category: 'effect',
      scopes: ['EFFECT_FLOAT'],
      scopeLabel: 'Effect Style',
      value: 'Shadow',
    });
  }

  return entries;
}

export { buildGuideEntries as getTokenGuide };
