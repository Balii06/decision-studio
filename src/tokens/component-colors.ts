import { stateLabelsEnabled } from './action-states';
import type { TokenMeta } from '../types';
import {
  ACTION_SCOPES,
  CONTENT_ON_COLOR_SCOPES,
  STATUS_ICON_SCOPES,
  STROKE_SCOPE,
  SURFACE_SCOPES,
  TEXT_FILL_SCOPE,
} from './scopes';

export interface ComponentColorDef {
  name: string;
  semantic: string;
  meta: TokenMeta;
}

function token(
  name: string,
  semantic: string,
  usage: string,
  scopes: VariableScope[],
): ComponentColorDef {
  return {
    name,
    semantic,
    meta: {
      usage,
      example: `Use on ${name.split('/').slice(0, 2).join(' ')}`,
      do: 'Use this component token instead of binding a primitive directly',
      dont: 'Do not detach this alias unless the component has a documented exception',
      category: 'component',
      scopes,
      related: [semantic],
    },
  };
}

const buttonFamily = (
  family: 'primary' | 'secondary' | 'tertiary',
): ComponentColorDef[] => [
  token(`button/${family}/container/default`, `action/${family}/default`, `${family} button default container`, ACTION_SCOPES),
  token(`button/${family}/container/hover`, `action/${family}/hover`, `${family} button hover container`, ACTION_SCOPES),
  token(`button/${family}/container/pressed`, `action/${family}/active`, `${family} button pressed container`, ACTION_SCOPES),
  token(`button/${family}/container/disabled`, 'background/muted', `${family} button disabled container`, ACTION_SCOPES),
  token(`button/${family}/content/default`, `action/${family}/on-primary`, `${family} button label`, CONTENT_ON_COLOR_SCOPES),
  ...['hover', 'pressed'].map(state => token(`button/${family}/content/${state}`, stateLabelsEnabled ? `action/${family}/on-${state === 'pressed' ? 'active' : 'hover'}` : `action/${family}/on-primary`, `${family} button ${state} label and icons`, CONTENT_ON_COLOR_SCOPES)),
  token(`button/${family}/content/disabled`, 'text/disabled', `${family} button disabled label`, TEXT_FILL_SCOPE),
  token(`button/${family}/icon/default`, `action/${family}/on-primary`, `${family} button icon`, CONTENT_ON_COLOR_SCOPES),
];

const destructiveButton: ComponentColorDef[] = [
  token('button/destructive/container/default', 'status/error/default', 'destructive button default container', ACTION_SCOPES),
  token('button/destructive/container/hover', 'status/error/hover', 'destructive button hover container', ACTION_SCOPES),
  token('button/destructive/container/pressed', 'status/error/hover', 'destructive button pressed container', ACTION_SCOPES),
  token('button/destructive/container/disabled', 'background/muted', 'destructive button disabled container', ACTION_SCOPES),
  token('button/destructive/content/default', 'status/error/on-color', 'destructive button label', CONTENT_ON_COLOR_SCOPES),
  ...['hover', 'pressed'].map(state => token(`button/destructive/content/${state}`, 'status/error/on-color', `destructive button ${state} label and icons`, CONTENT_ON_COLOR_SCOPES)),
  token('button/destructive/content/disabled', 'text/disabled', 'destructive button disabled label', TEXT_FILL_SCOPE),
  token('button/destructive/icon/default', 'status/error/on-color', 'destructive button icon', CONTENT_ON_COLOR_SCOPES),
];

const outlineButton: ComponentColorDef[] = [
  token('button/outline/container/hover', 'action/primary/subtle', 'outline button hover container', ACTION_SCOPES),
  token('button/outline/container/pressed', 'action/primary/muted', 'outline button pressed container', ACTION_SCOPES),
  token('button/outline/border/default', 'action/primary/default', 'outline button default border', STROKE_SCOPE),
  token('button/outline/border/hover', 'action/primary/hover', 'outline button hover border', STROKE_SCOPE),
  token('button/outline/border/pressed', 'action/primary/active', 'outline button pressed border', STROKE_SCOPE),
  token('button/outline/border/disabled', 'border/subtle', 'outline button disabled border', STROKE_SCOPE),
  token('button/outline/content/default', 'action/primary/icon', 'outline button label', TEXT_FILL_SCOPE),
  token('button/outline/content/disabled', 'text/disabled', 'disabled outline button label', TEXT_FILL_SCOPE),
  token('button/outline/icon/default', 'action/primary/icon', 'outline button icon', STATUS_ICON_SCOPES),
];

