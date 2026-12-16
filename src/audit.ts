import { rgbToHex, rgbToOklch } from './color/oklch';
import type {
  AuditColorGroup,
  AuditMigrationPreviewItem,
  AuditMigrationProposal,
  AuditMigrationResult,
  PageColorAudit,
  RGB,
  SemanticMigrationPreviewItem,
  SemanticMigrationProposal,
  SemanticMigrationResult,
  SemanticRoleSuggestion,
} from './types';
import {
  configureVariable,
  getOrCreateCollection,
  getOrCreatePrimitiveColor,
  getOrCreateVariable,
  prepareReconciliationContext,
  primitiveColorKey,
  setColorValue,
} from './utils/variables';
import { PRIMITIVE_COLOR_SCOPES } from './tokens/scopes';
import {
  collectionNames,
  COLOR_PRIMITIVES_COLLECTION,
  COLOR_TOKENS_COLLECTION,
  LEGACY_COLOR_PRIMITIVES_COLLECTION,
  LEGACY_COLOR_TOKENS_COLLECTION,
} from './types';
import { SEMANTIC_COLORS } from './tokens/semantic-colors';

interface ExactColorUsage {
  hex: string;
  nodes: Set<string>;
  fillCount: number;
  strokeCount: number;
}

function colorDistance(firstHex: string, secondHex: string): number {
  const parse = (hex: string): RGB => ({
    r: parseInt(hex.slice(1, 3), 16) / 255,
    g: parseInt(hex.slice(3, 5), 16) / 255,
    b: parseInt(hex.slice(5, 7), 16) / 255,
  });
  const first = rgbToOklch(parse(firstHex));
  const second = rgbToOklch(parse(secondHex));
  const firstHue = (first.h * Math.PI) / 180;
  const secondHue = (second.h * Math.PI) / 180;
  const firstA = first.c * Math.cos(firstHue);
  const firstB = first.c * Math.sin(firstHue);
  const secondA = second.c * Math.cos(secondHue);
  const secondB = second.c * Math.sin(secondHue);
  return Math.sqrt(
    (first.l - second.l) ** 2 + (firstA - secondA) ** 2 + (firstB - secondB) ** 2,
  );
}

function suggestedName(hex: string): string {
  const { l, c, h } = rgbToOklch({
    r: parseInt(hex.slice(1, 3), 16) / 255,
    g: parseInt(hex.slice(3, 5), 16) / 255,
    b: parseInt(hex.slice(5, 7), 16) / 255,
  });
  if (c < 0.035) return l > 0.85 ? 'neutral/light' : l < 0.3 ? 'neutral/dark' : 'neutral/mid';
  const family =
    h < 20 || h >= 345 ? 'red' :
      h < 55 ? 'orange' :
        h < 105 ? 'yellow' :
          h < 165 ? 'green' :
            h < 205 ? 'teal' :
              h < 255 ? 'blue' :
                h < 300 ? 'purple' : 'pink';
  const tone = l > 0.82 ? 'light' : l < 0.38 ? 'dark' : 'base';
  return `${family}/${tone}`;
}

function isSceneNode(node: BaseNode): node is SceneNode {
  return 'visible' in node;
}

