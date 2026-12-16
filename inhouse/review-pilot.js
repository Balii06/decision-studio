// Included only in the local Review Pilot bundle.
document.body.classList.add('studio-brand-pilot');
const studioSubtitle = document.querySelector('.brand-copy .subtitle');
studioSubtitle.textContent = 'Review Pilot';

const pilotExportTrigger = document.createElement('button');
pilotExportTrigger.type = 'button';
pilotExportTrigger.className = 'compact header-help';
pilotExportTrigger.textContent = 'Export tokens';
pilotExportTrigger.setAttribute('aria-haspopup', 'dialog');
document.querySelector('.header-actions').prepend(pilotExportTrigger);

const pilotExportDialog = document.createElement('dialog');
pilotExportDialog.className = 'pilot-developer-export';
pilotExportDialog.setAttribute('aria-labelledby', 'pilot-export-title');
pilotExportDialog.innerHTML = `
    <h2 id="pilot-export-title">Export developer tokens</h2>
    <p>Export the current Decision Studio variables from this Figma file.</p>
    <p role="status"></p>
    <button type="button" class="primary" data-setup hidden>Set up foundations</button>
    <details class="pilot-export-warnings" hidden><summary>View all warnings</summary><ul></ul></details>
    <div class="ih-page-actions" hidden></div>
    <details data-copy hidden>
      <summary>Copy file contents</summary>
      <label>Format <select><option value="css">CSS</option><option value="json">JSON</option></select></label>
      <textarea aria-label="Token file contents" rows="5" readonly></textarea>
    </details>
    <div class="pilot-export-footer">
      <button type="button" class="secondary" data-refresh>Refresh from Figma</button>
      <form method="dialog"><button class="secondary" autofocus>Close</button></form>
    </div>`;
document.body.append(pilotExportDialog);

const pilotExportSetup = pilotExportDialog.querySelector('[data-setup]');
const pilotExportWarnings = pilotExportDialog.querySelector('.pilot-export-warnings');
pilotExportSetup.addEventListener('click', () => {
  pilotExportDialog.close();
  openWorkflow('generator');
  if (currentGeneratorTier === 'pro' && foundationMode.value === 'reuse') {
    foundationMode.value = 'update';
    foundationMode.dispatchEvent(new Event('change', { bubbles: true }));
  }
  ihById('panel-generate').scrollTop = 0;
  generatorTitle.focus({ preventScroll: true });
});

const pilotExportRefresh = pilotExportDialog.querySelector('[data-refresh]');
const pilotExportStatus = pilotExportDialog.querySelector('[role="status"]');
const pilotExportLinks = pilotExportDialog.querySelector('.ih-page-actions');
const pilotExportCopy = pilotExportDialog.querySelector('[data-copy]');
const pilotExportFormat = pilotExportCopy.querySelector('select');
const pilotExportContents = pilotExportCopy.querySelector('textarea');
let pilotTokenFiles;

let exportSequence = 0;
let activeExport;
let exportTimer;

function clearPilotExport() {
  clearTimeout(exportTimer);
  activeExport = undefined;
  pilotExportRefresh.disabled = false;
  pilotExportSetup.hidden = true;
  pilotExportWarnings.hidden = true;
  pilotExportWarnings.open = false;
  pilotExportWarnings.querySelector('ul').replaceChildren();
  pilotExportLinks.hidden = true;
  pilotExportCopy.hidden = true;
  pilotTokenFiles = undefined;
  pilotExportContents.value = '';
  for (const link of pilotExportLinks.children) URL.revokeObjectURL(link.href);
  pilotExportLinks.replaceChildren();
}
pilotExportDialog.addEventListener('close', clearPilotExport);

function refreshPilotTokens() {
  if (pilotExportRefresh.disabled) return;
  clearPilotExport();
  const exportRequestId = ++exportSequence;
  activeExport = exportRequestId;
  pilotExportRefresh.disabled = true;
  pilotExportStatus.textContent = 'Reading Figma variables…';
  exportTimer = setTimeout(() => {
    if (activeExport !== exportRequestId) return;
    clearPilotExport();
    pilotExportStatus.textContent = 'Reading variables timed out. Choose Refresh from Figma to retry.';
  }, 30000);
  parent.postMessage({ pluginMessage: { type: 'export-developer-tokens', exportRequestId } }, '*');
}

pilotExportTrigger.addEventListener('click', () => {
  pilotExportDialog.showModal();
  refreshPilotTokens();
});
pilotExportRefresh.addEventListener('click', refreshPilotTokens);
pilotExportFormat.addEventListener('change', () => { pilotExportContents.value = pilotTokenFiles?.[pilotExportFormat.value] ?? ''; });
pilotExportContents.addEventListener('focus', () => pilotExportContents.select());

window.addEventListener('message', event => {
  const message = event.data?.pluginMessage;
  if (message?.type !== 'developer-tokens-result' || activeExport === undefined || message.exportRequestId !== activeExport) return;
  clearPilotExport();
  if (!message.files) {
    pilotExportSetup.hidden = !message.missingFoundations;
    pilotExportStatus.textContent = message.missingFoundations
      ? 'This file needs foundations first. Choose your colors and fonts, then preview and generate them in Figma.'
      : message.error || 'Export failed. Try refreshing.';
    return;
  }
  const { count, warnings } = message.files;
  pilotExportStatus.textContent = count + ' tokens exported. ' + (warnings.length
    ? 'Partial export. Skipped ' + warnings.length + ' entries. ' + warnings.slice(0, 3).join('. ') +
      (warnings.length > 3 ? ' Plus ' + (warnings.length - 3) + ' more.' : '')
    : 'Choose a format to download.');
  if (warnings.length) {
    pilotExportWarnings.hidden = false;
    const list = pilotExportWarnings.querySelector('ul');
    for (const warning of warnings) {
      const row = document.createElement('li');
      row.textContent = warning;
      list.append(row);
    }
  }
  pilotTokenFiles = message.files;
  pilotExportContents.value = pilotTokenFiles[pilotExportFormat.value];
  pilotExportCopy.hidden = false;
  for (const [extension, label, mime] of [['css', 'Download CSS', 'text/css'], ['json', 'Download JSON', 'application/json']]) {
    const link = document.createElement('a');
    link.textContent = label;
    link.download = `decision-studio.tokens.${extension}`;
    link.href = URL.createObjectURL(new Blob([pilotTokenFiles[extension]], { type: mime }));
    pilotExportLinks.append(link);
  }
  pilotExportLinks.hidden = false;
});

