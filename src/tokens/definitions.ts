import type { TokenMeta } from '../types';
import {
  CORNER_RADIUS_SCOPE,
  FONT_FAMILY_SCOPE,
  FONT_SIZE_SCOPE,
  FONT_WEIGHT_SCOPE,
  LETTER_SPACING_SCOPE,
  LINE_HEIGHT_SCOPE,
  OPACITY_SCOPE,
} from './scopes';

export interface TypographyNumberDef {
  name: string;
  value: number | string;
  meta: TokenMeta;
}

export interface TextStyleDef {
  name: string;
  fontFamily: 'Inter' | 'Roboto Mono';
  fontSizeRef: string;
  fontWeightRef: string;
  lineHeightRef: string;
  letterSpacingRef: string;
  textCase: TextCase;
  meta: TokenMeta;
}

export const TYPOGRAPHY_NUMBERS: TypographyNumberDef[] = [
  {
    name: 'font/display',
    value: 'Inter',
    meta: {
      usage: 'Display and heading font family',
      example: 'Hero titles, section headings',
      do: 'Use for headings and display styles',
      dont: 'Do not use for long body paragraphs in mono',
      category: 'typography',
      scopes: FONT_FAMILY_SCOPE,
      related: ['font/body'],
    },
  },
  {
    name: 'font/body',
    value: 'Inter',
    meta: {
      usage: 'Body and UI font family',
      example: 'Paragraphs, labels, buttons',
      do: 'Use for most readable UI text',
      dont: 'Do not use for code snippets',
      category: 'typography',
      scopes: FONT_FAMILY_SCOPE,
      related: ['font/display', 'font/mono'],
    },
  },
  {
    name: 'font/mono',
    value: 'Roboto Mono',
    meta: {
      usage: 'Monospace font family',
      example: 'Code blocks, technical values',
      do: 'Use for code and numeric data alignment',
      dont: 'Do not use for marketing headlines',
      category: 'typography',
      scopes: FONT_FAMILY_SCOPE,
    },
  },
  ...([
    ['size/xs', 12, 'Caption and overline size'],
    ['size/sm', 14, 'Labels and small body text'],
    ['size/md', 16, 'Default body size'],
    ['size/lg', 18, 'Large body text'],
    ['size/xl', 20, 'Subtitle and H6 size'],
    ['size/2xl', 24, 'H5 size'],
    ['size/3xl', 30, 'H4 size'],
    ['size/4xl', 36, 'H3 size'],
    ['size/5xl', 48, 'H2 size'],
    ['size/6xl', 60, 'H1 size'],
    ['size/7xl', 72, 'Display size'],
  ] as const).map(([name, value, usage]) => ({
    name,
    value,
    meta: {
      usage,
      example: 'Bind to text styles or custom text layers',
      do: 'Use the matching pre-built text style when possible',
      dont: 'Do not invent one-off font sizes',
      category: 'typography' as const,
      scopes: FONT_SIZE_SCOPE,
    },
  })),
  ...([
    ['leading/16', 16, 'Caption and compact text'],
    ['leading/20', 20, 'Small body text and labels'],
    ['leading/24', 24, 'Default body text'],
    ['leading/28', 28, 'Large body text and small headings'],
    ['leading/32', 32, 'Small section headings'],
    ['leading/36', 36, 'Subsection headings'],
    ['leading/44', 44, 'Medium headings'],
    ['leading/56', 56, 'Large headings'],
    ['leading/68', 68, 'Extra-large headings'],
    ['leading/80', 80, 'Display headings'],
  ] as const).map(([name, value, usage]) => ({
    name,
    value,
    meta: {
      usage,
      example: 'Line height token for typography styles',
      do: 'Choose a value that provides readable spacing for the font size',
      dont: 'Do not interpret this absolute value as a percentage',
      category: 'typography' as const,
      scopes: LINE_HEIGHT_SCOPE,
    },
  })),
  ...([
    ['tracking/tighter', -1.5, 'Display text letter spacing'],
    ['tracking/tight', -0.5, 'Heading letter spacing'],
    ['tracking/normal', 0, 'Default body letter spacing'],
    ['tracking/wide', 0.25, 'Labels and buttons'],
    ['tracking/wider', 0.6, 'Overline and uppercase labels'],
  ] as const).map(([name, value, usage]) => ({
    name,
    value,
    meta: {
      usage,
      example: 'Letter spacing token for typography styles',
      do: 'Use wider tracking with uppercase styles',
      dont: 'Do not apply wide tracking to body paragraphs',
      category: 'typography' as const,
      scopes: LETTER_SPACING_SCOPE,
    },
  })),
  ...([
    ['weight/regular', 400, 'Regular body text'],
    ['weight/medium', 500, 'Labels and subhead emphasis'],
    ['weight/semibold', 600, 'Headings and strong labels'],
    ['weight/bold', 700, 'Display and primary headings'],
  ] as const).map(([name, value, usage]) => ({
    name,
    value,
    meta: {
      usage,
      example: 'Font weight token for typography styles',
      do: 'Use semibold/bold sparingly for hierarchy',
      dont: 'Do not bold entire paragraphs',
      category: 'typography' as const,
      scopes: FONT_WEIGHT_SCOPE,
    },
  })),
];

