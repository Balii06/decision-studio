import { generateGeometryVariables } from './geometry';
import { normalizeVisualStyle } from '../visual-style';
import type { GenerateInput, GenerateProgress, GenerateResult } from '../types';
import { COLOR_STEPS } from '../types';
import { SEMANTIC_COLORS } from '../tokens/semantic-colors';
import { COMPONENT_COLORS } from '../tokens/component-colors';
import { TYPOGRAPHY_NUMBERS, RADIUS_TOKENS, OPACITY_TOKENS, EFFECT_STYLE_DEFS, TEXT_STYLES } from '../tokens/definitions';
import { generateRadiusVariables, generateOpacityVariables } from './dimensions';
import { generatePrimitives } from './primitives';
import { generateSemanticColors } from './semantic';
import { generateComponentColors } from './components';
import { generateTypographyVariables } from './typography-vars';
import { generateEffectStyles, generateTextStyles } from './styles';
import { buildReferencePage } from './reference-page';
import { buildComponentLibrary } from './component-library';
import { buildLibraryStartPage } from './library-showcase';
import { generateColorStyles } from './color-styles';
import { readExistingFoundations } from './existing-foundations';
import { loadFonts, prepareReconciliationContext } from '../utils/variables';

type ProgressReporter = (progress: GenerateProgress) => void;