const studioPaletteInputs = [];
for (const role of ['primary', 'secondary', 'tertiary']) {
  const picker = ihById(`${role}-picker`);
  const hex = ihById(`${role}-hex`);
  picker.setAttribute('aria-label', `Choose ${role} color`);
  hex.setAttribute('aria-label', `${role} color hex code`);
  picker.closest('label').classList.add('studio-color-field');
  studioPaletteInputs.push({ picker, hex });
}

const studioSpecimen = document.createElement('figure');
studioSpecimen.className = 'studio-specimen';
const studioBrandEditor = document.createElement('section');
studioBrandEditor.className = 'studio-brand-editor';
const studioEditorTitle = document.createElement('h3');
studioEditorTitle.id = 'studio-brand-editor-title';
studioEditorTitle.textContent = 'Brand foundations';
studioBrandEditor.setAttribute('aria-labelledby', studioEditorTitle.id);
const studioColorSection = primaryHex.closest('.config-section');
const studioEditorControls = document.createElement('div');
studioEditorControls.className = 'studio-editor-controls';
studioColorSection.before(studioBrandEditor);
studioEditorControls.append(proTypographySection);
studioBrandEditor.append(studioEditorTitle, studioColorSection, studioEditorControls, studioSpecimen);

const pilotFoundationSource = ihById('inhouse-foundation-source');
ihReuseSummary.remove();
const pilotReuseWorkspace = document.createElement('div');
pilotReuseWorkspace.className = 'pilot-reuse-workspace';
pilotFoundationSource.after(pilotReuseWorkspace);
pilotReuseWorkspace.append(generationOptions);
generationOptions.querySelector(':scope > p:not([id])')?.classList.add('pilot-foundations-inventory');
const pilotLibraryChoice = moduleLibrary.closest('label');
const pilotTokensChoice = moduleTokens.closest('label');
pilotLibraryChoice.lastChild.textContent = ' Component library';
const pilotLibraryHint = document.createElement('p');
pilotLibraryHint.id = 'pilot-library-selection-hint';
pilotLibraryHint.className = 'pilot-library-selection-hint';
moduleLibrary.setAttribute('aria-describedby', pilotLibraryHint.id);

const outputChoices = document.createElement('div');
outputChoices.className = 'pilot-output-choices';
generationOptions.querySelector('h3').parentElement.after(outputChoices);
outputChoices.append(pilotTokensChoice, pilotLibraryChoice);
outputChoices.after(pilotLibraryHint);
pilotLibraryHint.textContent = 'The library includes component tokens. Unselected modules stay unchanged.';
const pilotStyleSection = ihById('visual-style-section');
const pilotStyleDetails = document.createElement('details');
pilotStyleDetails.className = 'pilot-style-details';
const pilotStyleLabel = document.createElement('summary');
pilotReuseWorkspace.after(pilotStyleDetails);
pilotStyleDetails.append(pilotStyleLabel, pilotStyleSection);
function updatePilotStyleLabel() {
  const style = selectedVisualStyle();
  pilotStyleLabel.textContent = 'Library appearance · ' + style.density + ' spacing, ' + style.corners + ' corners';
}
pilotStyleSection.addEventListener('change', updatePilotStyleLabel);
pilotStyleSection.addEventListener('click', updatePilotStyleLabel);
studioColorSection.querySelector('p').textContent = 'All three colors are required.';
proTypographySection.querySelector('p').textContent = 'Each role needs a font. You can reuse a family.';
for (const [field, label] of [[displayFont,'Display'], [bodyFont,'Body'], [monoFont,'Code']]) {
  field.closest('label').firstChild.textContent = label;
}
const pilotRenderSetup = renderInhouseSetup;
renderInhouseSetup = () => {
  pilotRenderSetup();
  const reuse = !ihReuseSummary.hidden;
  const pro = currentGeneratorTier === 'pro';
  pilotReuseWorkspace.hidden = !pro;
  studioBrandEditor.hidden = reuse;
  generatorTitle.textContent = reuse ? 'Build with existing foundations' : 'Create your design system';
  generatorTitle.nextElementSibling.textContent = reuse
    ? 'Keep this file’s colors, typography, spacing and styles.'
    : pro ? 'Choose your output, then review changes before applying.' : 'Choose colors and fonts for your light theme.';
  foundationNote.textContent = 'Updates can replace edited colors and styles. Review changes before applying.';
  pilotStyleDetails.hidden = !pro || !moduleLibrary.checked;
  libraryEstimateLabel.hidden = pilotStyleDetails.hidden;
  updatePilotStyleLabel();
  pilotReuseWorkspace.classList.toggle('is-reuse', !ihReuseSummary.hidden);
};
if (pilotFoundationSource) renderInhouseSetup();

