declare const __DD_REVIEW_PILOT__: boolean;

// Keep the registered Community token schema stable while the pilot is evaluated.
export const stateLabelsEnabled = typeof __DD_REVIEW_PILOT__ !== 'undefined' && __DD_REVIEW_PILOT__;

export const actionStatePairs: [string, string, string][] = stateLabelsEnabled
  ? ['primary', 'secondary', 'tertiary'].flatMap(family =>
    ['hover', 'active'].map((state): [string, string, string] => [
      family[0].toUpperCase() + family.slice(1) + ' action · ' + (state === 'active' ? 'pressed' : state),
      'action/' + family + '/on-' + state,
      'action/' + family + '/' + state,
    ]))
  : [];

// Reusing older files must not require a foundation rewrite.
export const legacyStateLabels = new Map(actionStatePairs.map(([, name]) =>
  [name, name.replace(/on-(hover|active)$/, 'on-primary')]));