export function scanCurrentPageColors(): PageColorAudit {
  const exact = new Map<string, ExactColorUsage>();
  let scannedNodes = 0;
  let paintedLayers = 0;
  let hardcodedPaintUsages = 0;
  let variableBoundPaints = 0;
  let translucentPaints = 0;

  const visit = (node: BaseNode): void => {
    if (isSceneNode(node)) {
      scannedNodes += 1;
      let layerHasPaint = false;
      for (const property of ['fills', 'strokes'] as const) {
        if (!(property in node)) continue;
        const paints = (node as unknown as Record<string, unknown>)[property];
        if (!Array.isArray(paints)) continue;
        for (const paint of paints as Paint[]) {
          if (paint.type !== 'SOLID' || paint.visible === false) continue;
          layerHasPaint = true;
          if (paint.boundVariables?.color) {
            variableBoundPaints += 1;
            continue;
          }
          const opacity = paint.opacity ?? 1;
          if (opacity < 0.999) translucentPaints += 1;
          const hex = rgbToHex(paint.color);
          const usage = exact.get(hex) ?? {
            hex,
            nodes: new Set<string>(),
            fillCount: 0,
            strokeCount: 0,
          };
          usage.nodes.add(node.id);
          if (property === 'fills') usage.fillCount += 1;
          else usage.strokeCount += 1;
          exact.set(hex, usage);
          hardcodedPaintUsages += 1;
        }
      }
      if (layerHasPaint) paintedLayers += 1;
    }
    if ('children' in node) {
      for (const child of node.children) visit(child);
    }
  };

  for (const child of figma.currentPage.children) visit(child);

  const sorted = [...exact.values()].sort(
    (first, second) =>
      second.fillCount + second.strokeCount - (first.fillCount + first.strokeCount),
  );
  const clusters: ExactColorUsage[][] = [];
  for (const usage of sorted) {
    const cluster = clusters.find((candidate) => colorDistance(candidate[0].hex, usage.hex) <= 0.025);
    if (cluster) cluster.push(usage);
    else clusters.push([usage]);
  }

  const groups: AuditColorGroup[] = clusters.map((cluster, index) => {
    const representative = cluster[0];
    const nodes = new Set(cluster.flatMap((usage) => [...usage.nodes]));
    return {
      id: `color-${index + 1}`,
      hex: representative.hex,
      occurrences: cluster.reduce(
        (total, usage) => total + usage.fillCount + usage.strokeCount,
        0,
      ),
      exactColors: cluster.map((usage) => usage.hex),
      nodeIds: [...nodes],
      fillCount: cluster.reduce((total, usage) => total + usage.fillCount, 0),
      strokeCount: cluster.reduce((total, usage) => total + usage.strokeCount, 0),
      suggestedName: suggestedName(representative.hex),
    };
  });

  return {
    pageName: figma.currentPage.name,
    scannedNodes,
    paintedLayers,
    hardcodedPaintUsages,
    variableBoundPaints,
    translucentPaints,
    uniqueHardcodedColors: exact.size,
    groups,
  };
}

export async function selectAuditNodes(nodeIds: string[]): Promise<number> {
  const nodes: SceneNode[] = [];
  for (const nodeId of nodeIds.slice(0, 100)) {
    const node = await figma.getNodeByIdAsync(nodeId);
    if (node && isSceneNode(node) && node.parent) nodes.push(node);
  }
  figma.currentPage.selection = nodes;
  if (nodes.length) figma.viewport.scrollAndZoomIntoView(nodes);
  return nodes.length;
}

function validTokenName(name: string): boolean {
  return /^[a-z0-9][a-z0-9/_-]*$/i.test(name) && !name.includes('//');
}

export async function previewAuditMigration(
  proposals: AuditMigrationProposal[],
): Promise<AuditMigrationPreviewItem[]> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const primitives = collections.find(
    (collection) =>
      collectionNames(COLOR_PRIMITIVES_COLLECTION, [LEGACY_COLOR_PRIMITIVES_COLLECTION]).includes(collection.name),
  );
  const existing = new Map<string, Variable>();
  if (primitives) {
    for (const variableId of primitives.variableIds) {
      const variable = await figma.variables.getVariableByIdAsync(variableId);
      if (variable) existing.set(primitiveColorKey(variable.name), variable);
    }
  }

  const seen = new Set<string>();
  return proposals.map((proposal) => {
    const normalizedName = proposal.name.trim();
    const current = existing.get(normalizedName);
    const duplicate = seen.has(normalizedName);
    seen.add(normalizedName);
    const status =
      !validTokenName(normalizedName) || duplicate || (current && current.resolvedType !== 'COLOR')
        ? 'Conflict'
        : current
          ? 'Reuse'
          : 'Create';
    return {
      ...proposal,
      name: normalizedName,
      status,
      affectedLayers: new Set(proposal.nodeIds).size,
    };
  });
}

function bindPaintsOnNode(
  node: SceneNode,
  property: 'fills' | 'strokes',
  exactColors: Set<string>,
  variable: Variable,
): number {
  const paintValue = (node as unknown as Record<string, unknown>)[property];
  if (!Array.isArray(paintValue)) return 0;
  let bindings = 0;
  const next = (paintValue as Paint[]).map((paint) => {
    if (
      paint.type !== 'SOLID' ||
      paint.visible === false ||
      paint.boundVariables?.color ||
      !exactColors.has(rgbToHex(paint.color))
    ) {
      return paint;
    }
    bindings += 1;
    return figma.variables.setBoundVariableForPaint(paint, 'color', variable);
  });
  if (bindings) {
    (node as unknown as Record<'fills' | 'strokes', Paint[]>)[property] = next;
  }
  return bindings;
}