const studioSpecimenCopy = document.createElement('figcaption');
studioSpecimenCopy.className = 'studio-specimen-copy';
const studioSpecimenLabel = document.createElement('span');
studioSpecimenLabel.className = 'studio-specimen-label';
studioSpecimenLabel.textContent = 'Live type specimen';
const studioDisplaySample = document.createElement('strong');
studioDisplaySample.textContent = 'Project overview';
const studioBodySample = document.createElement('span');
studioBodySample.textContent = 'Your latest changes are ready for review.';
const studioMonoSample = document.createElement('code');
studioMonoSample.textContent = 'ID 0248 · v1.0';
studioSpecimenCopy.append(studioSpecimenLabel, studioDisplaySample, studioBodySample, studioMonoSample);
const studioSpecimenPalette = document.createElement('div');
studioSpecimenPalette.className = 'studio-specimen-palette';
studioSpecimenPalette.setAttribute('aria-hidden', 'true');
studioSpecimen.append(studioSpecimenCopy, studioSpecimenPalette);

const studioColorRenderers = studioPaletteInputs.map(({ picker, hex }) => {
  const swatch = document.createElement('span');
  studioSpecimenPalette.append(swatch);
  const renderColor = () => { swatch.style.backgroundColor = picker.value; };
  picker.addEventListener('input', renderColor);
  hex.addEventListener('input', renderColor);
  picker.addEventListener('change', renderColor);
  hex.addEventListener('change', renderColor);
  renderColor();
  return renderColor;
});
window.addEventListener('message', () => studioColorRenderers.forEach(render => render()));

for (const [control, sample] of [[displayFont, studioDisplaySample], [bodyFont, studioBodySample], [monoFont, studioMonoSample]]) {
  const renderFont = () => {
    const fallback = control === monoFont ? 'monospace' : 'system-ui';
    sample.style.fontFamily = `${JSON.stringify(control.value)}, ${fallback}`;
  };
  control.addEventListener('change', renderFont);
  new MutationObserver(renderFont).observe(control, { childList: true });
  renderFont();
}
ihReview.classList.add('review-pilot');

const pilotDecisionSheet = document.createElement('div');
pilotDecisionSheet.className = 'pilot-decision-sheet';
ihImpactSection.before(pilotDecisionSheet);
pilotDecisionSheet.append(ihImpactSection, ihContrastSection);

const pilotReference = document.createElement('div');
pilotReference.className = 'pilot-reference';
const pilotPreviewDetails = ihCollapse(ihPreview, 'Preview colors in context');
pilotDecisionSheet.after(pilotReference);
pilotReference.append(ihIconReport, pilotPreviewDetails, ihPaletteDetails, ihMappingDetails);

const pilotActions = applyBtn.closest('.review-actions');
const pilotDestination = document.createElement('p');
pilotDestination.className = 'pilot-destination';
pilotDestination.id = 'pilot-destination';
pilotDestination.textContent = 'Applies changes to this Figma file.';
pilotActions.prepend(pilotDestination);
applyBtn.setAttribute('aria-describedby', pilotDestination.id);
ihById('review-title').textContent = 'Review changes';
const pilotReviewBody = document.createElement('div');
pilotReviewBody.className = 'pilot-review-body';
pilotReviewBody.setAttribute('role', 'region');
pilotReviewBody.setAttribute('aria-labelledby', 'review-title');
pilotReviewBody.tabIndex = 0;
pilotReviewBody.append(ihReviewHero, ihById('review-icon-status'), ihById('retry-icon-preview'),
  ihReviewBlocker, pilotDecisionSheet, pilotReference);
ihReview.prepend(pilotReviewBody);
ihById('review-title').addEventListener('focus', () => { pilotReviewBody.scrollTop = 0; });
const pilotConflictList = document.createElement('div');
pilotConflictList.className = 'pilot-conflicts';
ihImpactSection.querySelector('h2').after(pilotConflictList);
function renderPilotImpact() {
  pilotConflictList.replaceChildren();
  const rows = impactList.querySelectorAll('.impact-row');
  currentPreview.collections.forEach((collection, index) => {
    const detail = rows[index]?.querySelector('.impact-detail');
    if (detail) {
      const counts = ['added', 'updated', 'unchanged', 'retained']
        .filter(key => collection[key] > 0)
        .map(key => collection[key].toLocaleString() + ' ' + key);
      if (collection.conflicts) counts.push(collection.conflicts + (collection.conflicts === 1 ? ' conflict' : ' conflicts'));
      detail.textContent = counts.join(' · ') || 'No changes';
    }
    if (!collection.conflicts) return;
    const badge = rows[index]?.querySelector('.status');
    if (badge) {
      badge.className = 'status fail';
      badge.textContent = 'Blocked';
    }
    const heading = document.createElement('strong');
    heading.textContent = collection.name;
    pilotConflictList.append(heading);
    for (const issue of collection.conflictDetails || []) {
      const item = document.createElement('div');
      const type = value => ({ FLOAT: 'Number', STRING: 'String', BOOLEAN: 'Boolean', COLOR: 'Color' })[value] || value;
      item.textContent = issue.path + ' · Found ' + type(issue.actual) + ', expected ' + type(issue.expected);
      pilotConflictList.append(item);
    }
  });
  const collectionRows = [...rows].slice(0, currentPreview.collections.length);
  collectionRows.sort((a, b) => a.querySelector('strong').textContent.localeCompare(
    b.querySelector('strong').textContent, 'en', { numeric: true }));
  impactList.prepend(...collectionRows);
  if (pilotConflictList.childElementCount) {
    const guidance = document.createElement('p');
    guidance.textContent = 'In Figma Variables, check the listed names and types. Rename any unrelated variable, then go back and preview again.';
    pilotConflictList.append(guidance);
    reviewWarning.classList.remove('visible');
    ihReviewBlocker.hidden = true;
    applyBtn.disabled = true;
  }
}

