// Runs in the same UI scope as the base generator, only in development builds.
const ihById = (id) => document.getElementById(id);
const ihReview = ihById('panel-review');
const ihSummary = document.createElement('div');
ihSummary.className = 'ih-review-summary';
ihSummary.innerHTML = '<div class="ih-stats"></div><div class="ih-review-status"><strong></strong><p role="status"></p></div>';
const ihReviewHero = ihById('review-title').closest('.review-section');
ihReviewHero.classList.add('ih-review-hero');
ihReviewHero.appendChild(ihSummary);

const ihPreview = document.createElement('section');
ihPreview.className = 'ih-preview';
ihPreview.setAttribute('aria-label', 'Design system visual preview');
ihPreview.innerHTML = `
  <div class="ih-preview-heading"><strong>Your colors in context</strong><select aria-label="Preview color mode" id="inhouse-preview-mode"><option value="light">Light</option><option value="dark">Dark</option></select></div>
  <div class="ih-sample"><div class="ih-sample-card">
    <h3>New project</h3><p>Set up a workspace for your team.</p>
    <span class="ih-sample-label">Project name</span><div class="ih-sample-input">Brand workspace</div>
    <span class="ih-sample-button">Create project</span><div class="ih-sample-status">✓ All changes saved</div>
  </div></div><p class="ih-caption">This example uses your semantic colors. Component layout and fonts can differ on the Figma canvas.</p>`;
ihPreview.querySelector('#inhouse-preview-mode').addEventListener('change', renderInhouseSample);

// Keep important changes visible and tuck reference material out of the way.
function ihCollapse(section, label) {
  const details = document.createElement('details');
  details.className = 'ih-details';
  const summary = document.createElement('summary');
  summary.textContent = label;
  details.append(summary);
  section.before(details);
  details.append(section);
  return details;
}
const ihPaletteDetails = ihCollapse(paletteList.closest('.review-section'), 'Color scales');
paletteList.previousElementSibling.hidden = true;
const ihMappingDetails = ihCollapse(mappingList.closest('.review-section'), 'Advanced · semantic mappings');
ihMappingDetails.querySelector('h2').hidden = true;
mappingSearch.setAttribute('aria-label', 'Filter semantic tokens');
const ihImpactSection = impactList.closest('.review-section');
const ihContrastSection = contrastList.closest('.review-section');
ihImpactSection.after(ihContrastSection);
const ihPassing = document.createElement('details');
ihPassing.className = 'ih-details';
ihPassing.innerHTML = '<summary>Passing checks</summary><div class="contrast-list"></div>';
contrastList.after(ihPassing);
const ihSwatchValue = document.createElement('p');
ihSwatchValue.className = 'ih-swatch-value';
ihSwatchValue.setAttribute('role', 'status');
paletteList.after(ihSwatchValue);

function ihStats(container, entries) {
  container.replaceChildren();
  entries.forEach(([value, label]) => {
    const item = document.createElement('div');
    item.className = 'ih-stat';
    const count = document.createElement('strong');
    count.textContent = Number(value || 0).toLocaleString();
    const caption = document.createElement('span');
    caption.textContent = label;
    item.append(count, caption);
    container.append(item);
  });
}

function renderInhouseSample() {
  if (!currentPreview) return;
  const modeControl = ihById('inhouse-preview-mode');
  modeControl.querySelector('[value="dark"]').disabled = currentGeneratorTier !== 'pro';
  if (currentGeneratorTier !== 'pro') modeControl.value = 'light';
  const mode = modeControl.value;
  const mappings = new Map(currentPreview.mappings.map((mapping) => [mapping.name, mapping]));
  const color = (name, fallback) => {
    const value = mappings.get(name)?.[`${mode}Hex`];
    return /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  };
  const dark = mode === 'dark';
  const sample = ihPreview.querySelector('.ih-sample');
  const values = {
    page: color('background/default', dark ? '#111111' : '#ffffff'),
    surface: color('surface/default', dark ? '#222222' : '#ffffff'),
    text: color('text/primary', dark ? '#ffffff' : '#111111'),
    muted: color('text/secondary', dark ? '#cccccc' : '#555555'),
    border: color('border/default', dark ? '#555555' : '#cccccc'),
    action: color('action/primary/default', '#6366f1'),
    'on-action': color('action/primary/on-primary', '#ffffff'),
    'success-bg': color('status/success/subtle', dark ? '#123322' : '#e8f5ec'),
    success: color('status/success/text', dark ? '#9ae6b4' : '#176332'),
  };
  Object.entries(values).forEach(([name, value]) => sample.style.setProperty(`--sample-${name}`, value));
  // Family names are quoted as CSS strings; no raw HTML interpolation.
  sample.style.fontFamily = `${JSON.stringify(currentFonts.body)}, system-ui, sans-serif`;
  sample.querySelector('h3').style.fontFamily = `${JSON.stringify(currentFonts.display)}, system-ui, sans-serif`;
}