export async function applyAuditMigration(
  proposals: AuditMigrationProposal[],
): Promise<AuditMigrationResult> {
  const preview = await previewAuditMigration(proposals);
  if (preview.some((item) => item.status === 'Conflict')) {
    throw new Error('Resolve migration naming conflicts before applying changes');
  }

  const context = await prepareReconciliationContext();
  const { collection, modeIds } = getOrCreateCollection(
    context,
    COLOR_PRIMITIVES_COLLECTION,
    ['Value'],
    [LEGACY_COLOR_PRIMITIVES_COLLECTION],
  );
  let variablesCreated = 0;
  let variablesReused = 0;
  const updatedNodeIds = new Set<string>();
  let paintBindings = 0;

  for (const proposal of preview) {
    if (proposal.status === 'Create') variablesCreated += 1;
    else variablesReused += 1;
    const variable = getOrCreatePrimitiveColor(context, collection, proposal.name);
    setColorValue(variable, modeIds.Value, proposal.hex);
    configureVariable(
      variable,
      {
        usage: 'Imported primitive discovered by Current Page Audit',
        example: `${proposal.affectedLayers} audited layer${proposal.affectedLayers === 1 ? '' : 's'}`,
        do: 'Alias this primitive through semantic tokens',
        dont: 'Use directly in product components when a semantic token is available',
        category: 'primitive',
      },
      PRIMITIVE_COLOR_SCOPES,
      `color/${proposal.name}`,
    );

    const exactColors = new Set(proposal.exactColors);
    for (const nodeId of proposal.nodeIds) {
      const node = await figma.getNodeByIdAsync(nodeId);
      if (!node || !isSceneNode(node)) continue;
      const nodeBindings =
        bindPaintsOnNode(node, 'fills', exactColors, variable) +
        bindPaintsOnNode(node, 'strokes', exactColors, variable);
      if (nodeBindings) updatedNodeIds.add(node.id);
      paintBindings += nodeBindings;
    }
  }

  return {
    variablesCreated,
    variablesReused,
    layersUpdated: updatedNodeIds.size,
    paintBindings,
  };
}

function paintUsageForNode(
  node: SceneNode,
  variableId: string,
): { text: number; fill: number; stroke: number } {
  let text = 0;
  let fill = 0;
  let stroke = 0;
  for (const property of ['fills', 'strokes'] as const) {
    const value = (node as unknown as Record<string, unknown>)[property];
    if (!Array.isArray(value)) continue;
    const visibleSolids = (value as Paint[]).filter(
      (paint) =>
        paint.type === 'SOLID' &&
        paint.visible !== false &&
        paint.boundVariables?.color?.id === variableId,
    ).length;
    if (property === 'strokes') stroke += visibleSolids;
    else if (node.type === 'TEXT') text += visibleSolids;
    else fill += visibleSolids;
  }
  return { text, fill, stroke };
}

export async function suggestSemanticRoles(
  proposals: AuditMigrationProposal[],
): Promise<{ suggestions: SemanticRoleSuggestion[]; roles: string[] }> {
  const usedRoles = new Set<string>();
  const suggestions: SemanticRoleSuggestion[] = [];
  const environment = await semanticEnvironment();
  const choose = (candidates: string[]): string => {
    const available = candidates.find((candidate) => !usedRoles.has(candidate)) ?? candidates[0];
    usedRoles.add(available);
    return available;
  };

  for (const proposal of proposals) {
    const primitive = environment.primitives.get(proposal.name);
    if (!primitive) continue;
    let textUses = 0;
    let fillUses = 0;
    let strokeUses = 0;
    for (const nodeId of proposal.nodeIds) {
      const node = await figma.getNodeByIdAsync(nodeId);
      if (!node || !isSceneNode(node)) continue;
      const usage = paintUsageForNode(node, primitive.id);
      textUses += usage.text;
      fillUses += usage.fill;
      strokeUses += usage.stroke;
    }

    const rgb: RGB = {
      r: parseInt(proposal.hex.slice(1, 3), 16) / 255,
      g: parseInt(proposal.hex.slice(3, 5), 16) / 255,
      b: parseInt(proposal.hex.slice(5, 7), 16) / 255,
    };
    const color = rgbToOklch(rgb);
    let candidates: string[];
    let evidence: string;
    if (textUses >= Math.max(fillUses, strokeUses) && textUses > 0) {
      candidates = ['text/primary', 'text/secondary', 'text/tertiary', 'text/link', 'text/disabled'];
      evidence = `Suggested from ${textUses} text fill use${textUses === 1 ? '' : 's'}`;
    } else if (strokeUses > fillUses) {
      candidates = ['border/default', 'border/subtle', 'border/strong', 'border/focus'];
      evidence = `Suggested from ${strokeUses} stroke use${strokeUses === 1 ? '' : 's'}`;
    } else if (color.c > 0.08) {
      const statusRole =
        color.h < 45 || color.h >= 345
          ? 'status/error/default'
          : color.h < 115
            ? 'status/warning/default'
            : color.h < 175
              ? 'status/success/default'
              : color.h >= 210 && color.h < 270
                ? 'status/info/default'
                : 'action/secondary/default';
      candidates = ['action/primary/default', 'action/secondary/default', statusRole];
      evidence = `Suggested from ${fillUses} chromatic fill use${fillUses === 1 ? '' : 's'}`;
    } else if (color.l > 0.8) {
      candidates = ['background/default', 'surface/default', 'surface/subtle', 'background/subtle', 'surface/raised'];
      evidence = `Suggested from ${fillUses} light neutral fill use${fillUses === 1 ? '' : 's'}`;
    } else if (color.l < 0.3) {
      candidates = ['background/inverse', 'text/primary', 'border/strong'];
      evidence = `Suggested from ${fillUses} dark neutral fill use${fillUses === 1 ? '' : 's'}`;
    } else {
      candidates = ['surface/default', 'background/muted', 'border/default'];
      evidence = `Suggested from ${fillUses} neutral fill use${fillUses === 1 ? '' : 's'}`;
    }

    suggestions.push({
      primitiveName: proposal.name,
      primitiveHex: proposal.hex,
      nodeIds: proposal.nodeIds,
      suggestedRole: choose(candidates),
      evidence,
      textUses,
      fillUses,
      strokeUses,
    });
  }

  return { suggestions, roles: SEMANTIC_COLORS.map((token) => token.name) };
}