let pilotPreviewShown = false;
let pilotIconSelectionStale = false;
const pilotContrastTitle = [...ihContrastSection.querySelector('h2').childNodes]
  .find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());

function syncPilotReadiness() {
  if (!currentPreview) return;
  const status = ihSummary.querySelector('.ih-review-status');
  const failed = contrastList.children.length;
  const blocker = currentPreview.collections.some(collection => collection.conflicts)
    ? 'Resolve variable conflicts'
    : currentPreview.iconPreflightPending ? 'Checking component icons'
    : currentPreview.iconPreflightError ? 'Icon check needs attention'
    : pilotIconSelectionStale ? 'Update the icon preview'
    : currentPreview.iconPreflight?.missing?.length ? 'Review icon matches' : '';
  status.dataset.state = blocker ? 'blocked' : failed ? 'review' : 'ready';
  status.querySelector('strong').textContent = blocker || (failed
    ? `${failed} contrast ${failed === 1 ? 'pair needs' : 'pairs need'} review`
    : 'Ready to apply');
  const conflicts = currentPreview.collections.reduce((sum, c) => sum + (c.conflicts || 0), 0);
  const passed = ihPassing.querySelector('div').childElementCount;
  const caption = status.querySelector('[role="status"]');
  if (conflicts) caption.textContent = conflicts === 1 ? '1 variable has the wrong type.' : conflicts + ' variables have the wrong type.';
  else if (blocker) caption.textContent = 'Finish the icon check before generating.';
  else if (failed) caption.textContent = currentPreview.foundationReuse
    ? currentPreview.foundationReuse.labelRepairs?.length ? 'Review the proposed label fixes below. Other foundations stay unchanged.' : 'Check the flagged colors in Figma. Existing foundations are read-only.'
    : 'Review the flagged pairs or adjust their colors before generating.';
  else caption.textContent = passed ? passed + ' of ' + passed + ' contrast checks passed.' : 'No contrast pairs were checked.';
  pilotDestination.textContent = blocker || (currentPreview.foundationReuse
    ? 'Uses existing foundations in this file.'
    : 'Applies changes to this Figma file.');
  renderPilotPreviewHealth();
  return status.dataset.state;
}

function renderPilotReview() {
  if (!currentPreview) return;
  const state = syncPilotReadiness();
  const failed = contrastList.children.length;
  ihById('review-intro').textContent = currentPreview.foundationReuse
    ? 'Generate the selected modules using this file’s foundations.'
    : 'Check the changes below before applying them to this file.';
  if (currentPreview.componentLibraryScope && reviewedSettings?.visualStyle) {
    const { density, corners } = reviewedSettings.visualStyle;
    ihById('review-intro').textContent += ' Library style • ' + density + ' spacing, ' + corners + ' corners.';
  }
  if (pilotContrastTitle) pilotContrastTitle.textContent = failed ? 'Contrast to review ' : 'Contrast results ';
  if (!pilotPreviewShown) {
    pilotPreviewDetails.open = state === 'ready';
    pilotPreviewShown = true;
  }
  if (failed && !currentPreview.collections.some(collection => collection.conflicts)) ihImpactSection.before(ihContrastSection);
  else ihImpactSection.after(ihContrastSection);
  fixAllBtn.hidden = !failed || Boolean(currentPreview.foundationReuse);
  if (!currentPreview.foundationReuse) renderPilotImpact();
  else pilotConflictList.replaceChildren();
  renderPilotLabelRepair();
  pilotReviewBody.scrollTop = 0;
}

const renderStandardReview = renderInhouseReview;
renderInhouseReview = () => {
  renderStandardReview();
  renderPilotReview();
};

const syncStandardIconStatus = syncPreviewIconStatus;
syncPreviewIconStatus = () => {
  syncStandardIconStatus();
  syncPilotReadiness();
};

const renderStandardReviewBlocker = renderInhouseReviewBlocker;
renderInhouseReviewBlocker = (conflicts, needsRefresh = false) => {
  pilotIconSelectionStale = needsRefresh;
  renderStandardReviewBlocker(conflicts, needsRefresh);
  if (conflicts && !needsRefresh) ihReviewBlocker.hidden = true;
  syncPilotReadiness();
};

// Keep the setup alert and keyboard focus clear of the sticky action area.
const pilotSetup = ihById('panel-generate');
pilotSetup.prepend(errorBox);
errorBox.tabIndex = -1;

function revealPilotControl(control) {
  if (!pilotSetup.contains(control) || ihFooter.contains(control)) return;
  const bounds = control.getBoundingClientRect();
  const top = pilotSetup.getBoundingClientRect().top + 8;
  const bottom = ihFooter.getBoundingClientRect().top - 8;
  if (bottom <= top) return;
  if (bounds.top < top || bounds.height > bottom - top) {
    pilotSetup.scrollTop += bounds.top - top;
  } else if (bounds.bottom > bottom) {
    pilotSetup.scrollTop += bounds.bottom - bottom;
  }
}
pilotSetup.addEventListener('focusin', event => revealPilotControl(event.target));
new ResizeObserver(() => {
  pilotSetup.style.scrollPaddingBottom = (ihFooter.offsetHeight + 8) + 'px';
  revealPilotControl(document.activeElement);
}).observe(ihFooter);

function showPilotFailure(message) {
  // Invalidate delayed icon checks and require a fresh review before writing.
  previewRequestId++;
  pendingSettings = null;
  reviewedSettings = null;
  currentPreview = null;
  applyBtn.disabled = true;
  reviewTab.disabled = true;
  workflowStep = 1;
  workflowApplied = false;
  updateWorkflow();
  errorBox.textContent = message.message || 'The operation could not finish.';
  errorBox.classList.add('visible');
  generateBtn.textContent = 'Preview again';
  pilotSetup.scrollTop = 0;
  errorBox.focus({ preventScroll: true });
}
generateBtn.addEventListener('click', () => {
  if (generateBtn.disabled) generateBtn.textContent = 'Preview & review';
});

