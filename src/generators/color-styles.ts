import { SEMANTIC_COLORS } from '../tokens/semantic-colors';
import type { SemanticResult } from './semantic';

export async function generateColorStyles(semantics: SemanticResult): Promise<number> {
  const existing = new Map((await figma.getLocalPaintStylesAsync()).map((style) => [style.name, style]));
  let count = 0;
  for (const definition of SEMANTIC_COLORS) {
    const variable = semantics.variables.get(definition.name);
    const fallback = semantics.lightColors.get(definition.name);
    if (!variable || !fallback) continue;
    const name = `DD / Color/${definition.name}`;
    const style = existing.get(name) ?? figma.createPaintStyle();
    style.name = name;
    style.description = `${definition.meta.usage}. Bound to 03 · Semantic Colors/${definition.name}.`;
    style.paints = [figma.variables.setBoundVariableForPaint(
      { type: 'SOLID', color: fallback },
      'color',
      variable,
    )];
    count += 1;
  }
  return count;
}
