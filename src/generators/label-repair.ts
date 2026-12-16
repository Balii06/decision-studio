import { actionStatePairs, legacyStateLabels } from '../tokens/action-states';
import { SEMANTIC_COLORS } from '../tokens/semantic-colors';
import { contrastRatio } from '../tokens/semantic-mappings';
import { configureVariable, getOrCreateVariable } from '../utils/variables';
import type { ReconciliationContext } from '../utils/variables';
import type { SemanticResult } from './semantic';
import type { LabelRepair } from '../types';
import { rgbToHex } from '../color/oklch';

export function planLabelRepairs(semantics: SemanticResult): LabelRepair[] {
  const changes: LabelRepair[] = [];
  for (const [label, name, background] of actionStatePairs) {
    const [, family, state] = background.split('/');
    const component = 'accessible/button/' + family + '/';
    const suffix = state === 'active' ? 'pressed' : state;
    const pairs = [
      [name, background, label],
      [component + 'content/' + suffix, component + 'container/' + suffix, label + ' (component)'],
    ];
    for (const [target, fill, title] of pairs) {
      for (const mode of ['Light', 'Dark'] as const) {
        const colors = mode === 'Light' ? semantics.lightColors : semantics.darkColors;
        const ink = colors.get(target);
        const surface = colors.get(fill);
        if (!ink || !surface) continue;
        const bg = rgbToHex(surface);
        const before = contrastRatio(rgbToHex(ink), bg);
        if (before >= 4.5) continue;
        const white = contrastRatio('#FFFFFF', bg);
        const black = contrastRatio('#000000', bg);
        changes.push({
          name: target, label: title, mode, create: semantics.variables.get(target)?.name !== target,
          before: Math.floor(before * 100) / 100, after: Math.floor(Math.max(white, black) * 100) / 100,
          color: white > black ? 'White' : 'Black',
        });
      }
    }
  }
  return changes;
}

// The caller supplies a fresh read, never a list of variable names from the UI.
export function applyLabelRepairs(context: ReconciliationContext, existing: {
  semantics: SemanticResult; revision: string;
}, approvedRevision: string | undefined): number {
  if (!approvedRevision || existing.revision !== approvedRevision) {
    throw new Error('The file changed. Preview again before repairing labels.');
  }
  const { semantics } = existing;
  const changes = planLabelRepairs(semantics);
  const undo: (() => void)[] = [];
  try {
    for (const name of new Set(changes.map(change => change.name))) {
      const rows = changes.filter(change => change.name === name);
      const original = semantics.variables.get(name)!;
      const create = rows[0].create;
      if (create && original.name !== legacyStateLabels.get(name)) throw new Error('Unexpected label source. Preview again.');
      const variable = create ? getOrCreateVariable(context, semantics.collection, name, 'COLOR') : original;
      if (create) {
        undo.push(() => { variable.remove(); context.variables.get(semantics.collection.name)?.delete(name); });
        const definition = SEMANTIC_COLORS.find(token => token.name === name)!;
        configureVariable(variable, definition.meta, definition.meta.scopes, 'color/' + name);
      }
      for (const mode of ['Light','Dark'] as const) {
        const row = rows.find(change => change.mode === mode);
        const id = semantics.modeIds[mode];
        if (!row) {
          if (create) variable.setValueForMode(id, figma.variables.createVariableAlias(original));
          continue;
        }
        if (!create) {
          const previous = variable.valuesByMode[id];
          undo.push(() => variable.setValueForMode(id, previous));
        }
        const channel = row.color === 'White' ? 1 : 0;
        variable.setValueForMode(id, { r: channel, g: channel, b: channel });
      }
    }
  } catch (error) {
    let incomplete = false;
    for (const rollback of undo.reverse()) {
      try { rollback(); } catch { incomplete = true; }
    }
    if (incomplete) throw new Error('Some edits could not be restored. Check Figma Variables before continuing.');
    throw error;
  }
  return changes.length;
}