export const COMPONENT_COLORS: ComponentColorDef[] = [
  token('focus-ring/default', 'border/focus', 'shared accessible keyboard focus ring', STROKE_SCOPE),
  ...buttonFamily('primary'),
  ...buttonFamily('secondary'),
  ...buttonFamily('tertiary'),
  ...destructiveButton,
  ...outlineButton,

  token('input/container/default', 'surface/default', 'input field container', SURFACE_SCOPES),
  token('input/container/disabled', 'background/muted', 'disabled input field container', SURFACE_SCOPES),
  token('input/border/default', 'border/default', 'input field border', STROKE_SCOPE),
  token('input/border/hover', 'border/strong', 'hovered input field border', STROKE_SCOPE),
  token('input/border/focus', 'border/focus', 'focused input field border', STROKE_SCOPE),
  token('input/border/error', 'status/error/border', 'invalid input field border', STROKE_SCOPE),
  token('input/border/disabled', 'border/subtle', 'disabled input field border', STROKE_SCOPE),
  token('input/content/value', 'text/primary', 'input value text', TEXT_FILL_SCOPE),
  token('input/content/placeholder', 'text/tertiary', 'input placeholder text', TEXT_FILL_SCOPE),
  token('input/content/label', 'text/secondary', 'input label text', TEXT_FILL_SCOPE),
  token('input/icon/default', 'icon/default', 'input adornment icon', STATUS_ICON_SCOPES),
  token('input/icon/error', 'status/error/icon', 'input validation error icon', STATUS_ICON_SCOPES),

  token('card/container/default', 'surface/default', 'standard card container', SURFACE_SCOPES),
  token('card/container/raised', 'surface/raised', 'elevated card container', SURFACE_SCOPES),
  token('card/border/default', 'border/subtle', 'card outline', STROKE_SCOPE),
  token('card/content/title', 'text/primary', 'card title', TEXT_FILL_SCOPE),
  token('card/content/body', 'text/secondary', 'card body copy', TEXT_FILL_SCOPE),
  token('card/icon/default', 'icon/default', 'card supporting icon', STATUS_ICON_SCOPES),

  token('dialog/container/default', 'surface/overlay', 'dialog container', SURFACE_SCOPES),
  token('dialog/border/default', 'border/subtle', 'dialog outline', STROKE_SCOPE),
  token('dialog/content/title', 'text/primary', 'dialog title', TEXT_FILL_SCOPE),
  token('dialog/content/body', 'text/secondary', 'dialog body copy', TEXT_FILL_SCOPE),
  token('dialog/icon/default', 'icon/default', 'dialog supporting icon', STATUS_ICON_SCOPES),

  ...['checkbox', 'radio'].flatMap((control) => [
    token(`${control}/container/default`, 'surface/default', `${control} default container`, SURFACE_SCOPES),
    token(`${control}/container/hover`, 'background/subtle', `${control} hover container`, SURFACE_SCOPES),
    token(`${control}/container/selected`, 'action/primary/default', `${control} selected container`, ACTION_SCOPES),
    token(`${control}/container/disabled`, 'background/muted', `${control} disabled container`, SURFACE_SCOPES),
    token(`${control}/border/default`, 'border/default', `${control} default border`, STROKE_SCOPE),
    token(`${control}/border/hover`, 'border/strong', `${control} hover border`, STROKE_SCOPE),
    token(`${control}/border/selected`, 'action/primary/default', `${control} selected border`, STROKE_SCOPE),
    token(`${control}/border/disabled`, 'border/subtle', `${control} disabled border`, STROKE_SCOPE),
    token(`${control}/icon/selected`, 'action/primary/on-primary', `${control} selection indicator`, CONTENT_ON_COLOR_SCOPES),
    token(`${control}/label/default`, 'text/primary', `${control} label`, TEXT_FILL_SCOPE),
    token(`${control}/label/disabled`, 'text/disabled', `${control} disabled label`, TEXT_FILL_SCOPE),
  ]),

  token('switch/track/off', 'background/muted', 'switch off track', SURFACE_SCOPES),
  token('switch/track/hover', 'background/subtle', 'switch hover track', SURFACE_SCOPES),
  token('switch/track/on', 'action/primary/default', 'switch on track', ACTION_SCOPES),
  token('switch/track/disabled', 'background/muted', 'switch disabled track', SURFACE_SCOPES),
  token('switch/thumb/off', 'surface/raised', 'switch off thumb', SURFACE_SCOPES),
  token('switch/thumb/hover', 'surface/raised', 'switch off thumb on hover', SURFACE_SCOPES),
  token('switch/thumb/on', 'action/primary/on-primary', 'switch on thumb', CONTENT_ON_COLOR_SCOPES),
  token('switch/thumb/disabled', 'surface/subtle', 'switch disabled thumb', SURFACE_SCOPES),
  token('switch/label/default', 'text/primary', 'switch label', TEXT_FILL_SCOPE),
  token('switch/label/disabled', 'text/disabled', 'switch disabled label', TEXT_FILL_SCOPE),

  ...['select', 'textarea'].flatMap((control) => [
    token(`${control}/container/default`, 'surface/default', `${control} container`, SURFACE_SCOPES),
    token(`${control}/container/disabled`, 'background/muted', `disabled ${control} container`, SURFACE_SCOPES),
    token(`${control}/border/default`, 'border/default', `${control} default border`, STROKE_SCOPE),
    token(`${control}/border/hover`, 'border/strong', `${control} hover border`, STROKE_SCOPE),
    token(`${control}/border/focus`, 'border/focus', `${control} focus border`, STROKE_SCOPE),
    token(`${control}/border/error`, 'status/error/border', `${control} error border`, STROKE_SCOPE),
    token(`${control}/border/disabled`, 'border/subtle', `${control} disabled border`, STROKE_SCOPE),
    token(`${control}/content/value`, 'text/primary', `${control} value`, TEXT_FILL_SCOPE),
    token(`${control}/content/placeholder`, 'text/tertiary', `${control} placeholder`, TEXT_FILL_SCOPE),
    token(`${control}/content/label`, 'text/secondary', `${control} label`, TEXT_FILL_SCOPE),
  ]),
  token('select/icon/default', 'icon/default', 'select disclosure icon', STATUS_ICON_SCOPES),
  token('select/icon/error', 'status/error/icon', 'select validation error icon', STATUS_ICON_SCOPES),
  token('textarea/icon/default', 'icon/default', 'textarea state icon', STATUS_ICON_SCOPES),
  token('textarea/icon/error', 'status/error/icon', 'textarea validation error icon', STATUS_ICON_SCOPES),

  ...['success', 'warning', 'error', 'info'].flatMap((status) => [
    token(`alert/${status}/container`, `status/${status}/subtle`, `${status} alert container`, SURFACE_SCOPES),
    token(`alert/${status}/border`, `status/${status}/border`, `${status} alert border`, STROKE_SCOPE),
    token(`alert/${status}/content`, `status/${status}/text`, `${status} alert content`, TEXT_FILL_SCOPE),
    token(`alert/${status}/icon`, `status/${status}/icon`, `${status} alert icon`, STATUS_ICON_SCOPES),
  ]),

  ...([
    ['neutral', 'background/subtle', 'text/primary', 'border/subtle'],
    ['primary', 'action/primary/subtle', 'action/primary/icon', 'action/primary/muted'],
    ...['success', 'warning', 'error', 'info'].map((status) => [
      status,
      `status/${status}/subtle`,
      `status/${status}/text`,
      `status/${status}/border`,
    ]),
  ] as string[][]).flatMap(([tone, container, content, border]) => [
    token(`badge/${tone}/container`, container, `${tone} badge container`, SURFACE_SCOPES),
    token(`badge/${tone}/content`, content, `${tone} badge content`, TEXT_FILL_SCOPE),
    token(`badge/${tone}/border`, border, `${tone} badge border`, STROKE_SCOPE),
  ]),

  token('tooltip/container/default', 'background/inverse', 'tooltip container', SURFACE_SCOPES),
  token('tooltip/content/default', 'text/inverse', 'tooltip content', TEXT_FILL_SCOPE),

  token('tabs/container/default', 'surface/default', 'tabs container', SURFACE_SCOPES),
  token('tabs/item/default', 'surface/default', 'default tab item', SURFACE_SCOPES),
  token('tabs/item/hover', 'background/subtle', 'hovered tab item', SURFACE_SCOPES),
  token('tabs/item/selected', 'action/primary/default', 'selected tab fill', ACTION_SCOPES),
  token('tabs/item/disabled', 'background/muted', 'disabled tab item', SURFACE_SCOPES),
  token('tabs/content/default', 'text/secondary', 'default tab label', TEXT_FILL_SCOPE),
  token('tabs/content/selected', 'action/primary/on-primary', 'selected tab label', TEXT_FILL_SCOPE),
  token('tabs/content/disabled', 'text/disabled', 'disabled tab label', TEXT_FILL_SCOPE),
  token('tabs/indicator/selected', 'action/primary/default', 'selected tab indicator', STROKE_SCOPE),

  token('menu-item/container/default', 'surface/overlay', 'default menu item', SURFACE_SCOPES),
  token('menu-item/container/hover', 'background/subtle', 'hovered menu item', SURFACE_SCOPES),
  token('menu-item/container/selected', 'action/primary/subtle', 'selected menu item', ACTION_SCOPES),
  token('menu-item/container/disabled', 'surface/overlay', 'disabled menu item', SURFACE_SCOPES),
  token('menu-item/container/destructive', 'status/error/subtle', 'destructive menu item', SURFACE_SCOPES),
  token('menu-item/content/default', 'text/primary', 'menu item label', TEXT_FILL_SCOPE),
  token('menu-item/content/disabled', 'text/disabled', 'disabled menu item label', TEXT_FILL_SCOPE),
  token('menu-item/content/destructive', 'status/error/text', 'destructive menu item label', TEXT_FILL_SCOPE),

  token('dropdown/container/default', 'surface/overlay', 'dropdown menu container', SURFACE_SCOPES),
  token('dropdown/border/default', 'border/subtle', 'dropdown menu border', STROKE_SCOPE),
  token('dropdown/content/title', 'text/secondary', 'dropdown group title', TEXT_FILL_SCOPE),
  token('dropdown/content/default', 'text/primary', 'dropdown item content', TEXT_FILL_SCOPE),
  token('dropdown/separator/default', 'border/subtle', 'dropdown separator', STROKE_SCOPE),

  token('breadcrumb/content/default', 'text/secondary', 'breadcrumb link', TEXT_FILL_SCOPE),
  token('breadcrumb/content/hover', 'text/link', 'hovered breadcrumb link', TEXT_FILL_SCOPE),
  token('breadcrumb/content/current', 'text/primary', 'current breadcrumb item', TEXT_FILL_SCOPE),
  token('breadcrumb/content/collapsed', 'text/tertiary', 'collapsed breadcrumb item', TEXT_FILL_SCOPE),
  token('breadcrumb/icon/separator', 'icon/subtle', 'breadcrumb separator', STATUS_ICON_SCOPES),

  token('pagination/container/default', 'surface/default', 'default pagination item', SURFACE_SCOPES),
  token('pagination/container/hover', 'background/subtle', 'hovered pagination item', SURFACE_SCOPES),
  token('pagination/container/selected', 'action/primary/default', 'selected pagination item', ACTION_SCOPES),
  token('pagination/container/disabled', 'background/muted', 'disabled pagination item', SURFACE_SCOPES),
  token('pagination/content/default', 'text/primary', 'pagination item label', TEXT_FILL_SCOPE),
  token('pagination/content/selected', 'action/primary/on-primary', 'selected pagination label', CONTENT_ON_COLOR_SCOPES),
  token('pagination/content/disabled', 'text/disabled', 'disabled pagination label', TEXT_FILL_SCOPE),
  token('pagination/border/default', 'border/default', 'pagination item border', STROKE_SCOPE),

  token('sidebar-item/container/default', 'surface/default', 'default sidebar item', SURFACE_SCOPES),
  token('sidebar-item/container/hover', 'background/subtle', 'hovered sidebar item', SURFACE_SCOPES),
  token('sidebar-item/container/active', 'action/primary/subtle', 'active sidebar item', ACTION_SCOPES),
  token('sidebar-item/container/disabled', 'surface/default', 'disabled sidebar item', SURFACE_SCOPES),
  token('sidebar-item/content/default', 'text/secondary', 'sidebar item label', TEXT_FILL_SCOPE),
  token('sidebar-item/content/active', 'action/primary/icon', 'active sidebar item label', TEXT_FILL_SCOPE),
  token('sidebar-item/content/disabled', 'text/disabled', 'disabled sidebar item label', TEXT_FILL_SCOPE),
  token('sidebar-item/icon/default', 'icon/default', 'sidebar item icon', STATUS_ICON_SCOPES),
  token('sidebar-item/icon/active', 'action/primary/icon', 'active sidebar item icon', STATUS_ICON_SCOPES),

  token('avatar/container/default', 'background/muted', 'avatar fallback container', SURFACE_SCOPES),
  token('avatar/container/brand', 'action/primary/subtle', 'brand avatar container', ACTION_SCOPES),
  token('avatar/content/default', 'text/primary', 'avatar fallback content', TEXT_FILL_SCOPE),
  token('avatar/content/brand', 'action/primary/icon', 'brand avatar content', TEXT_FILL_SCOPE),
  token('avatar/border/default', 'surface/default', 'avatar status outline', STROKE_SCOPE),
  token('avatar/status/online', 'status/success/default', 'online avatar status', STATUS_ICON_SCOPES),
  token('avatar/status/busy', 'status/error/default', 'busy avatar status', STATUS_ICON_SCOPES),
  token('avatar/status/away', 'status/warning/default', 'away avatar status', STATUS_ICON_SCOPES),
  token('avatar/status/offline', 'icon/subtle', 'offline avatar status', STATUS_ICON_SCOPES),

  ...([
    ['neutral', 'background/subtle', 'text/primary', 'border/subtle'],
    ['primary', 'action/primary/subtle', 'action/primary/icon', 'action/primary/muted'],
    ...['success', 'warning', 'error', 'info'].map((status) => [status, `status/${status}/subtle`, `status/${status}/text`, `status/${status}/border`]),
  ] as string[][]).flatMap(([tone, container, content, border]) => [
    token(`tag/${tone}/container`, container, `${tone} tag container`, SURFACE_SCOPES),
    token(`tag/${tone}/content`, content, `${tone} tag content`, TEXT_FILL_SCOPE),
    token(`tag/${tone}/border`, border, `${tone} tag border`, STROKE_SCOPE),
  ]),
  token('tag/disabled/container', 'background/muted', 'disabled tag container', SURFACE_SCOPES),
  token('tag/disabled/content', 'text/disabled', 'disabled tag content', TEXT_FILL_SCOPE),

  token('accordion/container/default', 'surface/default', 'accordion default container', SURFACE_SCOPES),
  token('accordion/container/hover', 'background/subtle', 'accordion hover container', SURFACE_SCOPES),
  token('accordion/container/focus', 'surface/default', 'accordion focus container', SURFACE_SCOPES),
  token('accordion/container/disabled', 'background/muted', 'accordion disabled container', SURFACE_SCOPES),
  token('accordion/border/default', 'border/default', 'accordion border', STROKE_SCOPE),
  token('accordion/content/default', 'text/primary', 'accordion title and content', TEXT_FILL_SCOPE),
  token('accordion/content/disabled', 'text/disabled', 'disabled accordion content', TEXT_FILL_SCOPE),

  token('list-item/container/default', 'surface/default', 'default list item', SURFACE_SCOPES),
  token('list-item/container/hover', 'background/subtle', 'hovered list item', SURFACE_SCOPES),
  token('list-item/container/selected', 'action/primary/subtle', 'selected list item', ACTION_SCOPES),
  token('list-item/container/disabled', 'surface/default', 'disabled list item', SURFACE_SCOPES),
  token('list-item/content/primary', 'text/primary', 'list item primary content', TEXT_FILL_SCOPE),
  token('list-item/content/secondary', 'text/secondary', 'list item secondary content', TEXT_FILL_SCOPE),
  token('list-item/content/disabled', 'text/disabled', 'disabled list item content', TEXT_FILL_SCOPE),
  token('list-item/icon/default', 'icon/default', 'list item leading icon', STATUS_ICON_SCOPES),

  token('stat-card/container/default', 'surface/default', 'default stat card', SURFACE_SCOPES),
  token('stat-card/container/raised', 'surface/raised', 'raised stat card', SURFACE_SCOPES),
  token('stat-card/border/default', 'border/subtle', 'stat card border', STROKE_SCOPE),
  token('stat-card/content/label', 'text/secondary', 'stat card label', TEXT_FILL_SCOPE),
  token('stat-card/content/value', 'text/primary', 'stat card value', TEXT_FILL_SCOPE),
  token('stat-card/trend/positive', 'status/success/text', 'positive stat trend', TEXT_FILL_SCOPE),
  token('stat-card/trend/negative', 'status/error/text', 'negative stat trend', TEXT_FILL_SCOPE),
  token('stat-card/trend/info', 'status/info/text', 'informational stat trend', TEXT_FILL_SCOPE),
  token('stat-card/trend/neutral', 'text/secondary', 'neutral stat trend', TEXT_FILL_SCOPE),

  token('table-cell/container/header', 'background/subtle', 'table header cell', SURFACE_SCOPES),
  token('table-cell/container/body', 'surface/default', 'table body cell', SURFACE_SCOPES),
  token('table-cell/container/hover', 'background/subtle', 'hovered table cell', SURFACE_SCOPES),
  token('table-cell/container/selected', 'action/primary/subtle', 'selected table cell', ACTION_SCOPES),
  token('table-cell/container/error', 'status/error/subtle', 'error table cell', SURFACE_SCOPES),
  token('table-cell/border/default', 'border/subtle', 'table cell divider', STROKE_SCOPE),
  token('table-cell/content/header', 'text/secondary', 'table header content', TEXT_FILL_SCOPE),
  token('table-cell/content/body', 'text/primary', 'table cell content', TEXT_FILL_SCOPE),
  token('table-cell/content/muted', 'text/tertiary', 'muted table cell content', TEXT_FILL_SCOPE),

  ...['success', 'warning', 'error', 'info'].flatMap((status) => [
    token(`toast/${status}/container`, `status/${status}/subtle`, `${status} toast container`, SURFACE_SCOPES),
    token(`toast/${status}/border`, `status/${status}/border`, `${status} toast border`, STROKE_SCOPE),
    token(`toast/${status}/content`, `status/${status}/text`, `${status} toast content`, TEXT_FILL_SCOPE),
    token(`toast/${status}/icon`, `status/${status}/icon`, `${status} toast icon`, STATUS_ICON_SCOPES),
  ]),
  token('toast/neutral/container', 'surface/overlay', 'neutral toast container', SURFACE_SCOPES),
  token('toast/neutral/border', 'border/default', 'neutral toast border', STROKE_SCOPE),
  token('toast/neutral/content', 'text/primary', 'neutral toast content', TEXT_FILL_SCOPE),
  token('toast/neutral/icon', 'icon/default', 'neutral toast icon', STATUS_ICON_SCOPES),
  token('toast/action/default', 'text/link', 'toast action', TEXT_FILL_SCOPE),
  token('toast/dismiss/default', 'icon/default', 'toast dismiss icon', STATUS_ICON_SCOPES),

  token('popover/container/default', 'surface/overlay', 'popover container', SURFACE_SCOPES),
  token('popover/border/default', 'border/subtle', 'popover border', STROKE_SCOPE),
  token('popover/content/title', 'text/primary', 'popover title', TEXT_FILL_SCOPE),
  token('popover/content/body', 'text/secondary', 'popover body', TEXT_FILL_SCOPE),
  token('popover/icon/default', 'icon/default', 'popover icon', STATUS_ICON_SCOPES),

  token('drawer/container/default', 'surface/overlay', 'drawer container', SURFACE_SCOPES),
  token('drawer/border/default', 'border/subtle', 'drawer edge border', STROKE_SCOPE),
  token('drawer/content/title', 'text/primary', 'drawer title', TEXT_FILL_SCOPE),
  token('drawer/content/body', 'text/secondary', 'drawer body', TEXT_FILL_SCOPE),
  token('drawer/icon/default', 'icon/default', 'drawer close icon', STATUS_ICON_SCOPES),
  token('drawer/footer/default', 'background/subtle', 'drawer footer', SURFACE_SCOPES),

  token('bottom-sheet/container/default', 'surface/overlay', 'bottom sheet container', SURFACE_SCOPES),
  token('bottom-sheet/border/default', 'border/subtle', 'bottom sheet edge border', STROKE_SCOPE),
  token('bottom-sheet/handle/default', 'border/strong', 'bottom sheet drag handle', SURFACE_SCOPES),
  token('bottom-sheet/content/title', 'text/primary', 'bottom sheet title', TEXT_FILL_SCOPE),
  token('bottom-sheet/content/body', 'text/secondary', 'bottom sheet body', TEXT_FILL_SCOPE),
  token('bottom-sheet/footer/default', 'background/subtle', 'bottom sheet footer', SURFACE_SCOPES),

  ...([
    ['neutral', 'background/default', 'icon/default'],
    ['search', 'background/default', 'status/info/icon'],
    ['error', 'status/error/subtle', 'status/error/icon'],
    ['first-use', 'action/primary/subtle', 'action/primary/icon'],
  ] as string[][]).flatMap(([tone, container, icon]) => [
    token(`empty-state/${tone}/container`, container, `${tone} empty state container`, SURFACE_SCOPES),
    token(`empty-state/${tone}/icon`, icon, `${tone} empty state illustration`, STATUS_ICON_SCOPES),
  ]),
  token('empty-state/content/title', 'text/primary', 'empty state title', TEXT_FILL_SCOPE),
  token('empty-state/content/body', 'text/secondary', 'empty state description', TEXT_FILL_SCOPE),
  token('empty-state/action/default', 'action/primary/default', 'empty state action', ACTION_SCOPES),
  token('empty-state/action/content', 'action/primary/on-primary', 'empty state action content', CONTENT_ON_COLOR_SCOPES),

  token('combobox/container/default', 'surface/default', 'combobox container', SURFACE_SCOPES),
  token('combobox/container/open', 'surface/overlay', 'open combobox container', SURFACE_SCOPES),
  token('combobox/container/disabled', 'background/muted', 'disabled combobox container', SURFACE_SCOPES),
  ...['default', 'hover', 'focus', 'error', 'disabled'].map((state) =>
    token(`combobox/border/${state}`, state === 'focus' ? 'border/focus' : state === 'error' ? 'status/error/border' : state === 'hover' ? 'border/strong' : state === 'disabled' ? 'border/subtle' : 'border/default', `combobox ${state} border`, STROKE_SCOPE)),
  token('combobox/content/value', 'text/primary', 'combobox value', TEXT_FILL_SCOPE),
  token('combobox/content/placeholder', 'text/tertiary', 'combobox placeholder', TEXT_FILL_SCOPE),
  token('combobox/content/disabled', 'text/disabled', 'disabled combobox content', TEXT_FILL_SCOPE),
  token('combobox/menu/container', 'surface/overlay', 'combobox menu', SURFACE_SCOPES),
  token('combobox/menu/border', 'border/subtle', 'combobox menu border', STROKE_SCOPE),
  token('combobox/option/default', 'surface/overlay', 'combobox default option', SURFACE_SCOPES),
  token('combobox/option/hover', 'background/subtle', 'combobox hovered option', SURFACE_SCOPES),
  token('combobox/option/selected', 'action/primary/subtle', 'combobox selected option', ACTION_SCOPES),
  token('combobox/option/disabled', 'surface/overlay', 'combobox disabled option', SURFACE_SCOPES),

  token('multi-select/container/default', 'surface/default', 'multi-select container', SURFACE_SCOPES),
  token('multi-select/container/open', 'surface/overlay', 'open multi-select container', SURFACE_SCOPES),
  token('multi-select/container/disabled', 'background/muted', 'disabled multi-select container', SURFACE_SCOPES),
  token('multi-select/border/default', 'border/default', 'multi-select border', STROKE_SCOPE),
  token('multi-select/border/focus', 'border/focus', 'multi-select focus border', STROKE_SCOPE),
  token('multi-select/border/error', 'status/error/border', 'multi-select error border', STROKE_SCOPE),
  token('multi-select/border/disabled', 'border/subtle', 'disabled multi-select border', STROKE_SCOPE),
  token('multi-select/content/placeholder', 'text/tertiary', 'multi-select placeholder', TEXT_FILL_SCOPE),
  token('multi-select/content/value', 'text/primary', 'multi-select value', TEXT_FILL_SCOPE),
  token('multi-select/content/disabled', 'text/disabled', 'disabled multi-select content', TEXT_FILL_SCOPE),
  token('multi-select/tag/container', 'action/primary/subtle', 'multi-select selected tag', ACTION_SCOPES),
  token('multi-select/tag/content', 'action/primary/icon', 'multi-select tag content', TEXT_FILL_SCOPE),
  token('multi-select/menu/container', 'surface/overlay', 'multi-select menu', SURFACE_SCOPES),
  token('multi-select/menu/border', 'border/subtle', 'multi-select menu border', STROKE_SCOPE),
  token('multi-select/option/default', 'surface/overlay', 'multi-select default option', SURFACE_SCOPES),
  token('multi-select/option/hover', 'background/subtle', 'multi-select hovered option', SURFACE_SCOPES),
  token('multi-select/option/selected', 'action/primary/subtle', 'multi-select selected option', ACTION_SCOPES),

  ...['default', 'hover', 'dragging', 'uploading', 'success', 'error', 'disabled'].map((state) =>
    token(`file-upload/container/${state}`, state === 'success' ? 'status/success/subtle' : state === 'error' ? 'status/error/subtle' : state === 'dragging' ? 'action/primary/subtle' : state === 'disabled' ? 'background/muted' : 'surface/default', `file upload ${state} container`, SURFACE_SCOPES)),
  ...['default', 'hover', 'active', 'success', 'error', 'disabled'].map((state) =>
    token(`file-upload/border/${state}`, state === 'success' ? 'status/success/border' : state === 'error' ? 'status/error/border' : state === 'active' ? 'border/focus' : state === 'hover' ? 'border/strong' : state === 'disabled' ? 'border/subtle' : 'border/default', `file upload ${state} border`, STROKE_SCOPE)),
  token('file-upload/content/primary', 'text/primary', 'file upload primary content', TEXT_FILL_SCOPE),
  token('file-upload/content/secondary', 'text/secondary', 'file upload supporting content', TEXT_FILL_SCOPE),
  token('file-upload/content/disabled', 'text/disabled', 'disabled file upload content', TEXT_FILL_SCOPE),
  token('file-upload/progress/track', 'background/muted', 'upload progress track', SURFACE_SCOPES),
  token('file-upload/progress/value', 'action/primary/default', 'upload progress value', ACTION_SCOPES),

  token('skeleton/container/default', 'background/muted', 'skeleton loading block', SURFACE_SCOPES),
  token('progress/track/default', 'background/muted', 'progress track', SURFACE_SCOPES),
  token('progress/value/default', 'action/primary/default', 'progress value', ACTION_SCOPES),
  token('progress/value/success', 'status/success/default', 'completed progress value', ACTION_SCOPES),
  token('progress/value/error', 'status/error/default', 'failed progress value', ACTION_SCOPES),
  token('spinner/neutral/default', 'icon/default', 'neutral spinner', STATUS_ICON_SCOPES),
  token('spinner/primary/default', 'action/primary/default', 'primary spinner', STATUS_ICON_SCOPES),
  token('spinner/inverse/default', 'text/inverse', 'inverse spinner', STATUS_ICON_SCOPES),

  ...['default', 'hover', 'today', 'selected', 'disabled', 'unavailable', 'range-start', 'range-middle', 'range-end'].map((state) =>
    token(`date-picker/day/${state}`, state === 'selected' || state === 'range-start' || state === 'range-end' ? 'action/primary/default' : state === 'range-middle' ? 'action/primary/subtle' : state === 'hover' ? 'background/subtle' : 'surface/default', `date picker ${state} day`, SURFACE_SCOPES)),
  token('date-picker/content/default', 'text/primary', 'calendar day content', TEXT_FILL_SCOPE),
  token('date-picker/content/selected', 'action/primary/on-primary', 'selected calendar day content', CONTENT_ON_COLOR_SCOPES),
  token('date-picker/content/disabled', 'text/disabled', 'disabled calendar day content', TEXT_FILL_SCOPE),
  token('date-picker/content/range', 'action/primary/icon', 'date range content', TEXT_FILL_SCOPE),
  token('date-picker/border/focus', 'border/focus', 'calendar day focus border', STROKE_SCOPE),
  token('date-picker/border/today', 'action/primary/default', 'current date indicator border', STROKE_SCOPE),

  token('form-field/label/default', 'text/secondary', 'form field label', TEXT_FILL_SCOPE),
  token('form-field/label/disabled', 'text/disabled', 'disabled form field label', TEXT_FILL_SCOPE),
  token('form-field/helper/default', 'text/tertiary', 'form field helper text', TEXT_FILL_SCOPE),
  token('form-field/helper/error', 'status/error/text', 'form field error text', TEXT_FILL_SCOPE),
  token('form-field/helper/disabled', 'text/disabled', 'disabled form field helper text', TEXT_FILL_SCOPE),

  token('data-table/container/default', 'surface/default', 'data table container', SURFACE_SCOPES),
  token('data-table/container/loading', 'surface/default', 'loading data table container', SURFACE_SCOPES),
  token('data-table/container/empty', 'background/subtle', 'empty data table container', SURFACE_SCOPES),
  token('data-table/container/error', 'status/error/subtle', 'error data table container', SURFACE_SCOPES),
  token('data-table/border/default', 'border/default', 'data table outer border', STROKE_SCOPE),
  token('data-table/icon/default', 'icon/default', 'data table empty-state icon', STATUS_ICON_SCOPES),
  token('data-table/icon/error', 'status/error/icon', 'data table error icon', STATUS_ICON_SCOPES),

  token('modal/container/default', 'surface/overlay', 'modal container', SURFACE_SCOPES),
  token('modal/border/default', 'border/subtle', 'modal border', STROKE_SCOPE),
  token('modal/content/title', 'text/primary', 'modal title', TEXT_FILL_SCOPE),
  token('modal/content/body', 'text/secondary', 'modal body', TEXT_FILL_SCOPE),
  token('modal/icon/default', 'icon/default', 'modal icon', STATUS_ICON_SCOPES),
  token('modal/icon/destructive', 'status/error/icon', 'destructive modal icon', STATUS_ICON_SCOPES),
  token('modal/action/destructive', 'status/error/default', 'destructive modal action', ACTION_SCOPES),

  token('command-palette/container/default', 'surface/overlay', 'command palette container', SURFACE_SCOPES),
  token('command-palette/border/default', 'border/subtle', 'command palette border', STROKE_SCOPE),
  token('command-palette/content/title', 'text/secondary', 'command palette group title', TEXT_FILL_SCOPE),
  token('command-palette/content/body', 'text/primary', 'command palette result', TEXT_FILL_SCOPE),
  token('command-palette/icon/default', 'icon/default', 'command palette icon', STATUS_ICON_SCOPES),
  token('command-palette/shortcut/default', 'text/tertiary', 'command palette shortcut', TEXT_FILL_SCOPE),

  token('stepper/indicator/upcoming', 'background/muted', 'upcoming step indicator', SURFACE_SCOPES),
  token('stepper/indicator/current', 'action/primary/default', 'current step indicator', ACTION_SCOPES),
  token('stepper/indicator/complete', 'status/success/default', 'completed step indicator', ACTION_SCOPES),
  token('stepper/indicator/error', 'status/error/default', 'error step indicator', ACTION_SCOPES),
  token('stepper/line/default', 'border/default', 'stepper connector', SURFACE_SCOPES),
  token('stepper/line/complete', 'status/success/default', 'completed stepper connector', SURFACE_SCOPES),
  token('stepper/content/upcoming', 'text/secondary', 'upcoming step label', TEXT_FILL_SCOPE),
  token('stepper/content/current', 'text/primary', 'current step label', TEXT_FILL_SCOPE),
  token('stepper/content/complete', 'status/success/text', 'completed step label', TEXT_FILL_SCOPE),
  token('stepper/content/error', 'status/error/text', 'error step label', TEXT_FILL_SCOPE),
  token('stepper/indicator-content/upcoming', 'text/secondary', 'upcoming step number', TEXT_FILL_SCOPE),
  token('stepper/indicator-content/current', 'action/primary/on-primary', 'current step number', CONTENT_ON_COLOR_SCOPES),
  token('stepper/indicator-content/complete', 'status/success/on-color', 'completed step icon', CONTENT_ON_COLOR_SCOPES),
  token('stepper/indicator-content/error', 'status/error/on-color', 'error step icon', CONTENT_ON_COLOR_SCOPES),

  token('notification-item/container/read', 'surface/default', 'read notification item', SURFACE_SCOPES),
  token('notification-item/container/unread', 'action/primary/subtle', 'unread notification item', ACTION_SCOPES),
  token('notification-item/border/default', 'border/subtle', 'notification divider', STROKE_SCOPE),
  token('notification-item/content/title', 'text/primary', 'notification title', TEXT_FILL_SCOPE),
  token('notification-item/content/body', 'text/secondary', 'notification body', TEXT_FILL_SCOPE),
  token('notification-item/content/action', 'text/link', 'notification action', TEXT_FILL_SCOPE),
  token('notification-item/icon/neutral', 'icon/default', 'neutral notification icon', STATUS_ICON_SCOPES),
  token('notification-item/icon/success', 'status/success/icon', 'success notification icon', STATUS_ICON_SCOPES),
  token('notification-item/icon/warning', 'status/warning/icon', 'warning notification icon', STATUS_ICON_SCOPES),
  token('notification-item/icon/error', 'status/error/icon', 'error notification icon', STATUS_ICON_SCOPES),
  token('notification-item/icon/info', 'status/info/icon', 'info notification icon', STATUS_ICON_SCOPES),

  token('dashboard-template/page/default', 'background/default', 'dashboard page canvas', SURFACE_SCOPES),
  token('dashboard-template/sidebar/default', 'surface/default', 'dashboard sidebar surface', SURFACE_SCOPES),
  token('dashboard-template/header/default', 'surface/default', 'dashboard header surface', SURFACE_SCOPES),
  token('dashboard-template/content/default', 'background/subtle', 'dashboard content region', SURFACE_SCOPES),
  token('dashboard-template/border/default', 'border/subtle', 'dashboard region divider', STROKE_SCOPE),
  token('dashboard-template/content/title', 'text/primary', 'dashboard page title', TEXT_FILL_SCOPE),
  token('dashboard-template/content/body', 'text/secondary', 'dashboard supporting copy', TEXT_FILL_SCOPE),
];

export function validateComponentColorDefinitions(semanticNames: Set<string>): void {
  const names = new Set<string>();
  for (const definition of COMPONENT_COLORS) {
    if (names.has(definition.name)) throw new Error(`Duplicate component color token: ${definition.name}`);
    if (!semanticNames.has(definition.semantic)) {
      throw new Error(`Unknown semantic alias ${definition.semantic} for ${definition.name}`);
    }
    names.add(definition.name);
  }
}
