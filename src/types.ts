export type TokenCategory =
  | 'primitive'
  | 'background'
  | 'surface'
  | 'text'
  | 'border'
  | 'icon'
  | 'action'
  | 'status'
  | 'component'
  | 'typography'
  | 'radius'
  | 'opacity'
  | 'effect';

export interface TokenMeta {
  usage: string;
  example: string;
  do: string;
  dont: string;
  category: TokenCategory;
  scopes: VariableScope[];
  related?: string[];
}

export interface GuideEntry extends TokenMeta {
  name: string;
  scopeLabel: string;
  value?: string;
  lightRef?: string;
  darkRef?: string;
}

export interface GenerateInput {
  visualStyle?: import('./visual-style').VisualStyle;
  foundationMode?: 'reuse' | 'update';
  foundationRevision?: string;
  generationModules?: { componentTokens: boolean; componentLibrary: boolean; dashboardTemplates: boolean; projectType?: ProjectType };
  primary: string;
  secondary: string;
  tertiary: string;
  fonts?: {
    display: string;
    body: string;
    mono: string;
  };
  semanticOverrides?: Record<string, { light: string; dark: string }>;
  iconPageId?: string;
  iconStyle?: import('./icons').IconStyle;
  iconOptions?: import('./icons').IconOptions;
}

export interface PreviewPaletteColor {
  step: ColorStep;
  hex: string;
}

export interface PreviewPalette {
  base?: { hex: string; nearestStep: number };
  name: ColorScaleName;
  colors: PreviewPaletteColor[];
}

export interface PreviewSemanticMapping {
  name: string;
  category: TokenCategory;
  light: string;
  dark: string;
  lightHex: string;
  darkHex: string;
}

export interface PreviewContrastCheck {
  label: string;
  foreground: string;
  background: string;
  lightRatio: number;
  darkRatio: number;
  lightPass: boolean;
  darkPass: boolean;
}

export interface PreviewCollectionImpact {
  name: string;
  action: 'Create' | 'Update';
  added: number;
  updated: number;
  unchanged: number;
  conflicts: number;
  conflictDetails?: { path: string; actual: string; expected: string }[];
  retained: number;
}

export interface LabelRepair {
  name: string;
  label: string;
  mode: 'Light' | 'Dark';
  create: boolean;
  before: number;
  after: number;
  color: 'White' | 'Black';
}

export interface DesignSystemPreview {
  componentLibraryScope?: { projectType: string; families: readonly string[] };
  iconPreflight?: import('./icons').IconPreflight;
  iconPreflightPending?: boolean;
  iconPreflightError?: string;
  foundationReuse?: { revision: string; message: string; labelRepairs?: LabelRepair[] };
  palettes: PreviewPalette[];
  mappings: PreviewSemanticMapping[];
  contrast: PreviewContrastCheck[];
  collections: PreviewCollectionImpact[];
  primitiveOptions: string[];
}

export interface AuditColorGroup {
  id: string;
  hex: string;
  occurrences: number;
  exactColors: string[];
  nodeIds: string[];
  fillCount: number;
  strokeCount: number;
  suggestedName: string;
}

export interface PageColorAudit {
  pageName: string;
  scannedNodes: number;
  paintedLayers: number;
  hardcodedPaintUsages: number;
  variableBoundPaints: number;
  translucentPaints: number;
  uniqueHardcodedColors: number;
  groups: AuditColorGroup[];
}

export interface AuditMigrationProposal {
  groupId: string;
  name: string;
  hex: string;
  exactColors: string[];
  nodeIds: string[];
}

export interface AuditMigrationPreviewItem extends AuditMigrationProposal {
  status: 'Create' | 'Reuse' | 'Conflict';
  affectedLayers: number;
}

export interface AuditMigrationResult {
  variablesCreated: number;
  variablesReused: number;
  layersUpdated: number;
  paintBindings: number;
}

export interface SemanticRoleSuggestion {
  primitiveName: string;
  primitiveHex: string;
  nodeIds: string[];
  suggestedRole: string;
  evidence: string;
  textUses: number;
  fillUses: number;
  strokeUses: number;
}

export interface SemanticMigrationProposal {
  primitiveName: string;
  semanticName: string;
  nodeIds: string[];
}

export interface SemanticMigrationPreviewItem extends SemanticMigrationProposal {
  status: 'Create' | 'Update' | 'Skip' | 'Conflict';
  affectedLayers: number;
  conflictReason?: string;
  suggestedSemanticName?: string;
}

