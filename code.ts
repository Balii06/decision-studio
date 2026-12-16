import { normalizeProjectType, PROJECT_TYPE_LABELS } from './src/types';
import { inspectComponentDetails } from './src/generators/component-qa';
import { repairComponentText } from './src/generators/component-repair';
import { generateDesignSystem } from './src/generators';
import { buildDesignSystemPreview } from './src/preview';
import { exportDeveloperTokens, MissingFoundationsError } from './src/developer-tokens';
import { isGeneratedLibraryPage, projectComponentFamilies, SAAS_STARTER_OWNER } from './src/generators/component-library';
import { prepareReconciliationContext } from './src/utils/variables';
import { applyLabelRepairs } from './src/generators/label-repair';
import { readExistingFoundations } from './src/generators/existing-foundations';
import {
  applyAuditMigration,
  applySemanticMigration,
  previewAuditMigration,
  previewSemanticMigration,
  scanCurrentPageColors,
  selectAuditNodes,
  suggestSemanticRoles,
} from './src/audit';
import { normalizeVisualStyle } from './src/visual-style';
import type { AuditMigrationProposal, GenerateInput, SemanticMigrationProposal } from './src/types';
import { collectionNames, COLOR_TOKENS_COLLECTION, LEGACY_COLOR_TOKENS_COLLECTION } from './src/types';
import { scanIconPages, inspectLibraryIcons, previewIconImages, type IconStyle } from './src/icons';
import { catalogOptions } from './src/icon-catalog';
import {
  DEFAULT_PRODUCT_STATE,
  normalizeProductState,
  PRODUCT_FEATURES,
  type ProductState,
  type UsageKey,
} from './src/product';

declare const __DD_DEVELOPMENT__: boolean;
declare const __DD_REVIEW_PILOT__: boolean;
figma.showUI(__html__, { width: 640, height: 720, themeColors: true });

let generating = false;
let repairingComponents = false;
const PRODUCT_STATE_KEY = __DD_DEVELOPMENT__ ? 'decision-den-development-state-v1' : 'decision-den-product-state-v1';
const LIBRARY_TIMING_KEY = 'decision-den-library-timing-v1';
const INSTALLATION_KEY = 'decision-den-installation-id-v1';
const LICENSE_API = `https://decision-studio.ecision.workers.dev/api/${__DD_DEVELOPMENT__ ? 'license-test' : 'license'}`;
const PRO_CHECKOUT = 'https://decisionden.lemonsqueezy.com/checkout/buy/3d4f9f2c-4d93-4013-b2a0-87cf07bded7b';
const SUPPORT_LINKS = new Set([
  'https://decision-studio.ecision.workers.dev',
  'https://www.figma.com/community/plugin/1666003879613153494',
]);
const LICENSE_REFRESH_MS = 24 * 60 * 60 * 1000;

function libraryTimingBucket(mode?: string, projectType?: string): string {
  const scope = normalizeProjectType(projectType);
  const existing = figma.root.children.some(page => isGeneratedLibraryPage(page, scope));
  const bucket = `${existing ? 'existing' : 'new'}:${mode === 'reuse' ? 'reuse' : 'update'}`;
  return scope === 'full' ? bucket : `${scope}:${bucket}`;
}

async function postLibraryEstimate(mode?: string, projectType?: string): Promise<void> {
  const bucket = libraryTimingBucket(mode, projectType);
  const history = await figma.clientStorage.getAsync(LIBRARY_TIMING_KEY) as Record<string, number[]> | undefined;
  const samples = (Array.isArray(history?.[bucket]) ? history[bucket] : []).filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  const median = samples.length ? samples[Math.floor(samples.length / 2)] : undefined;
  figma.ui.postMessage({ type: 'library-estimate', mode, samples: samples.length, lowerMs: median ? median * 0.7 : undefined, upperMs: median ? median * 1.5 : undefined });
}
const LAST_COLORS_KEY = 'decision-den-last-colors-v1';
const DEFAULT_COLORS = {
  primary: '#6366F1',
  secondary: '#EC4899',
  tertiary: '#8B5CF6',
};
const DEFAULT_FONTS = { display: 'Inter', body: 'Inter', mono: 'Roboto Mono' };

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-F]{6}$/i.test(value);
}