function renderInhouseReview() {
  if (!currentPreview) return;
  renderInhouseGenerationScope();
  const collections = currentPreview.collections.filter((collection) => currentGeneratorTier === 'pro' || !collection.name.includes('Component Tokens'));
  const total = (key) => collections.reduce((sum, collection) => sum + (collection[key] || 0), 0);
  const failed = currentPreview.contrast.filter((check) => !check.lightPass || (currentGeneratorTier === 'pro' && !check.darkPass));
  const conflicts = total('conflicts');
  ihStats(ihSummary.querySelector('.ih-stats'), [[total('added'), 'Variables to add'], [total('updated'), 'Variables to update'], [failed.length, 'Contrast pairs to review']]);
  ihSummary.querySelector('.ih-stats').hidden = Boolean(currentPreview.foundationReuse);
  const status = ihSummary.querySelector('.ih-review-status');
  status.dataset.state = conflicts ? 'blocked' : failed.length ? 'review' : 'ready';
  status.querySelector('strong').textContent = conflicts ? 'Resolve before generating'
    : failed.length ? 'Contrast needs review' : 'Ready for your review';
  ihSummary.querySelector('[role="status"]').textContent = currentPreview.foundationReuse
    ? failed.length ? `${failed.length} color pairs in your existing foundations need attention.` : 'Your current foundations will be reused.'
    : conflicts ? `${conflicts} type conflicts need attention before you can create this system. See affected collections below.`
    : failed.length ? 'Inspect the flagged pairs below and apply a fix where appropriate.'
    : 'All listed contrast pairs pass.';
  applyBtn.textContent = currentPreview.foundationReuse ? 'Generate selected modules' : total('updated') > 0 ? 'Update in Figma' : 'Generate in Figma';
  ihById('review-intro').textContent = currentPreview.foundationReuse
    ? 'Review the selected output and the checks below. Generating applies the selected modules to this file.'
    : 'Review what will change and address any issues below. Generating applies the changes to this file.';
  ihPassing.querySelector('div').replaceChildren();
  [...contrastList.children].forEach((row, index) => {
    const check = currentPreview.contrast[index];
    if (check?.lightPass && (currentGeneratorTier !== 'pro' || check.darkPass)) ihPassing.querySelector('div').append(row);
  });
  ihPassing.querySelector('summary').textContent = `Passing checks · ${ihPassing.querySelector('div').children.length}`;
  ihPassing.hidden = !ihPassing.querySelector('div').children.length;
  // Editing from a contrast check must also reveal the collapsed mapping section.
  ihReview.querySelectorAll('[data-edit-token]').forEach((button) => button.addEventListener('click', () => {
    ihMappingDetails.open = true;
    focusMapping(button.dataset.editToken);
  }));
  paletteList.querySelectorAll('.swatch').forEach((swatch) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ih-swatch';
    button.style.background = swatch.style.background;
    button.setAttribute('aria-label', swatch.title);
    button.title = swatch.title;
    const reveal = () => { ihSwatchValue.textContent = button.title; };
    button.addEventListener('focus', reveal);
    button.addEventListener('click', reveal);
    swatch.replaceWith(button);
  });
  renderInhouseSample();
  renderInhouseIconReport();
  if (ihUseIconCatalog) renderInhouseReviewBlocker(conflicts);
}

applyBtn.addEventListener('icon-preflight-updated', () => {
  renderInhouseIconReport();
  if (ihUseIconCatalog) {
    const conflicts = currentPreview.collections.reduce((sum, collection) => sum + collection.conflicts, 0);
    renderInhouseReviewBlocker(conflicts);
  }
});

function renderInhouseGenerationScope() {
  const reuse = Boolean(currentPreview.foundationReuse);
  const heading = ihImpactSection.querySelector('h2');
  heading.replaceChildren(ihIcon('layers'), document.createTextNode('What will change'));
  // Reuse is an informational mode, not an error. Keep real warnings intact
  // when the normal foundation preview renders instead.
  if (!reuse) {
    if (ihUseIconCatalog) {
      const labels = { Create: 'Will create', Update: 'Will update' };
      impactList.querySelectorAll('.status').forEach(status => {
        status.textContent = labels[status.textContent] ?? status.textContent;
      });
    }
    return;
  }
  reviewWarning.classList.remove('visible');
  reviewWarning.textContent = '';
  impactList.replaceChildren();
  const intro = document.createElement('p');
  intro.className = 'ih-scope-intro';
  intro.textContent = 'Use your existing design system';
  const description = document.createElement('p');
  description.textContent = 'Your saved Figma foundations are the source for this generation.';
  const details = document.createElement('dl'); details.className = 'ih-scope-list';
  const add = (title, copy) => {
    const group = document.createElement('div');
    const term = document.createElement('dt'); term.textContent = title;
    const definition = document.createElement('dd'); definition.textContent = copy;
    group.append(term, definition); details.append(group);
  };
  add('Will reuse', 'Existing colors, typography, radius, opacity, text styles, effect styles, and your manual edits.');
  add('Will create or update', moduleLibrary.checked
    ? 'Component tokens, spacing tokens, and the component library using your existing foundations.'
    : 'Component tokens that reference your existing foundations.');
  add('What this preview checks', moduleLibrary.checked
    ? 'Selected color-contrast pairs and icon matches. Component checks run after generation; the results will identify anything that needs review.'
    : 'Selected color-contrast pairs. This is not a complete accessibility audit.');
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'secondary ih-scope-back';
  back.textContent = 'Change foundation settings';
  back.addEventListener('click', () => {
    backBtn.click();
    const control = document.getElementById('foundation-mode');
    control.scrollIntoView({ block: 'center' }); control.focus();
  });
  impactList.append(intro, description, details, back);
  renderComponentLibraryScope();
}