// Announce the task once per stage. Timer ticks stay outside the live region.
const pilotCreating = ihById('panel-creating');
pilotCreating.removeAttribute('aria-live');
creationTitle.tabIndex = -1;
creationLabel.setAttribute('role', 'status');
creationLabel.setAttribute('aria-atomic', 'true');
creationTiming.setAttribute('aria-live', 'off');
creationPercent.setAttribute('aria-hidden', 'true');
ihProgressObserver.disconnect();
let pilotPreviewing = false;
const standardCreationMode = setCreationMode;
setCreationMode = mode => {
  standardCreationMode(mode);
  pilotPreviewing = mode === 'preview';
  const reuse = reviewedSettings?.foundationMode === 'reuse';
  const library = reviewedSettings?.generationModules.componentLibrary;
  creationTitle.textContent = pilotPreviewing ? 'Preparing preview'
    : library ? 'Building your component library'
    : reuse ? 'Connecting component tokens' : 'Creating your design system';
  ihProgressBar.setAttribute('aria-label', pilotPreviewing ? 'Preview progress' : 'Generation progress');
  requestAnimationFrame(() => {
    if (pilotCreating.classList.contains('active')) creationTitle.focus();
  });
};

function pilotStageIndex(step, reuse) {
  if (['library', 'reference', 'accessibility', 'done'].includes(step)) return 3;
  if (reuse) return step === 'components' ? 2 : step === 'foundations' ? 1 : 0;
  if (['typography', 'dimensions', 'radius', 'opacity', 'text-styles', 'effects'].includes(step)) return 2;
  return ['primitives', 'semantic', 'color-styles', 'components'].includes(step) ? 1 : 0;
}

const standardCreationProgress = updateCreationProgress;
updateCreationProgress = (percent, label, detail, step = 'cleanup') => {
  standardCreationProgress(percent, label, detail);
  const reuse = reviewedSettings?.foundationMode === 'reuse';
  const library = reviewedSettings?.generationModules.componentLibrary;
  const waiting = pilotPreviewing || step === 'library';
  const stage = pilotStageIndex(step, reuse);
  const labels = reuse ? ['Prepare', 'Check', 'Tokens', 'Finish'] : ['Prepare', 'Colors', 'Styles', 'Finish'];
  if (step === 'library') labels[3] = 'Library';
  if (step === 'accessibility') labels[3] = 'Checks';
  if (step === 'reference') labels[3] = 'Reference';
  creationSteps.forEach((item, index) => {
    item.textContent = labels[index];
    item.classList.toggle('active', index === stage && step !== 'done');
    item.classList.toggle('complete', index < stage || step === 'done');
    if (index === stage && step !== 'done') item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  ihById('creation-steps').hidden = pilotPreviewing;
  creationPercent.hidden = waiting;
  ihProgressBar.classList.toggle('pilot-waiting', waiting);
  if (waiting) ihProgressBar.removeAttribute('aria-valuenow');
  else ihProgressBar.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, percent))));
  if (pilotPreviewing) {
    creationLabel.textContent = 'Checking your settings and colors…';
    creationDetail.textContent = 'Preview only. Your Figma file stays unchanged.';
  } else if (step === 'library') {
    creationDetail.textContent = detail || 'Building variants and connecting styles. Keep this plugin open.';
  } else if (step === 'done') {
    creationDetail.textContent = 'Preparing your results…';
  } else if (step === 'cleanup' || !detail) {
    creationDetail.textContent = reuse ? 'Keeping your existing foundations unchanged.'
      : library ? 'Updating foundations and preparing the selected components.'
      : 'Updating variables and styles in this Figma file.';
  }
};

const pilotResultExport = document.createElement('button');
pilotResultExport.type = 'button';
pilotResultExport.textContent = 'Export tokens';
pilotResultExport.setAttribute('aria-haspopup', 'dialog');
pilotResultExport.addEventListener('click', () => pilotExportTrigger.click());
ihById('inhouse-edit-settings').textContent = 'Edit settings';

function pilotResultStats(output) {
  const entries = output.foundationsReused ? [] : [
    [output.primitiveCount, 'primitive colors'], [output.semanticCount, 'semantic colors'],
    [output.textStyleCount, 'text styles']
  ];
  if (output.componentCount) entries.push([output.componentCount, 'component tokens']);
  if (output.componentLibraryCount) entries.push([output.componentLibraryCount, 'component variants']);
  return entries.filter(([value]) => value > 0).slice(-3);
}