export const TEXT_STYLES: TextStyleDef[] = [
  {
    name: 'Display/Large',
    fontFamily: 'Inter',
    fontSizeRef: 'size/7xl',
    fontWeightRef: 'weight/bold',
    lineHeightRef: 'leading/80',
    letterSpacingRef: 'tracking/tighter',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Largest marketing display text',
      example: 'Hero headlines on landing pages',
      do: 'Use once per page for maximum impact',
      dont: 'Do not use for product UI screens',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Display/Medium',
    fontFamily: 'Inter',
    fontSizeRef: 'size/6xl',
    fontWeightRef: 'weight/bold',
    lineHeightRef: 'leading/68',
    letterSpacingRef: 'tracking/tighter',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Medium display headlines',
      example: 'Feature section titles',
      do: 'Use for prominent marketing headings',
      dont: 'Do not use inside dense forms',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Heading/H1',
    fontFamily: 'Inter',
    fontSizeRef: 'size/6xl',
    fontWeightRef: 'weight/bold',
    lineHeightRef: 'leading/68',
    letterSpacingRef: 'tracking/tight',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Top-level page heading',
      example: 'Page titles, main screen headings',
      do: 'Use once at the top of a page or major section',
      dont: 'Do not use for card titles',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Heading/H2',
    fontFamily: 'Inter',
    fontSizeRef: 'size/5xl',
    fontWeightRef: 'weight/semibold',
    lineHeightRef: 'leading/56',
    letterSpacingRef: 'tracking/tight',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Secondary page heading',
      example: 'Section headers, modal titles',
      do: 'Use to divide major content sections',
      dont: 'Do not skip heading levels unnecessarily',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Heading/H3',
    fontFamily: 'Inter',
    fontSizeRef: 'size/4xl',
    fontWeightRef: 'weight/semibold',
    lineHeightRef: 'leading/44',
    letterSpacingRef: 'tracking/tight',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Tertiary section heading',
      example: 'Card group titles, settings sections',
      do: 'Use within content sections',
      dont: 'Do not use for button labels',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Heading/H4',
    fontFamily: 'Inter',
    fontSizeRef: 'size/3xl',
    fontWeightRef: 'weight/semibold',
    lineHeightRef: 'leading/36',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Subsection heading',
      example: 'Panel titles, widget headers',
      do: 'Use for nested content hierarchy',
      dont: 'Do not use for metadata labels',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Heading/H5',
    fontFamily: 'Inter',
    fontSizeRef: 'size/2xl',
    fontWeightRef: 'weight/medium',
    lineHeightRef: 'leading/32',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Small section heading',
      example: 'Form section titles, list group headers',
      do: 'Use when H4 feels too large',
      dont: 'Do not use for body copy',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Heading/H6',
    fontFamily: 'Inter',
    fontSizeRef: 'size/xl',
    fontWeightRef: 'weight/medium',
    lineHeightRef: 'leading/28',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Smallest heading level',
      example: 'Compact card titles, table group labels',
      do: 'Use for the lowest heading level',
      dont: 'Do not use for captions',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Body/Large/Regular',
    fontFamily: 'Inter',
    fontSizeRef: 'size/lg',
    fontWeightRef: 'weight/regular',
    lineHeightRef: 'leading/28',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Large body copy',
      example: 'Intro paragraphs, empty states',
      do: 'Use for short introductory text',
      dont: 'Do not use for dense data tables',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Body/Large/Medium',
    fontFamily: 'Inter',
    fontSizeRef: 'size/lg',
    fontWeightRef: 'weight/medium',
    lineHeightRef: 'leading/28',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Emphasized large body copy',
      example: 'Introductory text, prominent descriptions, text beside icons',
      do: 'Use for emphasis within short large-body content',
      dont: 'Do not use for long paragraphs',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Body/Medium/Regular',
    fontFamily: 'Inter',
    fontSizeRef: 'size/md',
    fontWeightRef: 'weight/regular',
    lineHeightRef: 'leading/24',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Default body copy',
      example: 'Paragraphs, descriptions, list items',
      do: 'Use for most readable UI text',
      dont: 'Do not use for headings',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Body/Medium/Medium',
    fontFamily: 'Inter',
    fontSizeRef: 'size/md',
    fontWeightRef: 'weight/medium',
    lineHeightRef: 'leading/24',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Emphasized default body copy',
      example: 'Component content, emphasized descriptions, text beside icons',
      do: 'Use when regular body text needs moderate emphasis',
      dont: 'Do not substitute it for a heading',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Body/Small/Regular',
    fontFamily: 'Inter',
    fontSizeRef: 'size/sm',
    fontWeightRef: 'weight/regular',
    lineHeightRef: 'leading/20',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Small body copy',
      example: 'Secondary descriptions, compact lists',
      do: 'Use when space is limited',
      dont: 'Do not use for long reading passages',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Body/Small/Medium',
    fontFamily: 'Inter',
    fontSizeRef: 'size/sm',
    fontWeightRef: 'weight/medium',
    lineHeightRef: 'leading/20',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Emphasized compact body copy',
      example: 'Compact UI descriptions, metadata, text beside small icons',
      do: 'Use for compact component emphasis',
      dont: 'Do not use for long reading passages',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Label/Medium',
    fontFamily: 'Inter',
    fontSizeRef: 'size/sm',
    fontWeightRef: 'weight/medium',
    lineHeightRef: 'leading/20',
    letterSpacingRef: 'tracking/wide',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'UI labels and button text',
      example: 'Form labels, tabs, button labels',
      do: 'Use for compact interactive labels',
      dont: 'Do not use for paragraph text',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Caption/Regular',
    fontFamily: 'Inter',
    fontSizeRef: 'size/xs',
    fontWeightRef: 'weight/regular',
    lineHeightRef: 'leading/16',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Captions and helper text',
      example: 'Image captions, field hints',
      do: 'Use for supplementary information',
      dont: 'Do not use for primary content',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Overline/Medium',
    fontFamily: 'Inter',
    fontSizeRef: 'size/xs',
    fontWeightRef: 'weight/medium',
    lineHeightRef: 'leading/16',
    letterSpacingRef: 'tracking/wider',
    textCase: 'UPPER',
    meta: {
      usage: 'Overline labels and badges',
      example: 'Category labels, eyebrow text',
      do: 'Use in uppercase with wider tracking',
      dont: 'Do not use for sentences or paragraphs',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
  {
    name: 'Code/Regular',
    fontFamily: 'Roboto Mono',
    fontSizeRef: 'size/md',
    fontWeightRef: 'weight/regular',
    lineHeightRef: 'leading/24',
    letterSpacingRef: 'tracking/normal',
    textCase: 'ORIGINAL',
    meta: {
      usage: 'Code and technical values',
      example: 'Code blocks, commands, identifiers, and technical data',
      do: 'Use for content where monospace alignment improves comprehension',
      dont: 'Do not use for ordinary interface or paragraph copy',
      category: 'typography',
      scopes: FONT_SIZE_SCOPE,
    },
  },
];

const RADIUS_DEFS: Array<[string, number, string]> = [
  ['radius/none', 0, 'No corner rounding'],
  ['radius/xs', 2, 'Subtle rounding'],
  ['radius/sm', 4, 'Inputs and chips'],
  ['radius/md', 8, 'Buttons and cards'],
  ['radius/lg', 12, 'Modals and panels'],
  ['radius/xl', 16, 'Large containers'],
  ['radius/2xl', 24, 'Hero cards'],
  ['radius/full', 9999, 'Pills and avatars'],
];

export const RADIUS_TOKENS: Array<{ name: string; value: number; meta: TokenMeta }> =
  RADIUS_DEFS.map(([name, value, usage]) => ({
    name,
    value,
    meta: {
      usage,
      example: 'Corner radius for frames and components',
      do: 'Use radius/md as the default when unsure',
      dont: 'Do not mix many radius sizes in one component',
      category: 'radius' as const,
      scopes: CORNER_RADIUS_SCOPE,
    },
  }));

export const OPACITY_TOKENS: Array<{ name: string; value: number; meta: TokenMeta }> = [
  0, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
].map((step) => ({
  name: `opacity/${step}`,
  value: step / 100,
  meta: {
    usage:
      step === 0
        ? 'Fully transparent layers'
        : step === 100
          ? 'Fully opaque layers'
          : step <= 20
            ? 'Subtle overlays and hover treatments'
            : step <= 50
              ? 'Disabled states and modal scrims'
              : 'Strong overlays and sticky headers',
    example:
      step === 50
        ? 'Modal backdrop scrims'
        : step === 30
          ? 'Disabled content overlays'
          : 'Layer opacity and fill overlays',
    do: 'Use semantic color tokens first, then opacity for state',
    dont: 'Do not rely on opacity alone for text contrast',
    category: 'opacity' as const,
    scopes: OPACITY_SCOPE,
  },
}));

export const EFFECT_STYLE_DEFS = [
  {
    name: 'Shadow/xs',
    usage: 'Extra subtle elevation',
    example: 'Small chips, compact controls',
    layers: [{ x: 0, y: 1, blur: 2, spread: 0, alpha: 0.05 }],
    darkLayers: [{ x: 0, y: 1, blur: 3, spread: 0, alpha: 0.2 }],
  },
  {
    name: 'Shadow/sm',
    usage: 'Default card elevation',
    example: 'Cards at rest, list containers',
    layers: [
      { x: 0, y: 1, blur: 3, spread: 0, alpha: 0.08 },
      { x: 0, y: 1, blur: 2, spread: -1, alpha: 0.06 },
    ],
    darkLayers: [
      { x: 0, y: 2, blur: 5, spread: 0, alpha: 0.24 },
      { x: 0, y: 1, blur: 3, spread: -1, alpha: 0.18 },
    ],
  },
  {
    name: 'Shadow/md',
    usage: 'Dropdown and menu elevation',
    example: 'Dropdowns, popovers, menus',
    layers: [
      { x: 0, y: 4, blur: 6, spread: -1, alpha: 0.1 },
      { x: 0, y: 2, blur: 4, spread: -2, alpha: 0.08 },
    ],
    darkLayers: [
      { x: 0, y: 6, blur: 14, spread: -2, alpha: 0.32 },
      { x: 0, y: 2, blur: 6, spread: -2, alpha: 0.24 },
    ],
  },
  {
    name: 'Shadow/lg',
    usage: 'Modal elevation',
    example: 'Dialogs, drawers, large popovers',
    layers: [
      { x: 0, y: 10, blur: 15, spread: -3, alpha: 0.12 },
      { x: 0, y: 4, blur: 6, spread: -4, alpha: 0.08 },
    ],
    darkLayers: [
      { x: 0, y: 16, blur: 32, spread: -4, alpha: 0.45 },
      { x: 0, y: 4, blur: 12, spread: -2, alpha: 0.3 },
    ],
  },
  {
    name: 'Shadow/xl',
    usage: 'Highest elevation',
    example: 'Floating panels, spotlight overlays',
    layers: [
      { x: 0, y: 20, blur: 25, spread: -5, alpha: 0.15 },
      { x: 0, y: 8, blur: 10, spread: -6, alpha: 0.1 },
    ],
    darkLayers: [
      { x: 0, y: 24, blur: 48, spread: -6, alpha: 0.5 },
      { x: 0, y: 8, blur: 18, spread: -4, alpha: 0.35 },
    ],
  },
  {
    name: 'Shadow/focus',
    usage: 'Accessible focus ring shadow',
    example: 'Focused inputs, buttons, and menu items',
    layers: [{ x: 0, y: 0, blur: 0, spread: 3, alpha: 0.35 }],
    darkLayers: [{ x: 0, y: 0, blur: 0, spread: 3, alpha: 0.55 }],
  },
];