function showInhouseComplete(output) {
  const qa = output.componentLibraryQa;
  const needsReview = qa && (!qa.passed || qa.accessibilityBlockingIssues > 0 || qa.accessibilityWarnings > 0 || qa.detailedWarnings > 0);
  ihById('panel-complete').classList.toggle('ih-needs-review', Boolean(needsReview));
  ihById('panel-complete').querySelector('.ih-complete-mark').replaceChildren(ihIcon(needsReview ? 'help' : 'check'));
  ihById('inhouse-complete-title').textContent = needsReview ? 'System created · review needed' : 'Your system is ready';
  ihById('inhouse-complete-copy').textContent = output.foundationsReused
    ? 'Your selected modules now use the existing foundations.'
    : 'Your connected variables and styles are ready to use in Figma.';
  ihStats(ihById('inhouse-complete-stats'), [[output.semanticCount, 'semantic colors'], [output.textStyleCount, 'text styles'], [output.componentLibraryCount, 'component variants']]);
  ihById('inhouse-complete-qa').textContent = needsReview
    ? 'Some generated components need attention. Open generation details for the QA findings.'
    : output.componentLibraryCount > 0 && qa ? 'Requested component library checks passed.' : 'Component library QA was not run for this output.';
  ihById('inhouse-result-copy').replaceChildren(...[...result.childNodes].map((node) => node.cloneNode(true)));
  ihById('inhouse-result-details').open = Boolean(needsReview);
  ihFindingsPageName = output.componentLibraryPageName;
  renderInhouseFindings(qa);
  const actions = ihById('inhouse-page-actions');
  actions.replaceChildren();
  ihById('inhouse-page-status').textContent = '';
  [[output.startPageName, 'Open Start here'], [output.componentLibraryPageName, 'View components'], [output.referencePageName, 'Open reference page']].forEach(([pageName, label]) => {
    if (!pageName) return;
    const button = document.createElement('button');
    button.className = 'primary';
    button.textContent = label;
    button.addEventListener('click', () => {
      ihById('inhouse-page-status').textContent = 'Opening page…';
      parent.postMessage({ pluginMessage: { type: 'inhouse-open-generated-page', pageName } }, '*');
    });
    actions.append(button);
  });
  if (!actions.children.length) ihById('inhouse-page-status').textContent = 'Find your colors and styles in Figma’s Variables and Styles panels. This output does not include a reference or component page.';
  result.classList.remove('visible');
  activateTab('complete');
  ihById('inhouse-complete-title').focus();
}
ihById('inhouse-edit-settings').addEventListener('click', () => {
  workflowStep = 1;
  activateTab('generate');
  generatorTitle.focus();
});
window.addEventListener('message', (event) => {
  const message = event.data.pluginMessage;
  if (message?.type === 'inhouse-page-status') ihById('inhouse-page-status').textContent = message.message;
});