function roleAllowsPaint(node: SceneNode, property: 'fills' | 'strokes', role: string): boolean {
  if (role.startsWith('text/')) return node.type === 'TEXT' && property === 'fills';
  if (role.startsWith('border/')) return property === 'strokes';
  return node.type !== 'TEXT' && property === 'fills';
}

async function semanticEnvironment(): Promise<{
  primitiveCollection?: VariableCollection;
  semanticCollection?: VariableCollection;
  primitives: Map<string, Variable>;
  semantics: Map<string, Variable>;
}> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const primitiveCollection = collections.find(
    (collection) =>
      collectionNames(COLOR_PRIMITIVES_COLLECTION, [LEGACY_COLOR_PRIMITIVES_COLLECTION]).includes(collection.name),
  );
  const semanticCollection = collections.find(
    (collection) =>
      collectionNames(COLOR_TOKENS_COLLECTION, [LEGACY_COLOR_TOKENS_COLLECTION]).includes(collection.name),
  );
  const read = async (collection?: VariableCollection, primitive = false): Promise<Map<string, Variable>> => {
    const variables = new Map<string, Variable>();
    if (!collection) return variables;
    for (const id of collection.variableIds) {
      const variable = await figma.variables.getVariableByIdAsync(id);
      if (variable) variables.set(primitive ? primitiveColorKey(variable.name) : variable.name, variable);
    }
    return variables;
  };
  return {
    primitiveCollection,
    semanticCollection,
    primitives: await read(primitiveCollection, true),
    semantics: await read(semanticCollection),
  };
}

