import { generateAnchoredScale, generateBrandNeutralScale, generateScaleFromBase, hexToFigmaColor, hexToRgb, rgbToHex } from '../color/oklch';
import type { ColorScaleName, GenerateInput } from '../types';
import {
  COLOR_PRIMITIVES_COLLECTION,
  COLOR_STEPS,
  LEGACY_COLOR_PRIMITIVES_COLLECTION,
} from '../types';
import { normalizeColorScopes, PRIMITIVE_COLOR_SCOPES } from '../tokens/scopes';
import {
  configureVariable,
  getOrCreateCollection,
  getOrCreatePrimitiveColor,
  primitiveColorKey,
  setColorValue,
} from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';
import { formatDescription, toCodeSyntax } from '../tokens/guide';
import { buildTailwindFoundationScales } from '../tokens/tailwind-foundations';

export interface PrimitiveResult {
  collection: VariableCollection;
  modeId: string;
  variables: Map<string, Variable>;
  hexValues: Map<string, string>;
}

export type PrimitiveScales = Record<ColorScaleName, Record<number, string>>;

declare const __DD_DEVELOPMENT__: boolean;
const useAnchoredScale = typeof __DD_DEVELOPMENT__ !== 'undefined' && __DD_DEVELOPMENT__;

function brandBases(input: GenerateInput): [string, string][] {
  if (!useAnchoredScale) return [];
  return (['primary', 'secondary', 'tertiary'] as const).map((name) => [
    `${name}/base`, rgbToHex(hexToRgb(input[name])),
  ]);
}

function primitiveMeta(scale: string, step: number | string): {
  usage: string;
  example: string;
  do: string;
  dont: string;
  category: 'primitive';
} {
  return {
    usage: `Primitive ${scale} color at step ${step}`,
    example: 'Building block for semantic color aliases',
    do: 'Prefer semantic tokens in components',
    dont: 'Avoid hardcoding one step across the entire UI',
    category: 'primitive',
  };
}

export function buildPrimitiveScales(input: GenerateInput): PrimitiveScales {
  const foundations = buildTailwindFoundationScales();
  const generateRamp = useAnchoredScale ? generateAnchoredScale : generateScaleFromBase;
  const scales = {
    primary: generateRamp(input.primary),
    secondary: generateRamp(input.secondary),
    tertiary: generateRamp(input.tertiary),
    ...foundations,
    neutral: generateBrandNeutralScale(input.primary),
  } as PrimitiveScales;
  return scales;
}

export function buildPrimitiveHexValues(input: GenerateInput): Map<string, string> {
  const values = new Map<string, string>();
  for (const [scaleName, scale] of Object.entries(buildPrimitiveScales(input))) {
    for (const step of COLOR_STEPS) values.set(`${scaleName}/${step}`, scale[step]);
  }
  values.set('white', '#FFFFFF');
  values.set('black', '#000000');
  for (const [name, hex] of brandBases(input)) values.set(name, hex);
  return values;
}

export function generatePrimitives(
  input: GenerateInput,
  context: ReconciliationContext,
): PrimitiveResult {
  const { collection, modeIds } = getOrCreateCollection(
    context,
    COLOR_PRIMITIVES_COLLECTION,
    ['Value'],
    [LEGACY_COLOR_PRIMITIVES_COLLECTION],
  );
  const modeId = modeIds.Value;
  const variables = new Map<string, Variable>();
  const hexValues = new Map<string, string>();
  const scales = buildPrimitiveScales(input);
  const collectionVariables = context.variables.get(collection.name);

  // Remove the short-lived surface-neutral experiment. Background and surface
  // semantics now alias the shared neutral scale exclusively.
  if (collectionVariables) {
    for (const [name, variable] of [...collectionVariables]) {
      if (primitiveColorKey(name).startsWith('surface-neutral/')) {
        variable.remove();
        collectionVariables.delete(name);
      }
    }
  }

  for (const [scaleName, scale] of Object.entries(scales)) {
    for (const step of COLOR_STEPS) {
      const hex = scale[step];
      const name = `${scaleName}/${step}`;
      const variable = getOrCreatePrimitiveColor(context, collection, name);
      setColorValue(variable, modeId, hex);
      configureVariable(
        variable,
        primitiveMeta(scaleName, step),
        PRIMITIVE_COLOR_SCOPES,
        `color/${name}`,
      );
      variables.set(name, variable);
      hexValues.set(name, hex);
    }
  }


  for (const [name, hex] of brandBases(input)) {
    const variable = getOrCreatePrimitiveColor(context, collection, name);
    setColorValue(variable, modeId, hex);
    configureVariable(variable, primitiveMeta(name.split('/')[0], 'base'), PRIMITIVE_COLOR_SCOPES, `color/${name}`);
    variables.set(name, variable);
    hexValues.set(name, hex);
  }

  for (const [name, hex] of [
    ['white', '#FFFFFF'],
    ['black', '#000000'],
  ] as const) {
    const variable = getOrCreatePrimitiveColor(context, collection, name);
    variable.setValueForMode(modeId, hexToFigmaColor(hex));
    variable.description = formatDescription({
      usage: `Absolute ${name} primitive`,
      example: name === 'white' ? 'Cards and inverse text on brand fills' : 'Shadows and overlays',
      do: 'Use through semantic tokens when possible',
      dont: 'Do not use as a generic text color without checking contrast',
      category: 'primitive',
      scopes: PRIMITIVE_COLOR_SCOPES,
    });
    variable.scopes = normalizeColorScopes(PRIMITIVE_COLOR_SCOPES);
    variable.setVariableCodeSyntax('WEB', toCodeSyntax(`color/${name}`));
    variables.set(name, variable);
    hexValues.set(name, hex);
  }

  return { collection, modeId, variables, hexValues };
}