// Specific, accessible validation before the existing preview handler runs.
const ihColorFields = [[primaryPicker, primaryHex, 'Primary'], [secondaryPicker, secondaryHex, 'Secondary'], [tertiaryPicker, tertiaryHex, 'Tertiary']];
function ihNormalizeColor(value) {
  const short = value.trim().replace(/^#/, '');
  return /^[0-9a-f]{3}$/i.test(short) ? `#${[...short].map((character) => character.repeat(2)).join('').toUpperCase()}` : normalizeHex(value);
}
ihColorFields.forEach(([picker, field, name]) => {
  field.required = true;
  field.setAttribute('aria-required', 'true');
  picker.setAttribute('aria-label', `${name} color picker`);
  field.setAttribute('aria-label', `${name} hex color`);
  const error = document.createElement('span');
  error.id = `${field.id}-error`;
  error.className = 'ih-field-error';
  error.hidden = true;
  field.closest('label').append(error);
  field.setAttribute('aria-describedby', error.id);
  const validate = () => {
    const hex = ihNormalizeColor(field.value);
    field.setAttribute('aria-invalid', String(!hex));
    error.textContent = hex ? '' : `Enter a valid ${name.toLowerCase()} color, such as #6366F1 or #FFF.`;
    error.hidden = Boolean(hex);
    if (hex) { field.value = hex; picker.value = hex; }
    return Boolean(hex);
  };
  field.addEventListener('blur', validate);
  picker.addEventListener('input', validate);
  field.addEventListener('input', () => { field.removeAttribute('aria-invalid'); error.hidden = true; });
  field.ihValidate = validate;
});
generateBtn.addEventListener('click', (event) => {
  const invalid = ihColorFields.filter(([, field]) => !field.disabled && !field.ihValidate());
  const missingFont = [displayFont, bodyFont, monoFont].find((field) => !field.disabled && !field.value.trim());
  if (!invalid.length && !missingFont) return;
  event.stopImmediatePropagation();
  if (invalid.length) {
    const field = invalid[0][1];
    const details = field.closest('details');
    if (details) details.open = true;
    field.focus();
  }
  else {
    errorBox.textContent = 'Choose an available font for each typography role.';
    errorBox.classList.add('visible');
    const details = missingFont.closest('details');
    if (details) details.open = true;
    missingFont.focus();
  }
}, true);
generatorTitle.textContent = 'Create your design system';
generatorTitle.tabIndex = -1;
generateBtn.textContent = 'Preview & review';
document.querySelector('[data-tab="generate"]').textContent = '1 · Set up';
reviewTab.textContent = '2 · Preview & review';
ihById('back-btn').textContent = 'Back';
errorBox.setAttribute('role', 'alert');

// All brand colors are mandatory and remain visible in the original order.
primaryHex.closest('.config-section').querySelector('p').textContent = 'All three brand colors are required. They generate your color scales and a neutral palette.';
// All three font roles are mandatory and remain visible in the original order.
proTypographySection.querySelector('p').textContent = 'All three font roles are required. You can use the same family for headings and body text.';
[displayFont, bodyFont, monoFont].forEach((field) => {
  field.required = true;
  field.setAttribute('aria-required', 'true');
});
// Never let Review apply an earlier preview after settings have changed.
ihById('panel-generate').addEventListener('input', () => {
  currentPreview = null;
  reviewTab.disabled = true;
  applyBtn.disabled = true;
});

// Original line icons share a 24px grid and 1.7px stroke.
const ihIconPaths = {
  colors: '<circle cx="8" cy="8" r="4"/><circle cx="16" cy="8" r="4"/><circle cx="12" cy="15" r="4"/>',
  type: '<path d="M4 5h16M12 5v15M8 20h8M4 5v3M20 5v3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  icons: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><path d="M14 17.5h7m-3.5-3.5v7"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 17h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  shield: '<path d="m12 3 8 3v6c0 4-5 7-8 9-3-2-8-5-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
};
function ihIcon(name) {
  const span = document.createElement('span');
  span.className = 'ih-icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">${ihIconPaths[name]}</svg>`;
  return span;
}
[
  [primaryHex.closest('.config-section'), 'colors', '01'],
  [proTypographySection, 'type', '02'],
  [generationOptions, 'layers', '03'],
  [proIconsSection, 'icons', '04'],
].forEach(([section, icon, number]) => {
  const heading = section.querySelector('h3');
  heading.classList.add('ih-section-title');
  heading.prepend(ihIcon(icon));
  const step = document.createElement('span');
  step.className = 'ih-section-number';
  step.textContent = number;
  step.setAttribute('aria-hidden', 'true');
  heading.append(step);
});
document.querySelector('.brand-copy .subtitle').textContent = 'Your brand. A connected system.';
const ihEyebrow = document.createElement('span');
ihEyebrow.className = 'ih-eyebrow';
ihEyebrow.textContent = 'DESIGN SYSTEM STUDIO';
generatorTitle.before(ihEyebrow);
generatorTitle.nextElementSibling.textContent = 'Define your foundations. See them in context. Create with confidence.';
helpBtn.prepend(ihIcon('help'));
ihPreview.querySelector('.ih-preview-heading strong').prepend(ihIcon('layers'));
ihById('panel-complete').querySelector('.ih-complete-mark').replaceChildren(ihIcon('check'));
const ihFooter = document.createElement('div');
ihFooter.className = 'ih-setup-footer';
const ihFootnote = document.createElement('p');
ihFootnote.append(ihIcon('shield'), document.createTextNode('Preview makes no changes to your file.'));
ihFooter.append(ihFootnote, generateBtn);
ihById('panel-generate').append(ihFooter);
const ihSetupOutput = document.createElement('p');
const ihReuseSummary = document.createElement('p');
function renderInhouseSetup() {
  const pro = currentGeneratorTier === 'pro';
  const reuse = pro && foundationMode.value === 'reuse';
  ihById('inhouse-foundation-source').hidden = !pro;
  primaryHex.closest('.config-section').hidden = reuse;
  proTypographySection.hidden = reuse;
  ihReuseSummary.hidden = !reuse;
  foundationNote.hidden = reuse;
  foundationNote.textContent = 'This can update existing colors and styles. Review the proposed changes before generating.';
  const outputs = [reuse ? 'Existing foundations' : pro ? 'Color and typography foundations' : 'Light colors, typography, radius, opacity, and styles'];
  if (pro && moduleTokens.checked) outputs.push('component tokens');
  if (pro && moduleLibrary.checked) outputs.push('component library');
  if (pro && moduleLibrary.checked && projectType.value !== 'full') outputs.push(`${projectType.selectedOptions[0].textContent} preset`);
  ihSetupOutput.textContent = `Your output: ${outputs.join(' + ')}.`;
}
if (ihUseIconCatalog) {
  const source = document.createElement('div');
  source.id = 'inhouse-foundation-source';
  source.className = 'config-section ih-foundation-source';
  const label = foundationMode.closest('label');
  label.firstChild.textContent = 'Foundation source';
  foundationMode.options[0].textContent = 'Use existing Figma foundations';
  foundationMode.options[1].textContent = 'Create or update foundations';
  ihReuseSummary.textContent = 'Your existing Figma colors and styles will be reused. The preview checks that the selected output has the foundations it needs.';
  source.append(label, foundationNote, ihReuseSummary);
  primaryHex.closest('.config-section').before(source);
  ihSetupOutput.className = 'ih-setup-output';
  ihFooter.prepend(ihSetupOutput);
  const moduleHeading = generationOptions.querySelector('h3');
  [...moduleHeading.childNodes].find(node => node.nodeType === Node.TEXT_NODE).textContent = 'Component output';
  moduleHeading.nextElementSibling.textContent = 'Choose what to add to your foundations.';

  renderInhouseSetup();
}
// Pseudo-element icons survive button label updates from the base UI.
const ihArrowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ihIconPaths.arrow}</svg>`;
document.documentElement.style.setProperty('--ih-arrow', `url("data:image/svg+xml,${encodeURIComponent(ihArrowSvg)}")`);

// Header treatment preserves the existing help and licensing actions.
document.querySelector('header').classList.add('ih-studio-header');
document.querySelector('.brand-copy .subtitle').textContent = 'Design systems, considered.';
helpBtn.replaceChildren(ihIcon('help'));
helpBtn.setAttribute('aria-label', 'Open help');
helpBtn.title = 'Help & guidance';
ihIconPaths.spark = '<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z"/>';
function renderInhouseUpgrade(isPro) {
  plansBtn.replaceChildren();
  plansBtn.setAttribute('aria-label', isPro ? 'Pro active. Manage your plan' : 'Upgrade to Pro. $5 one-time purchase');
  plansBtn.title = isPro ? 'Manage your Pro plan' : 'Unlock Pro · $5 once';
  const icon = ihIcon(isPro ? 'check' : 'spark');
  icon.classList.add('ih-upgrade-icon');
  const label = document.createElement('span');
  label.className = 'ih-upgrade-label';
  label.textContent = isPro ? 'Pro active' : 'Upgrade';
  plansBtn.append(icon, label);
  if (!isPro) {
    const price = document.createElement('span');
    price.className = 'ih-upgrade-price';
    price.textContent = '$5';
    plansBtn.append(price);
  }
}
renderInhouseUpgrade(plansBtn.classList.contains('is-pro'));

// Carry the studio hierarchy through each active product screen.
function ihScreenLabel(target, text) {
  const label = document.createElement('span');
  label.className = 'ih-eyebrow';
  label.textContent = text;
  target.prepend(label);
}
ihScreenLabel(ihSummary, 'REVIEW YOUR FOUNDATION');
ihScreenLabel(ihById('panel-help').querySelector('.help-hero'), 'STUDIO GUIDE');
ihScreenLabel(ihById('panel-purchase').querySelector('.generator-hero'), 'DECISION STUDIO PRO');
ihScreenLabel(ihById('panel-complete').querySelector('.generator-hero'), 'READY FOR YOUR NEXT IDEA');
ihScreenLabel(ihById('panel-plans'), 'YOUR WORKSPACE');
ihScreenLabel(ihById('panel-creating').querySelector('.creation-card'), 'DECISION STUDIO');
[
  [ihImpactSection.querySelector('h2'), 'layers'],
  [contrastList.closest('.review-section').querySelector('h2'), 'shield'],
  [ihById('help-start').querySelector('h2'), 'spark'],
  [ihById('help-generation').querySelector('h2'), 'layers'],
  [ihById('help-troubleshooting').querySelector('h2'), 'shield'],
  [ihById('help-support').querySelector('h2'), 'help'],
].forEach(([heading, icon]) => {
  heading.classList.add('ih-section-title');
  heading.prepend(ihIcon(icon));
});
ihById('panel-help').querySelectorAll('.help-nav-card').forEach((card, index) => {
  card.prepend(ihIcon(['spark', 'layers', 'shield'][index]));
});
const ihPurchase = ihById('panel-purchase');
const ihPrice = document.createElement('div');
ihPrice.className = 'ih-pro-price';
ihPrice.innerHTML = '<strong>$5<span> USD</span></strong><span>One payment. Permanent Pro access.</span>';
ihPurchase.querySelector('.generator-hero').append(ihPrice);
ihPurchase.querySelector('.feature-list').classList.add('ih-pro-features');
ihPurchase.querySelectorAll('.feature-list li').forEach((item) => item.prepend(ihIcon('check')));
const ihActivation = ihById('license-key').closest('.review-section');
ihActivation.classList.add('ih-activation-card');
ihById('license-key').setAttribute('aria-label', 'Pro license key');
ihById('checkout-btn').textContent = 'Get Decision Studio Pro · $5';
const ihOrbit = ihById('panel-creating').querySelector('.creation-orbit');
ihOrbit.replaceChildren(ihIcon('layers'));
const ihProgressBar = ihById('creation-progress-fill').parentElement;
ihProgressBar.setAttribute('role', 'progressbar');
ihProgressBar.setAttribute('aria-label', 'Generation progress');
ihProgressBar.setAttribute('aria-valuemin', '0');
ihProgressBar.setAttribute('aria-valuemax', '100');
ihProgressBar.setAttribute('aria-valuenow', String(Number.parseInt(ihById('creation-percent').textContent, 10) || 0));
const ihProgressObserver = new MutationObserver(() => {
  const value = Number.parseInt(ihById('creation-percent').textContent, 10);
  ihProgressBar.setAttribute('aria-valuenow', String(Number.isFinite(value) ? value : 0));
});
ihProgressObserver.observe(ihById('creation-percent'), { childList: true, characterData: true, subtree: true });

const ihIconStyleLabel = document.createElement('label');
ihIconStyleLabel.textContent = 'Icon style';
const ihIconStyleSelect = document.createElement('select');
ihIconStyleSelect.id = 'inhouse-icon-style';
[['outline', 'Outline / line'], ['filled', 'Filled / solid'], ['any', 'Any style']].forEach(([value, label]) => {
  const option = document.createElement('option');
  option.value = value; option.textContent = label;
  ihIconStyleSelect.append(option);
});
ihIconStyleLabel.append(ihIconStyleSelect);
proIconsSection.append(ihIconStyleLabel);
const ihIconNote = document.createElement('p');
ihIconNote.textContent = 'Style is read from component names. Icons with no style label are included; review their matches before generating.';
proIconsSection.append(ihIconNote);
const ihIconReport = document.createElement('details');
const ihReviewBlocker = document.createElement('div');
ihReviewBlocker.className = 'ih-review-blocker';
ihReviewBlocker.hidden = true;
if (ihUseIconCatalog) applyBtn.closest('.review-actions').before(ihReviewBlocker);

function renderInhouseReviewBlocker(conflicts, needsRefresh = false) {
  const missing = currentPreview?.iconPreflight?.missing ?? [];
  const message = needsRefresh ? 'Update the icon preview to apply your selection.' : conflicts
    ? 'Resolve the variable type conflicts before generating.' : missing.length
      ? `Choose a match for ${missing.length === 1 ? missing[0] : `${missing.length} icons`} to continue.` : '';
  ihReviewBlocker.hidden = !message;
  ihReviewBlocker.replaceChildren();
  if (!message) return;
  const copy = document.createElement('p');
  copy.textContent = message;
  copy.setAttribute('role', 'status');
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'compact';
  action.textContent = needsRefresh ? 'Update icon preview' : conflicts ? 'View affected collections' : 'Review icon matches';
  action.addEventListener('click', () => {
    if (needsRefresh) { generateBtn.click(); return; }
    if (!conflicts) ihIconReport.open = true;
    const target = conflicts ? ihImpactSection.querySelector('h2') : ihIconReport.querySelector('summary');
    target.tabIndex = conflicts ? -1 : 0;
    target.focus();
    target.scrollIntoView({ block: 'start' });
  });
  ihReviewBlocker.append(copy, action);
}
if (ihUseIconCatalog) {
  ihIconStyleSelect.value = 'any';
  ihIconStyleLabel.hidden = true;
  ihIconNote.hidden = true;
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Search by name or category';
  search.setAttribute('aria-label', 'Search icon libraries');
  const oldLabel = iconPage.closest('label');
  oldLabel.hidden = true;
  const label = document.createElement('span');
  label.textContent = 'Icon library';
  const dropdown = document.createElement('details');
  dropdown.className = 'ih-icon-picker ih-library-picker';
  const trigger = document.createElement('summary');
  trigger.textContent = 'Choose an icon library';
  trigger.setAttribute('aria-label', 'Choose an icon library');
  const results = document.createElement('div');
  results.className = 'ih-icon-options';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Retry loading libraries';
  retry.hidden = true;
  dropdown.append(trigger, search, status, retry, results);
  oldLabel.after(label, dropdown);
  document.getElementById('project-type-hint').after(proIconsSection);
  proIconsSection.querySelector('h3 + p').textContent = 'Choose the library used in your generated components.';
  let libraries = [];
  let requested = false;
  let userSelectedLibrary = false;
  let catalogStatus = '';
  function loadCatalog() {
    requested = true;
    retry.hidden = true;
    catalogStatus = 'Loading icon libraries…';
    renderCatalog();
    parent.postMessage({ pluginMessage: { type: 'request-icon-pages' } }, '*');
  }
  function renderCatalog() {
    const query = search.value.trim().toLowerCase();
    const selected = libraries.find(set => set.id === currentIconPageId);
    trigger.textContent = selected?.name ?? 'Choose an icon library';
    trigger.setAttribute('aria-label', `Icon library: ${trigger.textContent}`);
    results.replaceChildren();
    function addChoice(set) {
      const option = document.createElement('button');
      option.type = 'button';
      option.textContent = set.name;
      option.setAttribute('aria-pressed', String(set.id === currentIconPageId));
      option.addEventListener('click', () => {
        iconPage.replaceChildren(new Option(set.name, set.id));
        iconPage.dispatchEvent(new Event('change'));
        dropdown.open = false;
        trigger.focus();
        renderCatalog();
      });
      results.append(option);
    }
    libraries.filter(set => `${set.name} ${set.category} ${set.license}`.toLowerCase().includes(query)).forEach(addChoice);
    status.textContent = catalogStatus || (results.children.length ? '' : 'No matching libraries.');
    status.hidden = !status.textContent;
  }
  retry.addEventListener('click', loadCatalog);
  iconPage.addEventListener('change', () => { userSelectedLibrary = true; });
  search.addEventListener('input', renderCatalog);
  dropdown.addEventListener('toggle', () => {
    if (dropdown.open) {
      search.value = '';
      if (!requested) loadCatalog();
      else renderCatalog();
      search.focus();
    }
  });
  dropdown.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !dropdown.open) return;
    event.stopPropagation();
    dropdown.open = false;
    trigger.focus();
  });
  window.addEventListener('message', event => {
    const message = event.data?.pluginMessage;
    if (message?.type !== 'icon-catalog') return;
    if (message.error) {
      catalogStatus = message.error;
      retry.hidden = false;
      renderCatalog();
      return;
    }
    libraries = message.libraries || [];
    catalogStatus = '';
    if (!userSelectedLibrary) {
      currentIconPageId = libraries.find(set => set.id === message.selected)?.id
        ?? libraries.find(set => set.id === 'iconify:lucide')?.id ?? libraries[0]?.id ?? '';
      const selected = libraries.find(set => set.id === currentIconPageId);
      if (selected) iconPage.replaceChildren(new Option(selected.name, selected.id));
    }
    renderCatalog();
  });
  const loadVisibleCatalog = () => {
    if (!requested && !proIconsSection.hidden) loadCatalog();
  };
  const observer = new MutationObserver(loadVisibleCatalog);
  observer.observe(proIconsSection, { attributes: true, attributeFilter: ['style', 'hidden'] });
  loadVisibleCatalog();
  generateBtn.addEventListener('validate-component-icons', event => {
    if (!selectedModules().componentLibrary || currentIconPageId) return;
    event.preventDefault();
    proIconsSection.hidden = false;
    loadVisibleCatalog();
    dropdown.open = true;
    dropdown.scrollIntoView({ block: 'nearest' });
    trigger.focus();
  });
}
ihIconReport.className = 'ih-details';
ihIconReport.hidden = true;
ihIconReport.innerHTML = '<summary>Icon matches</summary><p role="status"></p><div class="ih-icon-matches"></div>';
ihPassing.after(ihIconReport, ihPreview);
const ihIconImages = new Map();
const ihPendingIconImages = new Set();
const ihQueuedIconImages = new Set();
let ihIconImageTimer;
const ihSvgNamespace = 'http://www.w3.org/2000/svg';
const ihSvgShapes = new Set(['g', 'path', 'circle', 'ellipse', 'line', 'polygon', 'polyline', 'rect']);
const ihSvgAttributes = new Set(['d', 'viewBox', 'preserveAspectRatio', 'transform', 'fill', 'fill-opacity', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'points', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'x2', 'y1', 'y2']);
function ihDrawIconTile(tile, preview) {
  if (!preview) return false;
  if (preview.svg) {
    const source = new DOMParser().parseFromString(preview.svg, 'image/svg+xml').documentElement;
    if (source.localName !== 'svg' || source.namespaceURI !== ihSvgNamespace) return false;
    function draw(node) {
      const element = document.createElementNS(ihSvgNamespace, node.localName);
      for (const { name, value } of node.attributes) {
        if (ihSvgAttributes.has(name) && !/url\s*\(/i.test(value)) element.setAttribute(name, value);
      }
      for (const child of node.children) {
        if (child.namespaceURI === ihSvgNamespace && ihSvgShapes.has(child.localName)) element.append(draw(child));
      }
      return element;
    }
    const svg = draw(source);
    if (!svg.firstElementChild) return false;
    svg.setAttribute('width', '24');
    svg.setAttribute('height', '24');
    svg.setAttribute('focusable', 'false');
    tile.replaceChildren(svg);
    return true;
  }
  if (preview.url) {
    const image = document.createElement('img');
    image.alt = '';
    image.src = preview.url;
    tile.replaceChildren(image);
    return true;
  }
  return false;
}
function ihIconThumbnail(id, request) {
  const tile = document.createElement('span'); tile.className = 'ih-icon-tile';
  tile.setAttribute('aria-hidden', 'true');
  const resolved = id || currentPreview?.iconPreflight?.automaticMatches?.[request];
  if (resolved && resolved !== '__builtin__') {
    tile.dataset.iconId = resolved;
    if (!ihDrawIconTile(tile, ihIconImages.get(resolved))) {
      if (!ihPendingIconImages.has(resolved)) ihQueuedIconImages.add(resolved);
      clearTimeout(ihIconImageTimer);
      ihIconImageTimer = setTimeout(ihFlushIconImages, 60);
    }
  } else {
    const path = currentPreview?.iconPreflight?.fallbackPaths?.[request];
    if (path) ihDrawIconTile(tile, { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}" fill="none" stroke="#252238" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
  }
  return tile;
}
function ihFlushIconImages() {
  const ids = [...ihQueuedIconImages].slice(0, 50);
  if (!ids.length) return;
  ids.forEach(id => { ihQueuedIconImages.delete(id); ihPendingIconImages.add(id); });
  parent.postMessage({ pluginMessage: { type: 'inhouse-icon-images', iconPageId: currentIconPageId, nodeIds: ids } }, '*');
  if (ihQueuedIconImages.size) ihIconImageTimer = setTimeout(ihFlushIconImages, 150);
}
window.addEventListener('message', event => {
  const message = event.data?.pluginMessage;
  if (message?.type !== 'inhouse-icon-images') return;
  (message.requested || []).forEach(id => ihPendingIconImages.delete(id));
  (message.images || []).forEach(item => ihIconImages.set(item.id, item));
  const requested = new Set(message.requested || []);
  ihIconReport.querySelectorAll('[data-icon-id]').forEach(tile => {
    const id = tile.dataset.iconId;
    if (!requested.has(id)) return;
    if (!ihDrawIconTile(tile, ihIconImages.get(id))) {
      tile.textContent = '—';
      tile.title = 'Preview unavailable';
    }
  });
});

function ihCreateIconPicker(candidates, selected, request, onChange) {
  const picker = document.createElement('details');
  picker.className = 'ih-icon-picker';
  const summary = document.createElement('summary');
  summary.setAttribute('aria-label', `Choose ${request} icon`);
  const nameFor = value => value === '__builtin__' ? 'Built-in outline' : candidates.find(item => item.id === value)?.name || 'Automatic';
  const updateSummary = () => {
    summary.replaceChildren();
    const caption = document.createElement('span'); caption.className = 'ih-icon-caption';
    caption.textContent = nameFor(selected);
    summary.append(ihIconThumbnail(selected, request), caption);
  };
  updateSummary();
  const search = document.createElement('input');
  search.type = 'search'; search.placeholder = 'Search icons…';
  search.setAttribute('aria-label', `Search ${request} icon choices`);
  const results = document.createElement('div'); results.className = 'ih-icon-options';
  const status = document.createElement('p'); status.setAttribute('role', 'status');
  const render = () => {
    results.replaceChildren();
    const query = search.value.trim().toLowerCase();
    const matches = candidates.filter(item => item.name.toLowerCase().includes(query));
    const choices = [{ id: '', name: 'Automatic' }];
    if (!ihUseIconCatalog) choices.push({ id: '__builtin__', name: 'Built-in outline' });
    choices.push(...matches.slice(0, 50));
    choices.forEach(item => {
      const button = document.createElement('button'); button.type = 'button';
      const caption = document.createElement('span'); caption.className = 'ih-icon-caption'; caption.textContent = item.name;
      const meta = document.createElement('small'); meta.textContent = item.id === '__builtin__' ? 'Built-in · Outline' : !item.id ? 'Recommended match' : ihUseIconCatalog ? 'Library icon' : 'Local component';
      const copy = document.createElement('span'); copy.className = 'ih-icon-copy'; copy.append(caption, meta);
      button.append(ihIconThumbnail(item.id, request), copy);
      button.setAttribute('aria-pressed', String(item.id === (selected || '')));
      button.addEventListener('click', () => {
        selected = item.id; updateSummary();
        onChange(selected); picker.open = false; summary.focus();
      });
      results.append(button);
    });
    status.textContent = !candidates.length ? (ihUseIconCatalog ? 'No icons available.' : 'Automatic uses a built-in icon.')
      : !matches.length ? 'No matching icons. Try another search.'
        : `${Math.min(50, matches.length)} of ${matches.length} matching components${matches.length > 50 ? ' · Refine your search to see more.' : '.'}`;
  };
  search.addEventListener('input', render);
  picker.addEventListener('toggle', () => { if (picker.open) { render(); search.focus(); } });
  picker.addEventListener('keydown', event => { if (event.key === 'Escape') { picker.open = false; summary.focus(); event.stopPropagation(); } });
  picker.append(summary, search, status, results);
  return picker;
}

let ihIconOverrides;
function renderInhouseIconReport() {
  const report = currentGeneratorTier === 'pro' ? currentPreview?.iconPreflight : undefined;
  ihIconReport.hidden = !report;
  if (!report) return;
  for (const [id, svg] of Object.entries(report.thumbnails ?? {})) ihIconImages.set(id, { svg });
  ihIconOverrides = { ...(report.overrides || {}) };
  const fallbacks = report.fallbacks || [];
  ihIconReport.querySelector('summary').textContent = `Icons · ${report.matches.length} matched${ihUseIconCatalog ? '' : ` · ${fallbacks.length} built-in`} · ${report.missing.length} missing`;
  ihIconReport.open = fallbacks.length > 0 || report.missing.length > 0;
  ihIconReport.querySelector('p').textContent = report.missing.length
    ? `Unavailable: ${report.missing.join(', ')}. Review these requests before generating.`
    : ihUseIconCatalog ? 'All required icons are matched. You can choose different icons below.'
      : `Ready to generate. Built-in fallbacks use a consistent outline style, including when the selected library style is filled. Choose an override below if preferred.${report.invalidOverrides?.length ? ' Some saved components are no longer available; automatic matching or built-in icons will be used.' : ''}`;
  const container = ihIconReport.querySelector('div');
  container.replaceChildren();
  if (report.sourceCredits) {
    const credits = document.createElement('p');
    credits.textContent = report.sourceCredits;
    container.append(credits);
  }
  const update = document.createElement('button');
  update.type = 'button'; update.textContent = 'Update icon preview'; update.hidden = true;
  update.addEventListener('click', () => generateBtn.click());
  const requests = [...report.matches.map(match => match.request), ...fallbacks, ...report.missing].sort();
  requests.forEach(request => {
    const match = report.matches.find(item => item.request === request);
    const label = document.createElement('div');
    label.className = 'ih-icon-override';
    const title = document.createElement('span');
    title.textContent = `${request} → ${match?.name ?? (fallbacks.includes(request) ? 'Built-in outline' : 'Unmatched')}`;
    const picker = ihCreateIconPicker(report.candidates || [], ihIconOverrides[request], request, value => {
      if (value) ihIconOverrides[request] = value;
      else delete ihIconOverrides[request];
      applyBtn.disabled = true;
      update.hidden = false;
      if (ihUseIconCatalog) renderInhouseReviewBlocker(0, true);
    });
    label.append(title, picker); container.append(label);
  });
  container.append(update);
  if (report.missing.length) applyBtn.disabled = true;
  if (fallbacks.length) ihSummary.querySelector('[role="status"]').textContent += ` ${fallbacks.length} built-in outline icons will fill missing matches.`;
}
document.getElementById('icon-page').addEventListener('change', () => {
  ihIconOverrides = undefined;
  currentPreview = null;
  reviewTab.disabled = true;
  applyBtn.disabled = true;
});
ihIconStyleSelect.addEventListener('change', () => {
  currentPreview = null;
  reviewTab.disabled = true;
  applyBtn.disabled = true;
});

const ihFindings = document.createElement('section');
ihFindings.className = 'ih-details';
ihFindings.hidden = true;
ihById('inhouse-result-details').before(ihFindings);
let ihLastFindings;
let ihFindingsPageName;
function renderInhouseFindings(qa) {
  ihLastFindings = qa;
  ihFindings.replaceChildren();
  ihFindings.hidden = !(qa?.findings?.length);
  if (ihFindings.hidden) return;
  const heading = document.createElement('h3');
  heading.textContent = `Component findings · ${qa.detailedErrors || 0} errors · ${qa.detailedWarnings || 0} warnings`;
  ihFindings.append(heading);
  const note = document.createElement('p');
  note.textContent = `${qa.detailedChecks || 0} detail checks. Warnings need visual review and may reflect intentional customization.${qa.findingsTruncated ? ' Showing the first 200 findings; fix these and regenerate to refresh the list.' : ''}`;
  ihFindings.append(note);
  const repairCount = qa.findings.filter(finding => finding.repair).length;
  const toolbar = document.createElement('div'); toolbar.className = 'ih-findings-toolbar';
  const fix = document.createElement('button'); fix.type = 'button'; fix.id = 'ih-fix-findings';
  fix.textContent = `Fix all available (${repairCount}${qa.findingsTruncated ? '+' : ''})`;
  fix.disabled = repairCount === 0;
  if (!repairCount) fix.textContent = 'No automatic fixes available';
  const status = document.createElement('p'); status.id = 'ih-repair-status'; status.setAttribute('role', 'status');
  status.textContent = 'Repairs recorded text-style links, eligible text height, and undersized content-based Skeleton containers. Colors, missing fonts, mixed styles, instance contents and composition changes need review.';
  fix.addEventListener('click', () => {
    fix.disabled = true; fix.textContent = 'Fixing…';
    status.textContent = 'Checking current components, applying supported fixes, and rescanning…';
    parent.postMessage({ pluginMessage: { type: 'inhouse-repair-findings', pageName: ihFindingsPageName } }, '*');
  });
  const filter = document.createElement('select'); filter.setAttribute('aria-label', 'Filter component findings');
  for (const [value, text] of [['all', 'All findings'], ['fixable', 'Automatic fixes'], ['manual', 'Needs review'], ['error', 'Errors'], ['warning', 'Warnings']]) {
    const option = document.createElement('option'); option.value = value; option.textContent = text; filter.append(option);
  }
  const rows = [];
  filter.addEventListener('change', () => rows.forEach(({ row, finding }) => {
    row.hidden = !(filter.value === 'all' || filter.value === finding.severity || (filter.value === 'fixable' && finding.repair) || (filter.value === 'manual' && !finding.repair));
  }));
  toolbar.append(fix, filter); ihFindings.append(toolbar, status);
  for (const finding of qa.findings) {
    const row = document.createElement('div');
    row.className = 'ih-finding';
    const title = document.createElement('strong');
    title.textContent = `${finding.severity === 'error' ? 'Error' : 'Warning'} · ${finding.component} · ${finding.layer}`;
    const variant = document.createElement('p');
    variant.textContent = finding.variant;
    const message = document.createElement('p');
    message.textContent = finding.message;
    const button = document.createElement('button');
    button.className = 'secondary';
    button.textContent = 'Select in Figma';
    button.setAttribute('aria-label', `Select ${finding.layer} in ${finding.component}, ${finding.variant}`);
    button.addEventListener('click', () => parent.postMessage({ pluginMessage: { type: 'inhouse-select-qa-finding', nodeIds: [finding.nodeId] } }, '*'));
    const badge = document.createElement('span'); badge.className = 'ih-finding-badge';
    badge.textContent = finding.repair ? 'Automatic fix available' : 'Needs review';
    row.append(title, badge, variant, message, button);
    if (typeof pilotFindingAction === 'function') pilotFindingAction(row, finding);
    rows.push({ row, finding });
    ihFindings.append(row);
  }
}

window.addEventListener('message', event => {
  const message = event.data?.pluginMessage;
  if (message?.type !== 'inhouse-repair-result') return;
  renderInhouseFindings(message.qa || ihLastFindings);
  ihFindings.hidden = false;
  const status = document.getElementById('ih-repair-status');
  const text = message.error || `${message.fixed} fixes applied · ${message.skipped} could not be applied. Component findings refreshed. Run generation again to refresh the full library QA report.`;
  if (status) status.textContent = text;
  else { const summary = document.createElement('p'); summary.setAttribute('role', 'status'); summary.textContent = text; ihFindings.append(summary); }
});