async function loadLastColors(): Promise<{
  primary: string;
  secondary: string;
  tertiary: string;
  fonts: typeof DEFAULT_FONTS;
}> {
  const stored = await figma.clientStorage.getAsync(LAST_COLORS_KEY) as
    | { primary?: unknown; secondary?: unknown; tertiary?: unknown; fonts?: Partial<typeof DEFAULT_FONTS> }
    | undefined;
  return {
    primary: isHexColor(stored?.primary) ? stored.primary.toUpperCase() : DEFAULT_COLORS.primary,
    secondary: isHexColor(stored?.secondary) ? stored.secondary.toUpperCase() : DEFAULT_COLORS.secondary,
    tertiary: isHexColor(stored?.tertiary) ? stored.tertiary.toUpperCase() : DEFAULT_COLORS.tertiary,
    fonts: {
      display: stored?.fonts?.display || DEFAULT_FONTS.display,
      body: stored?.fonts?.body || DEFAULT_FONTS.body,
      mono: stored?.fonts?.mono || DEFAULT_FONTS.mono,
    },
  };
}

async function saveLastColors(
  primary: string,
  secondary: string,
  tertiary: string,
  fonts = DEFAULT_FONTS,
): Promise<void> {
  if (![primary, secondary, tertiary].every(isHexColor)) return;
  await figma.clientStorage.setAsync(LAST_COLORS_KEY, {
    primary: primary.toUpperCase(),
    secondary: secondary.toUpperCase(),
    tertiary: tertiary.toUpperCase(),
    fonts,
  });
}

async function postLastColors(): Promise<void> {
  figma.ui.postMessage({ type: 'last-colors', colors: await loadLastColors() });
}

async function loadProductState(): Promise<ProductState> {
  const stored = await figma.clientStorage.getAsync(PRODUCT_STATE_KEY);
  return normalizeProductState(stored ?? DEFAULT_PRODUCT_STATE);
}

async function installationName(): Promise<string> {
  let id = await figma.clientStorage.getAsync(INSTALLATION_KEY) as string | undefined;
  if (!id) {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    await figma.clientStorage.setAsync(INSTALLATION_KEY, id);
  }
  return `Figma · ${id.slice(-10)}`;
}

