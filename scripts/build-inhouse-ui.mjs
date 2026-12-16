import { readFile } from 'node:fs/promises';

// Shared UI for development and Community. Licensing is controlled by code.ts.
export async function buildInhouseUi(ui, { iconCatalog = false, reviewPilot = false } = {}) {
  ui = ui.replace(/\r\n/g, '\n');
  const asset = (name) => readFile(new URL(`../inhouse/${name}`, import.meta.url), 'utf8');
  const [css, markup, script] = await Promise.all([asset('ui.css'), asset('panels.html'), asset('ui.js')]);
  const font = await readFile(new URL('../inhouse/fonts/Manrope.ttf', import.meta.url));
  const license = await asset('fonts/OFL.txt');
  const replace = (before, after) => {
    if (!ui.includes(before)) throw new Error(`In-house UI integration point missing: ${before}`);
    ui = ui.replace(before, after);
  };
  replace('</style>', `/* Bundled Manrope license:\n${license}\n*/\n@font-face { font-family: 'DD Manrope'; src: url(data:font/ttf;base64,${font.toString('base64')}) format('truetype'); font-weight: 200 800; font-style: normal; font-display: swap; }\n${css}\n</style>`);
  replace('<section class="panel creation-panel"', `${markup}\n<section class="panel creation-panel"`);
  replace('renderPreview();', 'renderPreview();\n          renderInhouseReview();');
  ui = ui.replaceAll('iconPageId: currentIconPageId,', "iconPageId: currentIconPageId, iconStyle: document.getElementById('inhouse-icon-style').value, iconOverrides: ihIconOverrides,");
  replace("plansBtn.classList.toggle('is-pro', isPro);", "plansBtn.classList.toggle('is-pro', isPro);\n        renderInhouseUpgrade(isPro);");
  replace("generatorTitle.textContent = isProGenerator ? 'Build your complete design system' : 'Build your free foundation';", "generatorTitle.textContent = 'Create your design system';\n        generateBtn.textContent = 'Preview & review';");
  replace('workflowApplied = true;\n          updateWorkflow();', 'workflowApplied = true;\n          updateWorkflow();\n          showInhouseComplete(message.result);');
  // Source files may have Windows line endings.
  const styleRules = (await readFile(new URL('../src/visual-style-values.js', import.meta.url), 'utf8')).replace('export function', 'function');
  if (iconCatalog) {
    replace("Review the proposed changes before Apply.';", "Review the proposed changes before Apply.';\n        renderInhouseSetup();");
    replace('Select the Figma page containing the icon components Decision Studio should reuse.', 'Choose the icon library for your generated components.');
    replace('Icon library page\n', 'Icon library\n');
    replace('<option value="">No local icon page found</option>', '<option value="">Choose an icon library</option>');
    replace("      parent.postMessage({ pluginMessage: { type: 'request-icon-pages' } }, '*');\n", '');
  }
  let pilotScript = '';
  if (reviewPilot) {
    const [pilotCss, script] = await Promise.all([asset('review-pilot.css'), asset('review-pilot.js')]);
    replace('</style>', `${pilotCss}\n</style>`);
    replace("errorBox.textContent = message.message;\n          errorBox.classList.add('visible');",
      "showPilotFailure(message);");
    replace('updateCreationProgress(message.percent, message.label, message.detail);',
      'updateCreationProgress(message.percent, message.label, message.detail, message.step);');
    const previewStyles = await Promise.all(['pilot-dashboard.css', 'pilot-playground.css', 'pilot-comparison.css'].map(asset));
    const dashboard = (await asset('pilot-dashboard.js'))
      .replace('/* DASHBOARD_STYLES */', previewStyles.join('\n'))
      .replace('/* COMPONENT_PLAYGROUND */', await asset('pilot-playground.js'))
      .replace('/* THEME_COMPARISON */', await asset('pilot-comparison.js'));
    pilotScript = script + '\n' + dashboard + '\n' + await asset('pilot-health.js');
  }
  replace('</script>', `const ihUseIconCatalog = ${iconCatalog};\n${styleRules}\n${script}\n${pilotScript}</script>`);
  if (reviewPilot) replace("activateTab('complete');", "renderPilotResult(output, needsReview);\n  activateTab('complete');");
  return ui;
}