function renderPilotResult(output, needsReview) {
  renderPilotLibraryHealth(output);
  const library = Boolean(output.componentLibraryCount || output.componentLibraryPageName);
  const reuse = output.foundationsReused;
  const stats = ihById('inhouse-complete-stats');
  const entries = pilotResultStats(output);
  ihStats(stats, entries);
  stats.hidden = !entries.length;
  stats.style.setProperty('--result-columns', String(entries.length || 1));
  const qa = ihById('inhouse-complete-qa');
  qa.hidden = !library;
  if (library && needsReview) {
    const checks = output.componentLibraryQa;
    const concerns = [
      [checks.accessibilityBlockingIssues, 'accessibility blockers'],
      [checks.accessibilityWarnings, 'accessibility warnings'],
      [checks.detailedWarnings, 'component warnings']
    ].filter(([count]) => count > 0).map(([count, label]) => label + ' (' + count + ')');
    qa.textContent = concerns.length ? 'Review before publishing · ' + concerns.join(' · ')
      : 'Some components need attention. Review the findings below before publishing.';
    for (const item of ihById('inhouse-result-copy').querySelectorAll('li')) {
      if (item.textContent.startsWith('Library QA: Passed')) item.textContent = item.textContent.replace('Passed', 'Review findings');
      if (checks.accessibilityWarnings && item.textContent.startsWith('Accessibility QA: Passed')) {
        item.textContent = item.textContent.replace('Passed', 'Warnings to review');
      }
    }
  }
  ihById('inhouse-complete-title').textContent = needsReview ? 'Component library needs review'
    : library ? 'Component library created'
    : reuse ? 'Component tokens connected'
    : output.componentCount ? 'Foundations and tokens ready' : 'Your foundations are ready';
  ihById('inhouse-complete-copy').textContent = reuse
    ? 'Your existing colors, typography, spacing and styles were preserved.'
    : output.generationTier === 'free' ? 'Find your light theme in Figma’s Variables and Styles panels.'
    : 'Your light and dark themes are available in Figma’s Variables and Styles panels.';
  const actions = ihById('inhouse-page-actions');
  const buttons = [...actions.querySelectorAll('button')];
  const primary = buttons.find(button => button.textContent === 'View components') || buttons[0];
  if (primary) actions.prepend(primary);
  for (const button of buttons) button.className = button === primary ? 'primary' : 'secondary';
  pilotResultExport.className = primary ? 'secondary' : 'primary';
  actions.append(pilotResultExport);
  actions.classList.toggle('pilot-two-actions', buttons.length === 1);
  ihById('inhouse-page-status').textContent = '';
  if (!library) {
    const list = document.createElement('ul');
    list.className = 'summary-list';
    for (const [key, label] of Object.entries({
      primitiveCount: 'primitive colors', semanticCount: 'semantic colors', colorStyleCount: 'color styles',
      typographyCount: 'typography variables', textStyleCount: 'text styles', effectStyleCount: 'effect styles',
      radiusCount: 'radius variables', opacityCount: 'opacity variables', componentCount: 'component tokens'
    })) {
      if (!output[key]) continue;
      const item = document.createElement('li');
      item.textContent = output[key].toLocaleString() + ' ' + label;
      list.append(item);
    }
    ihById('inhouse-result-copy').replaceChildren(list);
  }
}

// Keep a return point across Help and plan screens, including review scroll.
const pilotHelp = ihById('panel-help');
const pilotTopics = [...pilotHelp.querySelectorAll('[data-help-target]')];
const pilotTrouble = ihById('help-troubleshooting');
const pilotConflictHelp = document.createElement('details');
pilotConflictHelp.className = 'help-details';
pilotConflictHelp.innerHTML = '<summary>A variable has the wrong type</summary><p>In Figma Variables, find the collection and path shown in Review. Check which layers use the existing variable. If it serves another purpose, rename it to keep it separate. Return to setup and preview again before applying.</p>';
pilotTrouble.querySelector('h2').after(pilotConflictHelp);
const pilotIconHelp = [...pilotTrouble.querySelectorAll('details')].find(row => row.textContent.includes('Icons are missing'));
if (pilotIconHelp) pilotIconHelp.querySelector('p').textContent = 'Choose an icon library in Component output. Preview the system and open Icon matches to replace missing icons. Update the preview before generating.';

function showPilotTopic(id, focus) {
  for (const button of pilotTopics) {
    const selected = button.dataset.helpTarget === id;
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute('aria-controls', button.dataset.helpTarget);
    ihById(button.dataset.helpTarget).hidden = !selected;
  }
  if (focus) {
    const heading = ihById(id).querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'nearest' });
  }
}
for (const button of pilotTopics) {
  button.addEventListener('click', event => {
    event.stopImmediatePropagation();
    showPilotTopic(button.dataset.helpTarget, true);
  }, true);
}
const pilotHelpError = document.createElement('button');
pilotHelpError.className = 'secondary';
pilotHelpError.textContent = 'Troubleshoot this issue';
errorBox.after(pilotHelpError);
const pilotHelpConflict = document.createElement('button');
pilotHelpConflict.className = 'secondary';
pilotHelpConflict.textContent = 'How to resolve variable conflicts';
pilotConflictList.after(pilotHelpConflict);