export async function generateDesignSystem(
  input: GenerateInput,
  report: ProgressReporter,
  options: { tier?: 'free' | 'pro' } = {},
): Promise<GenerateResult> {
  const tier = options.tier ?? 'free';
  const isPro = tier === 'pro';
  input = { ...input, visualStyle: normalizeVisualStyle(input.visualStyle, isPro) };
  const includeTemplates = false; // Backlog: templates are excluded from this release.
  const includeLibrary = isPro && (input.generationModules?.componentLibrary === true || includeTemplates);
  const includeComponentTokens = isPro && (input.generationModules?.componentTokens !== false || includeLibrary);
  report({ step: 'cleanup', label: 'Preparing file…', percent: 5 });
  const context = await prepareReconciliationContext();
  if (isPro && input.foundationMode === 'reuse') {
    if (!includeComponentTokens) throw new Error('Select component tokens or the library when reusing foundations.');
    report({ step: 'foundations', label: 'Checking current Figma foundations…', percent: 15 });
    const existing = await readExistingFoundations(context, includeLibrary, true);
    if (!input.foundationRevision || existing.revision !== input.foundationRevision) {
      throw new Error('Foundations changed since the preview. Preview again to review the current file before generating components. Nothing was changed.');
    }
    const bodyFamily = context.textStyles.get('dd/body/medium/regular')?.fontName.family ?? 'Inter';
    const resolveExistingFont = includeLibrary ? await loadFonts([bodyFamily]) : undefined;
    report({ step: 'components', label: 'Connecting component tokens to current foundations…', percent: 45 });
    const components = generateComponentColors(existing.semantics, context);
    if (includeLibrary) report({ step: 'library', label: 'Building selected component library…', percent: 60 });
    const libraryStarted = Date.now();
    const library = resolveExistingFont ? await buildComponentLibrary(components, {
      ...input,
      generationModules: { componentTokens: true, componentLibrary: true, dashboardTemplates: includeTemplates, projectType: input.generationModules?.projectType },
      fonts: { display: bodyFamily, body: bodyFamily, mono: bodyFamily },
    }, resolveExistingFont, generateGeometryVariables(context, input.visualStyle, true)) : undefined;
    const libraryPage = library && figma.root.children.find(page => page.name === library.pageName);
    const startPageName = libraryPage && resolveExistingFont ? await buildLibraryStartPage(libraryPage,
      resolveExistingFont(bodyFamily, 400), resolveExistingFont(bodyFamily, 600), components) : undefined;
    report({ step: 'done', label: 'Components generated using current foundations', percent: 100 });
    return {
      generationTier: 'pro', foundationsReused: true,
      libraryDurationMs: includeLibrary ? Date.now() - libraryStarted : undefined,
      primitiveCount: 0, semanticCount: 0, colorStyleCount: 0, typographyCount: 0,
      radiusCount: 0, opacityCount: 0, textStyleCount: 0, effectStyleCount: 0,
      componentCount: COMPONENT_COLORS.length,
      componentLibraryCount: library?.componentCount ?? 0,
      componentLibraryPageName: library?.pageName ?? '',
      startPageName,
      componentTextStyleBindingCount: library?.textStyleBindingCount ?? 0,
      componentLibraryQa: library?.qa, referencePageName: '',
    };
  }
  const fonts = input.fonts ?? { display: 'Inter', body: 'Inter', mono: 'Roboto Mono' };
  const normalizedInput = { ...input, fonts };

  report({ step: 'primitives', label: 'Creating primitive colors…', percent: 15 });
  const primitives = generatePrimitives(input, context);

  report({
    step: 'semantic',
    label: isPro ? 'Creating semantic colors (Light + Dark)…' : 'Creating semantic colors (Light)…',
    percent: 35,
    detail: `${SEMANTIC_COLORS.length} tokens`,
  });
  const semantics = generateSemanticColors(primitives, input, context, isPro);

  report({ step: 'color-styles', label: 'Creating color styles…', percent: isPro ? 40 : 80 });
  const colorStyleCount = await generateColorStyles(semantics);

  const resolveFont = await loadFonts([fonts.display, fonts.body, fonts.mono]);

  if (!isPro) {
    report({ step: 'typography', label: 'Creating typography variables…', percent: 88 });
    const typography = generateTypographyVariables(context, normalizedInput);
    report({ step: 'dimensions', label: 'Creating radius and opacity variables…', percent: 92 });
    const radius = generateRadiusVariables(context);
    const opacity = generateOpacityVariables(context);
    report({ step: 'text-styles', label: 'Creating connected text styles…', percent: 96 });
    const textStyleCount = generateTextStyles(typography, context, normalizedInput, resolveFont);
    report({ step: 'effects', label: 'Creating effect styles…', percent: 98 });
    const effectStyleCount = generateEffectStyles(context, false);
    report({ step: 'done', label: 'Free color and typography system complete', percent: 100 });
    return {
      generationTier: 'free',
      primitiveCount: COLOR_STEPS.length * 8 + 2,
      semanticCount: SEMANTIC_COLORS.length,
      colorStyleCount,
      componentCount: 0,
      typographyCount: TYPOGRAPHY_NUMBERS.length,
      radiusCount: radius.count,
      opacityCount: opacity.count,
      textStyleCount,
      effectStyleCount,
      componentLibraryCount: 0,
      componentLibraryPageName: '',
      componentTextStyleBindingCount: 0,
      componentLibraryQa: {
        passed: true,
        textLayersChecked: 0,
        detachedTextStyles: 0,
        unboundColorPaints: 0,
        verticalHugIssues: 0,
        unresolvedIcons: 0,
        unresolvedIconRequests: [],
        duplicateVariants: 0,
        componentSetsChecked: 0,
        missingComponentSets: [],
        effectStylesChecked: 0,
        detachedEffectStyles: 0,
        accessibilityChecks: 0,
        accessibilityBlockingIssues: 0,
        accessibilityWarnings: 0,
        accessibilityIssues: [],
        compositionChecks: 0,
        compositionIssues: [],
      },
      referencePageName: '',
    };
  }

  if (includeComponentTokens) report({
    step: 'components',
    label: 'Creating component color tokens…',
    percent: 43,
    detail: `${COMPONENT_COLORS.length} tokens`,
  });
  const components = includeComponentTokens ? generateComponentColors(semantics, context) : undefined;

  report({
    step: 'typography',
    label: 'Creating typography variables…',
    percent: 50,
    detail: `${TYPOGRAPHY_NUMBERS.length} tokens`,
  });
  const typography = generateTypographyVariables(context, normalizedInput);

  report({ step: 'radius', label: 'Creating border radius tokens…', percent: 62 });
  const radius = generateRadiusVariables(context);

  report({ step: 'opacity', label: 'Creating opacity tokens…', percent: 72 });
  const opacity = generateOpacityVariables(context);

  report({ step: 'text-styles', label: 'Creating text styles…', percent: 82 });
  const textStyleCount = generateTextStyles(typography, context, normalizedInput, resolveFont);

  report({ step: 'effects', label: 'Creating effect styles…', percent: 90 });
  const effectStyleCount = generateEffectStyles(context);

  report({ step: 'reference', label: 'Building Token Reference page…', percent: 96 });
  await buildReferencePage(primitives, normalizedInput, resolveFont);

  if (includeLibrary) report({ step: 'library', label: 'Building selected component library…', percent: 98 });
  const libraryStarted = Date.now();
  const componentLibrary = includeLibrary && components
    ? await buildComponentLibrary(components, { ...normalizedInput, generationModules: { componentTokens: true, componentLibrary: true, dashboardTemplates: includeTemplates, projectType: input.generationModules?.projectType } }, resolveFont, generateGeometryVariables(context, input.visualStyle))
    : undefined;
  const libraryPage = componentLibrary && figma.root.children.find(page => page.name === componentLibrary.pageName);
  const startPageName = libraryPage ? await buildLibraryStartPage(libraryPage,
    resolveFont(fonts.body, 400), resolveFont(fonts.body, 600), components) : undefined;


  if (componentLibrary) report({
    step: 'accessibility',
    label: 'Accessibility QA complete',
    percent: 99,
    detail: `${componentLibrary.qa.accessibilityChecks} checks · ${componentLibrary.qa.accessibilityBlockingIssues} blockers · ${componentLibrary.qa.accessibilityWarnings} warnings`,
  });

  report({ step: 'done', label: 'Complete', percent: 100 });

  return {
    generationTier: 'pro',
    libraryDurationMs: includeLibrary ? Date.now() - libraryStarted : undefined,
    primitiveCount: COLOR_STEPS.length * 8 + 2,
    semanticCount: semantics.variables.size,
    colorStyleCount,
    componentCount: includeComponentTokens ? COMPONENT_COLORS.length : 0,
    typographyCount: TYPOGRAPHY_NUMBERS.length,
    radiusCount: radius.count,
    opacityCount: opacity.count,
    textStyleCount,
    effectStyleCount,
    componentLibraryCount: componentLibrary?.componentCount ?? 0,
    componentLibraryPageName: componentLibrary?.pageName ?? '',
    startPageName,
    componentTextStyleBindingCount: componentLibrary?.textStyleBindingCount ?? 0,
    componentLibraryQa: componentLibrary?.qa,
    referencePageName: 'Token Reference',
  };
}

export function getStaticCounts() {
  return {
    semantic: SEMANTIC_COLORS.length,
    components: COMPONENT_COLORS.length,
    typography: TYPOGRAPHY_NUMBERS.length,
    radius: RADIUS_TOKENS.length,
    opacity: OPACITY_TOKENS.length,
    textStyles: TEXT_STYLES.length,
    effects: EFFECT_STYLE_DEFS.length,
  };
}
