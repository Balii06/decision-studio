import { actionStatePairs, stateLabelsEnabled } from './action-states';
import type { TokenMeta } from '../types';
import {
  ACTION_SCOPES,
  CONTENT_ON_COLOR_SCOPES,
  FOCUS_SCOPES,
  FRAME_FILL_SCOPE,
  STATUS_BG_SCOPES,
  STATUS_ICON_SCOPES,
  STROKE_SCOPE,
  SURFACE_SCOPES,
  TEXT_FILL_SCOPE,
} from './scopes';

export interface SemanticColorDef {
  name: string;
  light: string;
  dark: string;
  meta: TokenMeta;
}

function statusTokens(name: string, label: string): SemanticColorDef[] {
  return [
    {
      name: `status/${name}/default`,
      light: `${name}/500`,
      dark: `${name}/400`,
      meta: {
        usage: `Default ${label.toLowerCase()} action or indicator fill`,
        example: 'Status buttons, prominent badges, progress indicators',
        do: 'Use for the resting state of a prominent status-colored control',
        dont: 'Do not use for primary page backgrounds',
        category: 'status',
        scopes: STATUS_BG_SCOPES,
        related: [`status/${name}/hover`, `status/${name}/subtle`, `status/${name}/on-color`],
      },
    },
    {
      name: `status/${name}/hover`,
      light: `${name}/600`,
      dark: `${name}/300`,
      meta: {
        usage: `${label} hover state`,
        example: 'Hovered status buttons and interactive badges',
        do: 'Use only for an interactive hover state',
        dont: 'Do not use as the default resting state',
        category: 'status',
        scopes: STATUS_BG_SCOPES,
        related: [`status/${name}/default`],
      },
    },
    {
      name: `status/${name}/subtle`,
      light: `${name}/50`,
      dark: `${name}/900`,
      meta: {
        usage: `Subtle ${label.toLowerCase()} container`,
        example: 'Toast backgrounds, inline alerts, soft status chips',
        do: 'Pair with the matching text and border tokens',
        dont: 'Do not use as a primary action fill',
        category: 'status',
        scopes: STATUS_BG_SCOPES,
        related: [`status/${name}/text`, `status/${name}/border`],
      },
    },
    {
      name: `status/${name}/muted`,
      light: `${name}/100`,
      dark: `${name}/800`,
      meta: {
        usage: `Muted ${label.toLowerCase()} container`,
        example: 'Low-emphasis status rows and selected states',
        do: 'Use icons at 16–24px with this token',
        dont: 'Do not use for large decorative fills',
        category: 'status',
        scopes: STATUS_BG_SCOPES,
        related: [`status/${name}/subtle`],
      },
    },
    {
      name: `status/${name}/border`, light: `${name}/200`, dark: `${name}/700`,
      meta: { usage: `${label} borders and outlines`, example: 'Alert borders and validation outlines', do: 'Use with the matching subtle or muted container', dont: 'Do not use as a general divider', category: 'status', scopes: STROKE_SCOPE, related: [`status/${name}/subtle`] },
    },
    {
      name: `status/${name}/text`, light: `${name}/700`, dark: `${name}/300`,
      meta: { usage: `${label} message text`, example: 'Alert titles and validation messages', do: 'Pair with the matching subtle container', dont: 'Do not use for neutral body copy', category: 'status', scopes: TEXT_FILL_SCOPE, related: [`status/${name}/subtle`] },
    },
    {
      name: `status/${name}/on-color`, light: 'white', dark: 'white',
      meta: { usage: `Text and icons on a solid ${label.toLowerCase()} fill`, example: 'Status button labels and solid badge content', do: 'Use on status/default', dont: 'Do not use on subtle or muted containers', category: 'status', scopes: CONTENT_ON_COLOR_SCOPES, related: [`status/${name}/default`] },
    },
    {
      name: `status/${name}/icon`, light: `${name}/500`, dark: `${name}/400`,
      meta: { usage: `${label} icon color`, example: 'Alert icons and status indicators', do: 'Use on matching subtle or muted containers', dont: 'Do not use for large decorative fills', category: 'status', scopes: STATUS_ICON_SCOPES, related: [`status/${name}/text`] },
    },
  ];
}