const pilotLicenseJump = document.createElement('button');
pilotLicenseJump.className = 'secondary';
pilotLicenseJump.textContent = 'Already purchased? Activate license';
ihPurchase.querySelector('.generator-hero').after(pilotLicenseJump);
pilotLicenseJump.addEventListener('click', () => {
  licenseKeyInput.focus({ preventScroll: true });
  ihActivation.scrollIntoView({ block: 'center' });
});
licenseKeyInput.type = 'password';
const pilotRevealKey = document.createElement('button');
pilotRevealKey.type = 'button';
pilotRevealKey.className = 'compact';
function maskPilotKey(mask) {
  licenseKeyInput.type = mask ? 'password' : 'text';
  pilotRevealKey.textContent = mask ? 'Show key' : 'Hide key';
}
maskPilotKey(true);
pilotRevealKey.addEventListener('click', () => maskPilotKey(licenseKeyInput.type === 'text'));
licenseKeyInput.after(pilotRevealKey);
const pilotAuxiliary = ['purchase', 'plans', 'help'];
let pilotReturn;
let pilotHelpSource;
// Capture before the shared header handler changes toolbar height.
for (const trigger of [helpBtn, plansBtn]) {
  trigger.addEventListener('click', () => {
    const origin = document.querySelector('.panel.active')?.id.slice(6);
    if (!['review', 'complete', 'generate'].includes(origin)) return;
    const region = origin === 'review' ? pilotReviewBody : ihById('panel-' + origin);
    pilotReturn = { origin, region, top: region.scrollTop, trigger: pilotHelpSource || trigger };
  }, true);
}
const standardPilotTab = activateTab;
activateTab = name => {
  const previous = document.querySelector('.panel.active')?.id.slice(6);
  if (previous === 'purchase') maskPilotKey(true);
  if (pilotAuxiliary.includes(name)) {
    if (!pilotReturn) {
      const origin = ['review','complete'].includes(previous) ? previous : 'generate';
      const region = origin === 'review' ? pilotReviewBody : ihById('panel-' + origin);
      pilotReturn = { origin, region, top: region.scrollTop, trigger: pilotHelpSource || (name === 'help' ? helpBtn : plansBtn) };
    }
    standardPilotTab(name);
    workflowToolbar.classList.add('visible');
    tabsContainer.classList.add('hidden');
    backToWorkflowsBtn.style.visibility = 'visible';
    const label = { review: 'review', complete: 'results', generate: 'setup' }[pilotReturn?.origin] || 'setup';
    backToWorkflowsBtn.textContent = '← Back to ' + label;
    purchaseBackBtn.textContent = 'Back to ' + label;
    const panel = ihById('panel-' + name);
    const heading = panel.querySelector('h2');
    heading.tabIndex = -1;
    panel.scrollTop = 0;
    if (name === 'help') showPilotTopic(pilotHelpSource ? 'help-troubleshooting' : 'help-start', false);
    heading.focus({ preventScroll: true });
    return;
  }
  pilotReturn = undefined;
  standardPilotTab(name);
};
function returnFromPilotPanel(event) {
  if (!pilotReturn) return;
  event?.stopImmediatePropagation();
  const { origin, region, top, trigger } = pilotReturn;
  workflowToolbar.classList.add('visible');
  tabsContainer.classList.remove('hidden');
  activateTab(origin === 'review' && !currentPreview ? 'generate' : origin);
  region.scrollTop = top;
  trigger.focus({ preventScroll: true });
}
for (const back of [backToWorkflowsBtn, purchaseBackBtn]) back.addEventListener('click', returnFromPilotPanel, true);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && pilotReturn && !document.querySelector('dialog[open]')) returnFromPilotPanel(event);
});
for (const button of [pilotHelpError, pilotHelpConflict]) {
  button.addEventListener('click', () => {
    pilotHelpSource = button;
    helpBtn.click();
    pilotHelpSource = undefined;
    const conflict = button === pilotHelpConflict;
    if (conflict) pilotConflictHelp.open = true;
    const target = conflict ? pilotConflictHelp.querySelector('summary') : pilotTrouble.querySelector('h2');
    target.tabIndex = conflict ? 0 : -1;
    target.focus();
    target.scrollIntoView({ block: 'center' });
  });
}

// Reuse stays read-only unless the user approves this separate repair.
const pilotLabelRepair = document.createElement('button');
pilotLabelRepair.type = 'button';
pilotLabelRepair.className = 'secondary';
pilotLabelRepair.hidden = true;
ihSummary.after(pilotLabelRepair);
const pilotRepairDialog = document.createElement('dialog');
pilotRepairDialog.className = 'pilot-label-dialog';
pilotRepairDialog.setAttribute('aria-labelledby', 'pilot-repair-heading');
pilotRepairDialog.innerHTML = `
  <h2 id="pilot-repair-heading">Review label fixes</h2>
  <p>Applying these fixes writes to Figma now. Only the listed label colors change. Fills, default labels and other foundations stay unchanged.</p>
  <div class="pilot-label-list"></div>
  <p>New labels keep the existing default label in passing modes. Changes to existing labels replace their color or alias only in the listed mode.</p>
  <p role="status"></p>
  <div class="pilot-label-actions">
    <button class="secondary" autofocus>Cancel</button>
    <button class="primary">Apply label fixes</button>
  </div>`;
document.body.append(pilotRepairDialog);
const repairConfirm = pilotRepairDialog.querySelector('.primary');
const repairCancel = pilotRepairDialog.querySelector('.secondary');
const repairNotice = pilotRepairDialog.querySelector('[role="status"]');
let repairingPreview;
function renderPilotLabelRepair() {
  const repairs = currentPreview?.foundationReuse?.labelRepairs || [];
  pilotLabelRepair.hidden = !repairs.length;
  pilotLabelRepair.textContent = 'Review ' + repairs.length + (repairs.length === 1 ? ' label fix' : ' label fixes');
}
pilotLabelRepair.onclick = () => {
  const fixes = currentPreview?.foundationReuse?.labelRepairs;
  if (!fixes?.length || !reviewedSettings) return;
  const list = pilotRepairDialog.querySelector('.pilot-label-list');
  list.replaceChildren();
  for (const fix of fixes) {
    const row = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = fix.label + ' · ' + fix.mode;
    const detail = document.createElement('span');
    detail.textContent = fix.before + ':1 → ' + fix.after + ':1 · ' + fix.color;
    const path = document.createElement('code');
    path.textContent = (fix.create ? 'Create ' : 'Update ') + fix.name;
    row.append(label, detail, path);
    list.append(row);
  }
  repairNotice.textContent = '';
  repairConfirm.disabled = false;
  repairCancel.disabled = false;
  pilotRepairDialog.showModal();
};
repairCancel.onclick = () => pilotRepairDialog.close();
pilotRepairDialog.oncancel = event => { if (repairingPreview !== undefined) event.preventDefault(); };
repairConfirm.onclick = () => {
  if (!currentPreview?.foundationReuse || !reviewedSettings || repairingPreview !== undefined) return;
  repairingPreview = previewRequestId;
  repairConfirm.disabled = repairCancel.disabled = true;
  repairNotice.textContent = 'Checking the file before updating labels…';
  parent.postMessage({pluginMessage:{
    type: 'repair-action-labels', previewRequestId, foundationRevision: currentPreview.foundationReuse.revision,
    generationModules: reviewedSettings.generationModules,
  }}, '*');
};
window.addEventListener('message', event => {
  const message = event.data?.pluginMessage;
  if (message?.type !== 'action-labels-result' || repairingPreview === undefined || message.previewRequestId !== repairingPreview) return;
  repairingPreview = undefined;
  pilotRepairDialog.close();
  if (message.previewRequestId !== previewRequestId) return;
  if (message.error) {
    activateTab('generate');
    showPilotFailure({message: message.error});
    return;
  }
  pilotLabelRepair.hidden = true;
  reviewTab.disabled = true;
  currentPreview = null;
  setCreationMode('preview');
  updateCreationProgress(10, 'Checking repaired labels…');
  appShell.classList.add('is-creating');
  activateTab('creating');
  requestPreview();
});