export interface SemanticMigrationResult {
  variablesCreated: number;
  variablesUpdated: number;
  layersUpdated: number;
  paintBindings: number;
}

export interface GenerateProgress {
  step: string;
  label: string;
  percent: number;
  detail?: string;
}

export interface GenerateResult {
  libraryDurationMs?: number;
  foundationsReused?: boolean;
  generationTier: 'free' | 'pro';
  primitiveCount: number;
  semanticCount: number;
  colorStyleCount: number;
  componentCount: number;
  typographyCount: number;
  radiusCount: number;
  opacityCount: number;
  textStyleCount: number;
  effectStyleCount: number;
  componentLibraryCount: number;
  componentLibraryPageName: string;
  startPageName?: string;
  componentTextStyleBindingCount: number;
  componentLibraryQa?: {
    bindingCoverage?: import('./generators/binding-coverage').BindingCoverage;
    findings?: import('./generators/component-qa').ComponentFinding[];
    findingsTruncated?: boolean;
    detailedChecks?: number;
    detailedErrors?: number;
    detailedWarnings?: number;
    passed: boolean;
    textLayersChecked: number;
    detachedTextStyles: number;
    unboundColorPaints: number;
    verticalHugIssues: number;
    unresolvedIcons: number;
    unresolvedIconRequests: string[];
    duplicateVariants: number;
    componentSetsChecked: number;
    missingComponentSets: string[];
    requestedComponentFamilies?: string[];
    retainedComponentFamilies?: string[];
    effectStylesChecked: number;
    detachedEffectStyles: number;
    accessibilityChecks: number;
    accessibilityBlockingIssues: number;
    accessibilityWarnings: number;
    accessibilityIssues: string[];
    compositionChecks: number;
    compositionIssues: string[];
  };
  referencePageName: string;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface OKLCH {
  l: number;
  c: number;
  h: number;
}

export type ColorScaleName =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'neutral'
  | 'success'
  | 'warning'
  | 'error'
  | 'info';

export const COLOR_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ColorStep = (typeof COLOR_STEPS)[number];

export const COLLECTION_PREFIX = 'DD / ';
export const PROJECT_TYPE_LABELS = {
  full: 'Full Library',
  'saas-admin': 'SaaS / Admin',
  'marketing-website': 'Marketing Website',
  'mobile-app': 'Mobile App',
} as const;

export type ProjectType = keyof typeof PROJECT_TYPE_LABELS;

export function normalizeProjectType(value?: string): ProjectType {
  return value === 'saas-admin' || value === 'marketing-website' || value === 'mobile-app' ? value : 'full';
}

export const FOUNDATIONS_COLLECTION = 'Foundations';
export const COLOR_PRIMITIVES_COLLECTION = 'Color Primitives';
export const COLOR_TOKENS_COLLECTION = 'Color Tokens';
export const COMPONENT_TOKENS_COLLECTION = 'Component Tokens';
export const LEGACY_COLOR_PRIMITIVES_COLLECTION = 'Primitive Colors';
export const LEGACY_COLOR_TOKENS_COLLECTION = 'Semantic Colors';

const COLLECTION_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  'Color Primitives': '01 · Brand',
  Foundations: '02 · Foundations',
  'Color Tokens': '03 · Semantic Colors',
  Typography: 'Foundations · Typography',
  Effects: '05 · Effects',
  'Component Tokens': '04 · Components',
  Opacity: '06 · Opacity',
  'Border Radius': 'Foundations · Radius',
  'Spacing Tokens': 'Foundations · Spacing',
  'Component Style': 'Components · Style',
};

export function collectionDisplayName(name: string): string {
  return COLLECTION_DISPLAY_NAMES[name] ?? COLLECTION_PREFIX + name;
}

const PREVIOUS_COLLECTION_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  'Color Primitives': '01 · Foundations',
  'Color Tokens': '02 · Semantic Colors',
  Typography: '03 · Typography',
  'Component Tokens': '05 · Components',
  Effects: '04 · Effects',
};

export function collectionNames(name: string, legacyNames: readonly string[] = []): string[] {
  const previous = PREVIOUS_COLLECTION_DISPLAY_NAMES[name];
  return [collectionDisplayName(name), ...(previous ? [previous] : []), ...[name, ...legacyNames].map(item => COLLECTION_PREFIX + item)];
}

export function isStudioCollection(name: string): boolean {
  return name.startsWith(COLLECTION_PREFIX) || Object.values(COLLECTION_DISPLAY_NAMES).includes(name) || Object.values(PREVIOUS_COLLECTION_DISPLAY_NAMES).includes(name);
}