export const SEMANTIC_COLORS: SemanticColorDef[] = [
  {
    name: 'background/default',
    light: 'neutral/50',
    dark: 'neutral/950',
    meta: {
      usage: 'Main page and app background',
      example: 'App shell, page canvas, full-width sections',
      do: 'Use as the base layer behind all content',
      dont: 'Do not use for cards or elevated surfaces',
      category: 'background',
      scopes: FRAME_FILL_SCOPE,
      related: ['surface/default', 'background/subtle'],
    },
  },
  {
    name: 'background/subtle',
    light: 'neutral/100',
    dark: 'neutral/900',
    meta: {
      usage: 'Subtle background variation',
      example: 'Sidebar panels, secondary sections',
      do: 'Use to create gentle section separation',
      dont: 'Do not use for primary text containers',
      category: 'background',
      scopes: FRAME_FILL_SCOPE,
      related: ['background/default', 'background/muted'],
    },
  },
  {
    name: 'background/muted',
    light: 'neutral/200',
    dark: 'neutral/800',
    meta: {
      usage: 'Muted or inactive background areas',
      example: 'Disabled sections, skeleton placeholders',
      do: 'Use for low-emphasis containers',
      dont: 'Do not use for interactive primary surfaces',
      category: 'background',
      scopes: FRAME_FILL_SCOPE,
      related: ['background/subtle'],
    },
  },
  {
    name: 'background/inverse',
    light: 'neutral/900',
    dark: 'neutral/50',
    meta: {
      usage: 'Inverted section backgrounds',
      example: 'Footers, marketing bands, dark banners in light mode',
      do: 'Pair with text/inverse or text/on-brand',
      dont: 'Do not use for standard content areas',
      category: 'background',
      scopes: FRAME_FILL_SCOPE,
      related: ['text/inverse', 'text/on-brand'],
    },
  },
  {
    name: 'surface/default',
    light: 'neutral/50',
    dark: 'neutral/900',
    meta: {
      usage: 'Default surface for cards and panels',
      example: 'Cards, form containers, list items',
      do: 'Use for most contained UI elements',
      dont: 'Do not use for full-page backgrounds',
      category: 'surface',
      scopes: SURFACE_SCOPES,
      related: ['surface/subtle', 'surface/raised', 'border/default'],
    },
  },
  {
    name: 'surface/subtle',
    light: 'neutral/100',
    dark: 'neutral/950',
    meta: {
      usage: 'Low-emphasis contained surface',
      example: 'Inset panels, table sections, grouped controls, selected areas',
      do: 'Use to separate secondary content without making a raised card',
      dont: 'Do not use as the main page background or a modal surface',
      category: 'surface',
      scopes: SURFACE_SCOPES,
      related: ['background/subtle', 'surface/default', 'border/subtle'],
    },
  },
  {
    name: 'surface/raised',
    light: 'white',
    dark: 'neutral/800',
    meta: {
      usage: 'Elevated surfaces above the default layer',
      example: 'Dropdown menus, popovers, sticky cards',
      do: 'Combine with shadow styles for elevation',
      dont: 'Do not stack too many raised layers',
      category: 'surface',
      scopes: SURFACE_SCOPES,
      related: ['surface/default', 'surface/overlay', 'Shadow/md'],
    },
  },
  {
    name: 'surface/overlay',
    light: 'white',
    dark: 'neutral/800',
    meta: {
      usage: 'Top-layer overlay surfaces',
      example: 'Modals, dialogs, command palettes',
      do: 'Use with backdrop scrims',
      dont: 'Do not use for inline content blocks',
      category: 'surface',
      scopes: SURFACE_SCOPES,
      related: ['opacity/50', 'Shadow/lg'],
    },
  },
  {
    name: 'text/primary',
    light: 'neutral/900',
    dark: 'neutral/50',
    meta: {
      usage: 'Primary readable text',
      example: 'Headings, body copy, form labels',
      do: 'Use for all essential reading content',
      dont: 'Do not use for hints, placeholders, or disabled states',
      category: 'text',
      scopes: TEXT_FILL_SCOPE,
      related: ['text/secondary', 'text/tertiary'],
    },
  },
  {
    name: 'text/secondary',
    light: 'neutral/600',
    dark: 'neutral/400',
    meta: {
      usage: 'Secondary supporting text',
      example: 'Subtitles, metadata, helper descriptions',
      do: 'Use beneath a primary heading or label',
      dont: 'Do not use for critical actions or errors',
      category: 'text',
      scopes: TEXT_FILL_SCOPE,
      related: ['text/primary', 'text/tertiary'],
    },
  },
  {
    name: 'text/tertiary',
    light: 'neutral/400',
    dark: 'neutral/500',
    meta: {
      usage: 'Low-emphasis text',
      example: 'Timestamps, placeholders, captions',
      do: 'Use sparingly for de-emphasized content',
      dont: 'Do not use for long-form reading',
      category: 'text',
      scopes: TEXT_FILL_SCOPE,
      related: ['text/secondary', 'text/disabled'],
    },
  },
  {
    name: 'text/disabled',
    light: 'neutral/300',
    dark: 'neutral/600',
    meta: {
      usage: 'Disabled text states',
      example: 'Disabled inputs, inactive menu items',
      do: 'Pair with reduced opacity when needed',
      dont: 'Do not use for active interactive labels',
      category: 'text',
      scopes: TEXT_FILL_SCOPE,
      related: ['opacity/30'],
    },
  },
  {
    name: 'text/inverse',
    light: 'neutral/50',
    dark: 'neutral/900',
    meta: {
      usage: 'Text on inverse backgrounds',
      example: 'Footer copy, dark banner headlines',
      do: 'Use only on background/inverse or dark fills',
      dont: 'Do not use on light surfaces',
      category: 'text',
      scopes: TEXT_FILL_SCOPE,
      related: ['background/inverse'],
    },
  },
  {
    name: 'text/link',
    light: 'primary/600',
    dark: 'primary/300',
    meta: {
      usage: 'Interactive link text',
      example: 'Inline links, text buttons, breadcrumbs',
      do: 'Use with underline or clear hover feedback',
      dont: 'Do not use for non-interactive emphasis',
      category: 'text',
      scopes: TEXT_FILL_SCOPE,
      related: ['action/primary/default'],
    },
  },
  {
    name: 'text/on-brand',
    light: 'white',
    dark: 'white',
    meta: {
      usage: 'Legacy text alias for the primary action foreground',
      example: 'Primary button labels and brand badges',
      do: 'Prefer action/primary/on-primary or action/secondary/on-primary in components',
      dont: 'Do not use on neutral surfaces or secondary actions',
      category: 'text',
      scopes: TEXT_FILL_SCOPE,
      related: ['action/primary/default', 'action/secondary/default'],
    },
  },
  {
    name: 'border/default',
    light: 'neutral/200',
    dark: 'neutral/700',
    meta: {
      usage: 'Standard borders and dividers',
      example: 'Card outlines, table dividers, input borders',
      do: 'Use as the default border token',
      dont: 'Do not use for focus rings',
      category: 'border',
      scopes: STROKE_SCOPE,
      related: ['border/subtle', 'border/strong'],
    },
  },
  {
    name: 'border/subtle',
    light: 'neutral/100',
    dark: 'neutral/800',
    meta: {
      usage: 'Very light separators',
      example: 'List item dividers, section separators',
      do: 'Use when separation should feel minimal',
      dont: 'Do not use for input outlines',
      category: 'border',
      scopes: STROKE_SCOPE,
      related: ['border/default'],
    },
  },
  {
    name: 'border/strong',
    light: 'neutral/400',
    dark: 'neutral/500',
    meta: {
      usage: 'Stronger emphasis borders',
      example: 'Selected cards, emphasized containers',
      do: 'Use to highlight active or selected states',
      dont: 'Do not use on every component by default',
      category: 'border',
      scopes: STROKE_SCOPE,
      related: ['border/default', 'border/focus'],
    },
  },
  {
    name: 'border/focus',
    light: 'primary/500',
    dark: 'primary/400',
    meta: {
      usage: 'Focus rings and keyboard focus states',
      example: 'Input focus, button focus, menu focus',
      do: 'Use with Shadow/focus for accessible focus treatment',
      dont: 'Do not use as a static decorative border',
      category: 'border',
      scopes: FOCUS_SCOPES,
      related: ['Shadow/focus'],
    },
  },
  {
    name: 'action/primary/default',
    light: 'primary/500',
    dark: 'primary/400',
    meta: {
      usage: 'Primary action fill',
      example: 'Submit buttons, main CTAs',
      do: 'Limit to one primary action per section',
      dont: 'Do not use for destructive actions',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/primary/hover', 'text/on-brand'],
    },
  },
  {
    name: 'action/primary/hover',
    light: 'primary/600',
    dark: 'primary/300',
    meta: {
      usage: 'Primary action hover state',
      example: 'Hovered primary buttons',
      do: 'Apply on hover or pressed preview states',
      dont: 'Do not use as the default resting state',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/primary/default', 'action/primary/active'],
    },
  },
  {
    name: 'action/primary/active',
    light: 'primary/700',
    dark: 'primary/500',
    meta: {
      usage: 'Primary action pressed state',
      example: 'Active primary buttons',
      do: 'Use while the control is being pressed',
      dont: 'Do not use for disabled buttons',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/primary/hover'],
    },
  },
  {
    name: 'action/primary/subtle',
    light: 'primary/50',
    dark: 'primary/900',
    meta: {
      usage: 'Subtle primary action fill',
      example: 'Low-emphasis buttons and selected controls',
      do: 'Pair with action/primary/icon or text/primary',
      dont: 'Do not use for the main call to action',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/primary/muted', 'action/primary/default'],
    },
  },
  {
    name: 'action/secondary/default',
    light: 'secondary/500',
    dark: 'secondary/400',
    meta: {
      usage: 'Secondary action fill',
      example: 'Secondary buttons, alternative actions',
      do: 'Use alongside a primary action',
      dont: 'Do not compete visually with the primary CTA',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/secondary/hover', 'text/on-brand'],
    },
  },
  {
    name: 'action/secondary/hover',
    light: 'secondary/600',
    dark: 'secondary/300',
    meta: {
      usage: 'Secondary action hover state',
      example: 'Hovered secondary buttons',
      do: 'Use only on interactive hover states',
      dont: 'Do not use as a page background',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/secondary/default'],
    },
  },
  {
    name: 'action/secondary/active',
    light: 'secondary/700',
    dark: 'secondary/500',
    meta: {
      usage: 'Secondary action pressed state',
      example: 'Active secondary buttons',
      do: 'Use while pressed',
      dont: 'Do not use for disabled states',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/secondary/hover'],
    },
  },
  {
    name: 'action/secondary/subtle',
    light: 'secondary/50',
    dark: 'secondary/900',
    meta: {
      usage: 'Subtle secondary action fill',
      example: 'Low-emphasis buttons and selected controls',
      do: 'Pair with action/secondary/icon or text/primary',
      dont: 'Do not use for the main call to action',
      category: 'action',
      scopes: ACTION_SCOPES,
      related: ['action/secondary/muted', 'action/secondary/default'],
    },
  },
  ...([
    ['default', '500', '400'],
    ['hover', '600', '300'],
    ['active', '700', '500'],
    ['subtle', '50', '900'],
  ] as const).map(([state, light, dark]) => ({
    name: `action/tertiary/${state}`,
    light: `tertiary/${light}`,
    dark: `tertiary/${dark}`,
    meta: {
      usage: `Tertiary action ${state} fill`,
      example: 'Supporting actions, accents, and selected controls',
      do: 'Use after primary and secondary actions in the hierarchy',
      dont: 'Do not compete with the primary call to action',
      category: 'action' as const,
      scopes: ACTION_SCOPES,
      related: ['action/tertiary/default'],
    },
  })),
  ...actionStatePairs.map(([label, name, background]): SemanticColorDef => ({
    name, light: 'white', dark: 'white',
    meta: {
      usage: label + ' foreground', example: 'Button label and icons',
      do: 'Pair with ' + background, dont: 'Do not reuse on another state without checking contrast',
      category: 'action', scopes: CONTENT_ON_COLOR_SCOPES, related: [background],
    },
  })),
  ...['primary', 'secondary', 'tertiary'].flatMap((family) => {
    const title = family === 'primary' ? 'Primary' : family === 'secondary' ? 'Secondary' : 'Tertiary';
    return [
      {
        name: `action/${family}/muted`, light: `${family}/100`, dark: `${family}/800`,
        meta: { usage: `Muted ${title.toLowerCase()} action fill`, example: 'Low-emphasis buttons and selected controls', do: 'Use when subtle is too quiet and default is too strong', dont: 'Do not use for the main call to action', category: 'action' as const, scopes: ACTION_SCOPES, related: [`action/${family}/subtle`, `action/${family}/default`] },
      },
      {
        name: `action/${family}/on-primary`, light: 'white', dark: 'white',
        meta: { usage: `Content on a solid ${title.toLowerCase()} action`, example: 'Button labels and leading icons', do: stateLabelsEnabled ? 'Use on the matching default action. Use on-hover and on-active for interactive states.' : 'Use on the matching default, hover, or active action', dont: 'Do not use on subtle or muted fills', category: 'action' as const, scopes: CONTENT_ON_COLOR_SCOPES, related: [`action/${family}/default`] },
      },
      {
        name: `action/${family}/on-primary-muted`, light: `${family}/100`, dark: `${family}/200`,
        meta: { usage: `Muted content on a solid ${title.toLowerCase()} action`, example: 'Supporting icon or metadata inside a filled control', do: 'Use sparingly beside on-primary content', dont: 'Do not use for essential button labels', category: 'action' as const, scopes: CONTENT_ON_COLOR_SCOPES, related: [`action/${family}/on-primary`] },
      },
      {
        name: `action/${family}/icon`, light: `${family}/500`, dark: `${family}/400`,
        meta: { usage: `${title} action icon`, example: 'Standalone action icons and icon buttons', do: 'Use with a matching subtle or muted container', dont: 'Do not use for neutral system icons', category: 'action' as const, scopes: STATUS_ICON_SCOPES, related: [`action/${family}/default`] },
      },
    ];
  }),
  {
    name: 'icon/subtle', light: 'neutral/400', dark: 'neutral/500',
    meta: { usage: 'Low-emphasis neutral icon', example: 'Decorative metadata icons and inactive affordances', do: 'Use when the icon should not compete with text', dont: 'Do not use for critical or destructive actions', category: 'icon' as const, scopes: STATUS_ICON_SCOPES, related: ['icon/default'] },
  },
  {
    name: 'icon/default', light: 'neutral/600', dark: 'neutral/400',
    meta: { usage: 'Default neutral icon', example: 'Standard UI icons and input adornments', do: 'Use for common interface affordances', dont: 'Do not use for primary readable text', category: 'icon' as const, scopes: STATUS_ICON_SCOPES, related: ['icon/subtle', 'icon/strong'] },
  },
  {
    name: 'icon/strong', light: 'neutral/900', dark: 'neutral/50',
    meta: { usage: 'High-emphasis neutral icon', example: 'Active navigation and critical controls', do: 'Use where the icon carries the primary visual emphasis', dont: 'Do not use for decorative iconography', category: 'icon' as const, scopes: STATUS_ICON_SCOPES, related: ['icon/default'] },
  },
  ...statusTokens('success', 'Success'),
  ...statusTokens('warning', 'Warning'),
  ...statusTokens('error', 'Error'),
  ...statusTokens('info', 'Info'),
];