function mountBrandPresets() {
  const colors = [
    ['Crimson','DC2626'],['Coral','F97316'],['Amber','F59E0B'],['Gold','EAB308'],
    ['Lime','84CC16'],['Green','16A34A'],['Emerald','059669'],['Teal','0D9488'],
    ['Cyan','0891B2'],['Sky','0EA5E9'],['Blue','2563EB'],['Indigo','6366F1'],
    ['Violet','7C3AED'],['Purple','9333EA'],['Fuchsia','C026D3'],['Pink','EC4899'],
    ['Rose','E11D48'],['Wine','9F1239'],['Rust','C2410C'],['Sand','D6B994'],
    ['Sage','8CA88E'],['Mint','6EE7B7'],['Aqua','A8DADC'],['Ice','BAE6FD'],
    ['Periwinkle','A5B4FC'],['Lilac','C4B5FD'],['Blush','FDA4AF'],['Ivory','FFF7ED'],
    ['White','FFFFFF'],['Slate','64748B'],['Navy','172554'],['Ink','111827']
  ];
  const palettes = [
    ['Lagoon','0369A1','0D9488','99F6E4'],['Orchard','066511','FF9210','A8DADC'],
    ['Dusk','4338CA','DB2777','FDBA74'],['Clay','9A3412','3F6212','E7CBA9'],
    ['Iris','6D28D9','2563EB','C4B5FD'],['Coast','164E63','0891B2','FACC15']
  ];
  const panel = document.createElement('details');
  panel.className = 'brand-presets';
  panel.innerHTML = '<summary>Color presets <span aria-hidden="true"></span></summary><div class="brand-tools"><div role="group" aria-label="Color to change"></div><button type="button" hidden>Undo</button></div><div class="brand-swatches"></div><strong>Palettes · replaces all three colors</strong><div class="brand-trios"></div><div role="status"></div>';
  studioColorSection.querySelector('.color-grid').after(panel);
  const strip = panel.querySelector('summary span');
  const roles = panel.querySelector('[role=group]');
  const undo = panel.querySelector('.brand-tools > button');
  const status = panel.querySelector('[role=status]');
  const grid = panel.querySelector('.brand-swatches');
  let active = 0, previous;
  function chip(host,value) {
    const el = document.createElement('i');
    el.style.backgroundColor = '#' + value;
    host.append(el);
  }
  function action(host,label,fn) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label',label);
    button.onclick = fn;
    host.append(button);
    return button;
  }
  function refresh() {
    [...roles.children].forEach((button,index) => button.setAttribute('aria-pressed',String(index === active)));
    const role = ihColorFields[active][2];
    [...grid.children].forEach((button,index) => {
      const [name,value] = colors[index];
      button.title = role + ' · ' + name + ' #' + value;
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-pressed',String(ihColorFields[active][0].value.toUpperCase() === '#'+value));
    });
  }
  function apply(values,label) {
    const before = ihColorFields.map(([picker,field]) => [picker.value,field.value]);
    values.forEach(([value,text],index) => {
      const [picker,field] = ihColorFields[index];
      picker.value = value;
      picker.dispatchEvent(new Event('input',{bubbles:true}));
      picker.dispatchEvent(new Event('change',{bubbles:true}));
      if (text !== undefined) { field.value = text; field.ihValidate(); }
    });
    previous = before;
    undo.hidden = false;
    status.textContent = label;
    refresh();
  }
  undo.onclick = () => {
    apply(previous,'Previous colors restored.');
    undo.hidden = true;
    roles.children[active].focus();
  };
  ihColorFields.forEach(([picker,field,name],index) => {
    const select = () => { active = index; refresh(); };
    action(roles,name,select).textContent = name;
    for (const control of [picker,field]) {
      control.addEventListener('focus',select);
      control.addEventListener('input',() => { undo.hidden = true; status.textContent = ''; refresh(); });
      control.addEventListener('change',refresh);
    }
  });
  for (const [name,value] of colors) {
    const button = action(grid,name,() => {
      const values = [];
      values[active] = ['#'+value];
      apply(values,ihColorFields[active][2] + ' updated to ' + name + ' · #' + value);
    });
    chip(button,value);
  }
  for (const [,value] of colors.slice(0,16).filter((_,i)=>i%2===0)) chip(strip,value);
  for (const [name,...values] of palettes) {
    const button = action(panel.querySelector('.brand-trios'),name + ' · #' + values.join(' #'),() =>
      apply(values.map(value=>['#'+value]),name + ' applied to all three colors.'));
    const bar = document.createElement('span');
    button.append(bar,name);
    values.forEach(value=>chip(bar,value));
  }
  panel.addEventListener('toggle',refresh);
  refresh();
}
mountBrandPresets();
