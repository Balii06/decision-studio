import { actionStatePairs } from './action-states';
import { hexToRgb } from '../color/oklch';
import type { GenerateInput } from '../types';
import { SEMANTIC_COLORS } from './semantic-colors';

export interface SemanticMapping {
  light: string;
  dark: string;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linear = [r, g, b].map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrastRatio(first: string, second: string): number {
  const left = relativeLuminance(first);
  const right = relativeLuminance(second);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

function accessibleForeground(background: string, hexValues: Map<string, string>): 'white' | 'black' {
  const white = hexValues.get('white')!;
  const black = hexValues.get('black')!;
  return contrastRatio(white, background) >= contrastRatio(black, background) ? 'white' : 'black';
}

/**
 * Resolves semantic aliases for the generated primitive palettes. User-selected
 * overrides always win; otherwise content on solid colors automatically picks
 * black or white independently in Light and Dark modes for maximum contrast.
 */
export function resolveSemanticMappings(
  input: GenerateInput,
  hexValues: Map<string, string>,
): Map<string, SemanticMapping> {
  const mappings = new Map<string, SemanticMapping>(
    SEMANTIC_COLORS.map((token) => [
      token.name,
      input.semanticOverrides?.[token.name] ?? { light: token.light, dark: token.dark },
    ]),
  );

  const applyForeground = (foregroundName: string, backgroundName: string) => {
    if (input.semanticOverrides?.[foregroundName]) return;
    const background = mappings.get(backgroundName);
    if (!background) throw new Error(`Missing background semantic mapping: ${backgroundName}`);
    const light = hexValues.get(background.light);
    const dark = hexValues.get(background.dark);
    if (!light || !dark) throw new Error(`Missing primitive for semantic mapping: ${backgroundName}`);
    mappings.set(foregroundName, {
      light: accessibleForeground(light, hexValues),
      dark: accessibleForeground(dark, hexValues),
    });
  };

  for (const family of ['primary', 'secondary', 'tertiary']) {
    const action = `action/${family}`;
    applyForeground(`${action}/on-primary`, `${action}/default`);
    applyForeground(`${action}/on-primary-muted`, `${action}/default`);
  }
  for (const [, foreground, background] of actionStatePairs) applyForeground(foreground, background);
  applyForeground('text/on-brand', 'action/primary/default');
  for (const status of ['success', 'warning', 'error', 'info']) {
    applyForeground(`status/${status}/on-color`, `status/${status}/default`);
  }

  return mappings;
}