async function licenseRequest(action: 'activate' | 'validate' | 'deactivate', body: Record<string, string>) {
  let response;
  try {
    // text/plain keeps this a simple CORS request, which is more reliable in the
    // Figma plugin sandbox. The licensing worker still parses the body as JSON.
    response = await fetch(`${LICENSE_API}/${action}`, {
      method: 'POST',
      headers: {'Content-Type':'text/plain;charset=UTF-8'},
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new Error(`Could not reach the Decision Studio license service. ${errorMessage(error, '')}`.trim());
  }
  const responseText = await response.text();
  let data: {ok?:boolean; message?:string; license?:{instanceId?:string;productId?:number;status?:string;activationUsage?:number;activationLimit?:number|null}};
  try {
    data = JSON.parse(responseText) as typeof data;
  } catch {
    throw new Error(`The license service returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok || !data.ok) throw new Error(data.message || 'License verification failed.');
  return data;
}

function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error.trim()) return error;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as {message?: unknown}).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

async function refreshStoredLicense(force = false): Promise<ProductState> {
  const state = await loadProductState();
  if (!state.license?.key || !state.license.instanceId) return state;
  if (!force && Date.now() - state.license.validatedAt < LICENSE_REFRESH_MS) return state;
  try {
    const data = await licenseRequest('validate', {licenseKey:state.license.key, instanceId:state.license.instanceId});
    state.plan = 'pro'; state.license = {...state.license, ...data.license, status:'active', validatedAt:Date.now()};
    await figma.clientStorage.setAsync(PRODUCT_STATE_KEY, state);
  } catch (error) {
    if (force || Date.now() - state.license.validatedAt > 7 * LICENSE_REFRESH_MS) {
      state.plan = 'free'; state.license.status = 'invalid';
      await figma.clientStorage.setAsync(PRODUCT_STATE_KEY, state);
    }
    if (force) throw error;
  }
  return state;
}

async function postProductState(): Promise<void> {
  await refreshStoredLicense();
  figma.ui.postMessage({
    type: 'product-state',
    state: await loadProductState(),
    features: PRODUCT_FEATURES,
  });
}

async function recordUsage(key: UsageKey): Promise<void> {
  try {
    const state = await loadProductState();
    state.usage[key] += 1;
    await figma.clientStorage.setAsync(PRODUCT_STATE_KEY, state);
    await postProductState();
  } catch {
    console.warn("Usage tracking unavailable", key);
  }
}

figma.ui.onmessage = async (message: {
  type: string;
  primary?: string;
  secondary?: string;
  tertiary?: string;
  fonts?: typeof DEFAULT_FONTS;
  semanticOverrides?: Record<string, { light: string; dark: string }>;
  iconPageId?: string;
  iconStyle?: IconStyle;
  iconOverrides?: Record<string, string>;
  nodeIds?: string[];
  repairKind?: string;
  proposals?: AuditMigrationProposal[];
  semanticProposals?: SemanticMigrationProposal[];
  tierOverride?: 'free';
  visualStyle?: GenerateInput['visualStyle'];
  generationModules?: GenerateInput['generationModules'];
  foundationMode?: 'reuse' | 'update';
  foundationRevision?: string;
  licenseKey?: string;
  url?: string;
  pageName?: string;
  previewRequestId?: number;
  exportRequestId?: number;
}) => {
  if (__DD_REVIEW_PILOT__ && message.type === 'repair-action-labels') {
    const reply = { type: 'action-labels-result', previewRequestId: message.previewRequestId };
    if (generating || repairingComponents) {
      figma.ui.postMessage({ ...reply, error: 'Wait for the current operation to finish.' });
      return;
    }
    generating = true;
    try {
      if ((await loadProductState()).plan !== 'pro') throw new Error('Pro is required to repair existing foundations.');
      const context = await prepareReconciliationContext();
      const existing = await readExistingFoundations(context, Boolean(message.generationModules?.componentLibrary), true);
      const count = applyLabelRepairs(context, existing, message.foundationRevision);
      figma.ui.postMessage({ ...reply, count });
    } catch (error) {
      figma.ui.postMessage({ ...reply, error: errorMessage(error, 'Could not repair labels. Preview again.') });
    } finally {
      generating = false;
    }
    return;
  }
  if (__DD_REVIEW_PILOT__ && message.type === 'export-developer-tokens') {
    try {
      const files = await exportDeveloperTokens();
      figma.ui.postMessage({ type: 'developer-tokens-result', exportRequestId: message.exportRequestId, files });
    } catch (error) {
      figma.ui.postMessage({ type: 'developer-tokens-result', exportRequestId: message.exportRequestId, missingFoundations: error instanceof MissingFoundationsError, error: errorMessage(error, 'Could not export developer tokens.') });
    }
    return;
  }
  const singleRepair = __DD_REVIEW_PILOT__ && message.type === 'pilot-repair-one';
  if (singleRepair || message.type === 'inhouse-repair-findings') {
    if (repairingComponents) return;
    repairingComponents = true;
    try {
      if ((await loadProductState()).plan !== 'pro') throw new Error('Activate a purchased Pro license to repair the component library.');
      const page = figma.root.children.find(node => isGeneratedLibraryPage(node)
        && (message.pageName ? node.name === message.pageName : isGeneratedLibraryPage(node, 'full')));
      if (!page) throw new Error('The generated component library page is unavailable.');
      await page.loadAsync();
      const components = page.findAll(node => node.type === 'COMPONENT' && node.getPluginData('owner') === 'decision-den-component-library')
        .filter((node): node is ComponentNode => node.type === 'COMPONENT');
      let fixed = 0, skipped = 0;
      if (singleRepair && (!message.pageName || message.nodeIds?.length !== 1 || !message.repairKind)) throw new Error("Choose a specific finding to repair.");
      for (const component of components) {
        const report = inspectComponentDetails([component], false);
        for (const finding of report.findings) {
          if (!finding.repair) continue;
          if (singleRepair && (fixed + skipped > 0 || finding.nodeId !== message.nodeIds?.[0] || finding.repair !== message.repairKind)) continue;
          try {
            const node = await figma.getNodeByIdAsync(finding.nodeId);
            let ancestor: BaseNode | null = node;
            while (ancestor && ancestor !== component) ancestor = ancestor.parent;
            if (!node || !('visible' in node) || ancestor !== component) { skipped++; continue; }
            if (await repairComponentText(node, finding.repair)) fixed++; else skipped++;
          } catch { skipped++; }
        }
      }
      if (singleRepair && !fixed && !skipped) skipped++;
      if (fixed) figma.commitUndo();
      const result = inspectComponentDetails(components);
      figma.ui.postMessage({ type: 'inhouse-repair-result', fixed, skipped, qa: {
        findings: result.findings, findingsTruncated: result.truncated, detailedChecks: result.checks,
        detailedErrors: result.errors, detailedWarnings: result.warnings,
      } });
    } catch (error) {
      figma.ui.postMessage({ type: 'inhouse-repair-result', error: errorMessage(error, 'Could not repair the component findings.') });
    } finally { repairingComponents = false; }
    return;
  }
  if (message.type === 'inhouse-select-qa-finding') {
    try {
      const node = await figma.getNodeByIdAsync(message.nodeIds?.[0] ?? '');
      if (!node || !('visible' in node)) throw new Error('Layer no longer exists. Regenerate the library to refresh the findings.');
      let ancestor: BaseNode | null = node;
      let owned = false;
      while (ancestor && ancestor.type !== 'PAGE') {
        if (ancestor.type === 'COMPONENT' && ancestor.getPluginData('owner') === 'decision-den-component-library') owned = true;
        ancestor = ancestor.parent;
      }
      if (!owned || ancestor?.type !== 'PAGE') throw new Error('This finding is no longer inside a generated component.');
      await figma.setCurrentPageAsync(ancestor);
      ancestor.selection = [node];
      figma.viewport.scrollAndZoomIntoView([node]);
      figma.ui.postMessage({ type: 'inhouse-page-status', message: `Selected ${node.name}.` });
    } catch (error) {
      figma.ui.postMessage({ type: 'inhouse-page-status', message: error instanceof Error ? error.message : 'Could not select this layer.' });
    }
    return;
  }
  if (message.type === 'inhouse-open-generated-page') {
    const allowedPages = new Set(['Token Reference', 'Decision Studio — Component Library']);
    if (!message.pageName) return;
    try {
      const page = figma.root.children.find(node => node.name === message.pageName
        && (allowedPages.has(node.name) || isGeneratedLibraryPage(node)
          || Boolean(node.getPluginData('decision-studio-start-page')) || node.getPluginData('owner') === SAAS_STARTER_OWNER));
      if (!page) {
        figma.ui.postMessage({ type: 'inhouse-page-status', message: 'This generated page was renamed or removed. Find it in the Figma pages panel.' });
        return;
      }
      await figma.setCurrentPageAsync(page);
      if (page.children.length) figma.viewport.scrollAndZoomIntoView(page.children.slice(0, 1));
      figma.ui.postMessage({ type: 'inhouse-page-status', message: `Opened ${page.name}.` });
    } catch {
      figma.ui.postMessage({ type: 'inhouse-page-status', message: 'Could not open the page. Select it from the Figma pages panel.' });
    }
    return;
  }
  if (message.type === 'open-pro-checkout') {
    figma.openExternal(PRO_CHECKOUT);
    return;
  }
  if (message.type === 'open-support-link' && typeof message.url === 'string' && SUPPORT_LINKS.has(message.url)) {
    figma.openExternal(message.url);
    return;
  }
  // Migration is on hold; hidden UI must not leave callable write operations.
  if (['scan-page', 'select-audit-nodes', 'preview-audit-migration', 'apply-audit-migration',
    'suggest-semantic-roles', 'preview-semantic-migration', 'apply-semantic-migration'].includes(message.type)) return;
  if (message.type === 'request-product-state') {
    await postProductState();
    return;
  }

  if (message.type === 'activate-license') {
    try {
      const key = message.licenseKey?.trim() || '';
      const data = await licenseRequest('activate', {licenseKey:key, instanceName:await installationName()});
      if (!data.license?.instanceId || data.license.instanceId.length < 12) throw new Error('Activation was not confirmed. Please try again.');
      const state = await loadProductState();
      state.plan = 'pro';
      state.license = {key, instanceId:data.license?.instanceId || '', status:'active', validatedAt:Date.now(), productId:data.license?.productId, activationUsage:data.license?.activationUsage, activationLimit:data.license?.activationLimit};
      await figma.clientStorage.setAsync(PRODUCT_STATE_KEY, state);
      figma.ui.postMessage({type:'license-result', action:'activate', ok:true, message:'Decision Studio Pro is active on this device.'});
      await postProductState();
    } catch (error) { figma.ui.postMessage({type:'license-result', action:'activate', ok:false, message:errorMessage(error, 'Activation failed. Please check your connection and try again.')}); }
    return;
  }

  if (message.type === 'deactivate-license') {
    try {
      const state = await loadProductState();
      if (state.license) await licenseRequest('deactivate', {licenseKey:state.license.key, instanceId:state.license.instanceId});
      state.plan = 'free'; delete state.license;
      await figma.clientStorage.setAsync(PRODUCT_STATE_KEY, state);
      figma.ui.postMessage({type:'license-result', action:'deactivate', ok:true, message:'Pro was deactivated on this device.'});
      await postProductState();
    } catch (error) { figma.ui.postMessage({type:'license-result', action:'deactivate', ok:false, message:errorMessage(error, 'Deactivation failed. Please try again.')}); }
    return;
  }

  if (message.type === 'request-library-estimate') {
    try { await postLibraryEstimate(message.foundationMode, message.generationModules?.projectType); }
    catch { figma.ui.postMessage({ type: 'library-estimate', mode: message.foundationMode, samples: 0 }); }
    return;
  }

  if (message.type === 'request-foundation-status' || message.type === 'check-foundations-for-reuse') {
    const collections = await figma.variables.getLocalVariableCollectionsAsync();
    const exists = collections.some((collection) =>
      collectionNames(COLOR_TOKENS_COLLECTION, [LEGACY_COLOR_TOKENS_COLLECTION]).includes(collection.name));
    if (message.type === 'check-foundations-for-reuse') {
      figma.ui.postMessage({ type: 'reuse-foundation-check', exists });
    } else {
      const hasComponentLibrary = figma.root.children.some(page =>
        page.getPluginData('owner') === 'decision-den-component-library');
      figma.ui.postMessage({ type: 'foundation-status', exists, hasComponentLibrary });
    }
    return;
  }

  if (message.type === 'request-last-colors') {
    await postLastColors();
    return;
  }

  if (message.type === 'request-font-families') {
    const fonts = await figma.listAvailableFontsAsync();
    const families = [...new Set(fonts.map(({ fontName }) => fontName.family))]
      .sort((a, b) => a.localeCompare(b));
    figma.ui.postMessage({ type: 'font-families', families });
    return;
  }

  if (message.type === 'inhouse-icon-images') {
    if ((await loadProductState()).plan !== 'pro') {
      figma.ui.postMessage({ type: 'inhouse-icon-images', images: [], requested: message.nodeIds ?? [] });
      return;
    }
    const images = await previewIconImages(message.iconPageId, message.nodeIds ?? []);
    figma.ui.postMessage({ type: 'inhouse-icon-images', images, requested: message.nodeIds ?? [] });
    return;
  }

  if (message.type === 'request-icon-pages') {
    if (__DD_DEVELOPMENT__) {
      try {
        figma.ui.postMessage({ type: 'icon-catalog', libraries: await catalogOptions(), selected: figma.root.getPluginData('decision-den-icon-page-id') });
      } catch {
        figma.ui.postMessage({ type: 'icon-catalog', error: 'Could not load icon libraries. Retry to choose a library.' });
      }
      return;
    }
    figma.ui.postMessage({ type: 'icon-pages', ...(await scanIconPages()) });
    return;
  }

  if (message.type === 'preview') {
    const primary = message.primary ?? '#6366F1';
    const secondary = message.secondary ?? '#EC4899';
    const tertiary = message.tertiary ?? DEFAULT_COLORS.tertiary;
    try {
      const fonts = message.fonts ?? DEFAULT_FONTS;
      const isProPreview = (await loadProductState()).plan === 'pro' && message.tierOverride !== 'free';
      const visualStyle = normalizeVisualStyle(message.visualStyle, isProPreview);
      const type = normalizeProjectType(message.generationModules?.projectType);
      const componentLibraryScope = isProPreview && message.generationModules?.componentLibrary ? {
        projectType: PROJECT_TYPE_LABELS[type],
        families: projectComponentFamilies(type),
      } : undefined;
      const reuse = message.foundationMode === 'reuse' && isProPreview;
      const preview = reuse
        ? (await readExistingFoundations(await prepareReconciliationContext(), Boolean(message.generationModules?.componentLibrary), true)).preview
        : await buildDesignSystemPreview({
          generationModules: message.generationModules,
          primary, secondary, tertiary, visualStyle,
          semanticOverrides: message.semanticOverrides,
          fonts,
        }, isProPreview, __DD_REVIEW_PILOT__);
      preview.componentLibraryScope = componentLibraryScope;
      preview.iconPreflightPending = Boolean(componentLibraryScope);
      const previewRequestId = message.previewRequestId;
      figma.ui.postMessage({ type: 'preview-data', preview, previewRequestId, visualStyle });
      if (preview.iconPreflightPending) {
        try {
          const iconPreflight = await inspectLibraryIcons(message.iconPageId, message.iconStyle, {
            fallbacks: true, requireCatalog: __DD_DEVELOPMENT__, overrides: message.iconOverrides,
          }, __DD_DEVELOPMENT__);
          figma.ui.postMessage({ type: 'preview-icons', previewRequestId, iconPreflight });
        } catch (error) {
          figma.ui.postMessage({ type: 'preview-icons', previewRequestId, error: errorMessage(error, 'Could not check icons. Try again.') });
        }
      }
      if (!reuse) {
        try {
          await saveLastColors(primary, secondary, tertiary, fonts);
          await recordUsage('previews');
        } catch { /* Storage failures must not invalidate a completed preview. */ }
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'error', message: detail, previewRequestId: message.previewRequestId });
    }
    return;
  }

  if (message.type === 'scan-page') {
    try {
      figma.ui.postMessage({ type: 'audit-data', audit: scanCurrentPageColors() });
      await recordUsage('pageScans');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'audit-error', message: detail });
    }
    return;
  }

  if (message.type === 'select-audit-nodes') {
    const selected = await selectAuditNodes(message.nodeIds ?? []);
    if (!selected) figma.notify('No matching layers are available on the current page');
    return;
  }

  if (message.type === 'preview-audit-migration') {
    try {
      const items = await previewAuditMigration(message.proposals ?? []);
      figma.ui.postMessage({ type: 'audit-migration-preview', items });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'audit-error', message: detail });
    }
    return;
  }

  if (message.type === 'apply-audit-migration') {
    try {
      const result = await applyAuditMigration(message.proposals ?? []);
      figma.ui.postMessage({ type: 'audit-migration-complete', result });
      await recordUsage('primitiveMigrations');
      figma.notify(
        `Migration complete: ${result.paintBindings} paints connected to variables`,
        { timeout: 5000 },
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'audit-error', message: detail });
    }
    return;
  }

  if (message.type === 'suggest-semantic-roles') {
    try {
      const data = await suggestSemanticRoles(message.proposals ?? []);
      figma.ui.postMessage({ type: 'semantic-suggestions', ...data });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'audit-error', message: detail });
    }
    return;
  }

  if (message.type === 'preview-semantic-migration') {
    try {
      const items = await previewSemanticMigration(message.semanticProposals ?? []);
      figma.ui.postMessage({ type: 'semantic-migration-preview', items });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'audit-error', message: detail });
    }
    return;
  }

  if (message.type === 'apply-semantic-migration') {
    try {
      const result = await applySemanticMigration(message.semanticProposals ?? []);
      figma.ui.postMessage({ type: 'semantic-migration-complete', result });
      await recordUsage('semanticMigrations');
      figma.notify(
        `Semantic migration complete: ${result.paintBindings} paints upgraded`,
        { timeout: 5000 },
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'audit-error', message: detail });
    }
    return;
  }

  if (message.type === 'generate') {
    if (generating) {
      figma.notify('Generation is already in progress.');
      return;
    }
    generating = true;
    const primary = message.primary ?? '#6366F1';
    const secondary = message.secondary ?? '#EC4899';
    const tertiary = message.tertiary ?? DEFAULT_COLORS.tertiary;

    try {
      const input: GenerateInput = { visualStyle: message.visualStyle, primary, secondary, tertiary, fonts: message.fonts, semanticOverrides: message.semanticOverrides, iconPageId: message.iconPageId, generationModules: message.generationModules, foundationMode: message.foundationMode, foundationRevision: message.foundationRevision };
      if (message.foundationMode !== 'reuse') {
        try { await saveLastColors(primary, secondary, tertiary, message.fonts); }
        catch { console.warn('Could not save the last palette.'); }
      }
      const productState = await loadProductState();
      const generationTier = productState.plan === 'pro' && message.tierOverride !== 'free' ? 'pro' : 'free';
      input.iconStyle = message.iconStyle;
      input.iconOptions = { fallbacks: true, requireCatalog: __DD_DEVELOPMENT__, overrides: message.iconOverrides };
      if (generationTier === 'pro' && (message.generationModules?.componentLibrary)) {
        const icons = await inspectLibraryIcons(message.iconPageId, message.iconStyle, input.iconOptions);
        if (icons.missing.length) throw new Error(`Missing icons: ${icons.missing.join(', ')}. Review icon matches before generating the component library.`);
      }
      const timingBucket = libraryTimingBucket(message.foundationMode, message.generationModules?.projectType);
      const result = await generateDesignSystem(
        input,
        (progress) => {
          figma.ui.postMessage({ type: 'progress', ...progress });
        },
        { tier: generationTier },
      );

      if (result.libraryDurationMs !== undefined) {
        try {
          const history = (await figma.clientStorage.getAsync(LIBRARY_TIMING_KEY) ?? {}) as Record<string, number[]>;
          const previous = Array.isArray(history[timingBucket]) ? history[timingBucket] : [];
          history[timingBucket] = [...previous, result.libraryDurationMs].slice(-5);
          await figma.clientStorage.setAsync(LIBRARY_TIMING_KEY, history);
        } catch { /* Timing storage must never turn successful generation into an error. */ }
      }
      figma.ui.postMessage({ type: 'complete', result });
      await recordUsage('generations');
      figma.notify(
        result.generationTier === 'pro'
          ? `Design system updated: ${result.semanticCount} semantic colors, ${result.componentLibraryCount} component variants, ${result.textStyleCount} text styles`
          : `Free foundation updated: Light colors, typography, radius, opacity, and ${result.effectStyleCount} effect styles`,
        { timeout: 5000 },
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      figma.ui.postMessage({ type: 'error', message: detail });
      figma.notify(`Generation failed: ${detail}`, { error: true });
    } finally {
      generating = false;
    }
  }

  if (message.type === 'close') {
    figma.closePlugin();
  }
};

void postProductState();
void postLastColors();