export function validateSemanticColorDefinitions(): void {
  const names = new Set<string>();
  for (const token of SEMANTIC_COLORS) {
    if (names.has(token.name)) throw new Error(`Duplicate semantic color token: ${token.name}`);
    names.add(token.name);
    const group = token.name.split('/')[0];
    if (group !== token.meta.category) {
      throw new Error(
        `Semantic token category mismatch: ${token.name} is categorized as ${token.meta.category}`,
      );
    }
    if (!token.meta.scopes.length) {
      throw new Error(`Semantic color token has no Figma scope: ${token.name}`);
    }
    if (!token.light || !token.dark) {
      throw new Error(`Semantic color token is missing a Light or Dark alias: ${token.name}`);
    }
  }
}

export const PRIMITIVE_META: Record<string, TokenMeta> = {
  'primary/*': {
    usage: 'Brand primary raw color scale',
    example: 'Source palette for primary actions and links',
    do: 'Prefer semantic action/primary tokens in components',
    dont: 'Do not hardcode step 500 everywhere',
    category: 'primitive',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR', 'TEXT_FILL', 'EFFECT_COLOR'],
  },
  'secondary/*': {
    usage: 'Brand secondary raw color scale',
    example: 'Source palette for secondary actions and accents',
    do: 'Prefer semantic action/secondary tokens in components',
    dont: 'Do not use as neutral text color',
    category: 'primitive',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR', 'TEXT_FILL', 'EFFECT_COLOR'],
  },
};