export async function previewSemanticMigration(
  proposals: SemanticMigrationProposal[],
): Promise<SemanticMigrationPreviewItem[]> {
  const environment = await semanticEnvironment();
  const validRoles = new Set(SEMANTIC_COLORS.map((token) => token.name));
  const seen = new Set<string>();
  const reservedFixes = new Set<string>();
  const items: SemanticMigrationPreviewItem[] = [];

  for (const proposal of proposals) {
    if (!proposal.semanticName) {
      items.push({ ...proposal, status: 'Skip', affectedLayers: 0 });
      continue;
    }
    const primitive = environment.primitives.get(proposal.primitiveName);
    const semantic = environment.semantics.get(proposal.semanticName);
    const duplicate = seen.has(proposal.semanticName);
    const invalidRole = !validRoles.has(proposal.semanticName);
    const incompatibleType = Boolean(semantic && semantic.resolvedType !== 'COLOR');
    const conflict = !primitive || invalidRole || duplicate || incompatibleType;
    const conflictReason = !primitive
      ? `Primitive variable not found: ${proposal.primitiveName}`
      : invalidRole
        ? `Unknown semantic role: ${proposal.semanticName}`
        : duplicate
          ? `${proposal.semanticName} is assigned more than once`
          : incompatibleType
            ? `${proposal.semanticName} exists but is not a color variable`
            : undefined;
    const roleGroup = proposal.semanticName.split('/')[0];
    const suggestedSemanticName = conflict
      ? SEMANTIC_COLORS
          .map((token) => token.name)
          .filter((name) => name.startsWith(`${roleGroup}/`))
          .find((name) => {
            const existing = environment.semantics.get(name);
            return (
              !seen.has(name) &&
              !reservedFixes.has(name) &&
              (!existing || existing.resolvedType === 'COLOR')
            );
          })
      : undefined;
    if (suggestedSemanticName) reservedFixes.add(suggestedSemanticName);
    seen.add(proposal.semanticName);
    let affectedLayers = 0;
    if (!conflict && primitive) {
      for (const nodeId of proposal.nodeIds) {
        const node = await figma.getNodeByIdAsync(nodeId);
        if (!node || !isSceneNode(node)) continue;
        const eligible = (['fills', 'strokes'] as const).some((property) => {
          if (!roleAllowsPaint(node, property, proposal.semanticName)) return false;
          const value = (node as unknown as Record<string, unknown>)[property];
          return Array.isArray(value) && (value as Paint[]).some(
            (paint) => paint.type === 'SOLID' && paint.boundVariables?.color?.id === primitive.id,
          );
        });
        if (eligible) affectedLayers += 1;
      }
    }
    items.push({
      ...proposal,
      status: conflict ? 'Conflict' : semantic ? 'Update' : 'Create',
      affectedLayers,
      conflictReason,
      suggestedSemanticName,
    });
  }
  return items;
}

export async function applySemanticMigration(
  proposals: SemanticMigrationProposal[],
): Promise<SemanticMigrationResult> {
  const preview = await previewSemanticMigration(proposals);
  if (preview.some((item) => item.status === 'Conflict')) {
    throw new Error('Resolve semantic mapping conflicts before applying changes');
  }
  const context = await prepareReconciliationContext();
  const { collection, modeIds } = getOrCreateCollection(
    context,
    COLOR_TOKENS_COLLECTION,
    ['Light', 'Dark'],
    [LEGACY_COLOR_TOKENS_COLLECTION],
  );
  const primitiveVariables = collectionNames(COLOR_PRIMITIVES_COLLECTION, [LEGACY_COLOR_PRIMITIVES_COLLECTION])
    .map(name => context.variables.get(name)).find(Boolean);
  if (!primitiveVariables) throw new Error('Color Primitives collection was not found');
  let variablesCreated = 0;
  let variablesUpdated = 0;
  let paintBindings = 0;
  const updatedNodes = new Set<string>();

  for (const proposal of preview) {
    if (proposal.status === 'Skip') continue;
    const primitive = primitiveVariables.get(`color/${primitiveColorKey(proposal.primitiveName)}`) ?? primitiveVariables.get(proposal.primitiveName);
    if (!primitive) throw new Error(`Primitive variable not found: ${proposal.primitiveName}`);
    const semantic = getOrCreateVariable(context, collection, proposal.semanticName, 'COLOR');
    if (proposal.status === 'Create') variablesCreated += 1;
    else variablesUpdated += 1;
    const alias = figma.variables.createVariableAlias(primitive);
    semantic.setValueForMode(modeIds.Light, alias);
    semantic.setValueForMode(modeIds.Dark, alias);
    const definition = SEMANTIC_COLORS.find((token) => token.name === proposal.semanticName);
    if (definition) {
      configureVariable(
        semantic,
        definition.meta,
        definition.meta.scopes,
        `color/${definition.name}`,
      );
    }

    for (const nodeId of proposal.nodeIds) {
      const node = await figma.getNodeByIdAsync(nodeId);
      if (!node || !isSceneNode(node)) continue;
      for (const property of ['fills', 'strokes'] as const) {
        if (!roleAllowsPaint(node, property, proposal.semanticName)) continue;
        const paintValue = (node as unknown as Record<string, unknown>)[property];
        if (!Array.isArray(paintValue)) continue;
        let changed = 0;
        const next = (paintValue as Paint[]).map((paint) => {
          if (paint.type !== 'SOLID' || paint.boundVariables?.color?.id !== primitive.id) return paint;
          changed += 1;
          return figma.variables.setBoundVariableForPaint(paint, 'color', semantic);
        });
        if (changed) {
          (node as unknown as Record<'fills' | 'strokes', Paint[]>)[property] = next;
          updatedNodes.add(node.id);
          paintBindings += changed;
        }
      }
    }
  }

  return {
    variablesCreated,
    variablesUpdated,
    layersUpdated: updatedNodes.size,
    paintBindings,
  };
}
