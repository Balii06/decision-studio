function pilotHealthReport(rows) {
  const measured = rows.filter(row => row.total > 0);
  const mean = measured.reduce((sum,row) => sum + row.good / row.total, 0) / measured.length;
  return { rows, score: measured.length ? Math.floor(100 * mean) : null };
}

function pilotHealthRow(label, checks, advice, unknown = 'No data available') {
  const known = checks.filter(value => typeof value === 'boolean');
  const good = known.filter(Boolean).length;
  return { label, good, total: known.length, note: !known.length ? unknown : good < known.length ? advice : '' };
}

function pilotPreviewReport(preview, pro, fonts, available) {
  const modes = pro ? ['light','dark'] : ['light'];
  const collections = (preview.collections || []).filter(c => pro || !c.name.includes('Component Tokens'));
  const families = preview.foundationReuse ? [] : ['display','body','mono'].map(role => fonts?.[role]).filter(Boolean);
  const missing = families.filter(name => !available?.has(name));
  const rows = [
    pilotHealthRow(pro ? 'Contrast · Light and Dark' : 'Contrast · Light',
      (preview.contrast || []).flatMap(c => modes.map(mode => c[mode+'Pass'])), 'Review the flagged color pairs below.'),
    pilotHealthRow('Resolved color mappings', (preview.mappings || []).flatMap(m => modes.map(mode =>
      /^#?[a-f0-9]{6}$/i.test(m[mode+'Hex'] || ''))), 'Check the color values in your mappings.'),
    pilotHealthRow('Conflict-free collections', collections.map(c => Number.isFinite(c.conflicts) ? c.conflicts === 0 : null),
      'Resolve variable conflicts in Figma.'),
    pilotHealthRow('Available font roles', available?.size ? families.map(name => available.has(name)) : [],
      'Choose available replacements for ' + [...new Set(missing)].join(', ') + '.', preview.foundationReuse ? 'Using existing styles' : 'Font list unavailable')
  ];
  if (preview.componentLibraryScope) {
    const icons = preview.iconPreflight;
    const ready = !preview.iconPreflightPending && !preview.iconPreflightError;
    rows.push(pilotHealthRow('Icon availability', ready && icons?.missing ? [icons.missing.length === 0] : [],
      'Review missing icons.', preview.iconPreflightPending ? 'Checking icons…' : 'Icons unchecked'));
  }
  return pilotHealthReport(rows);
}

function pilotLibraryReport(qa) {
  const coverage = qa.bindingCoverage;
  function count(label,total,good,advice) {
    if (!(total > 0 && good >= 0 && good <= total)) return pilotHealthRow(label, [], advice);
    return { label, total, good, note: good < total ? advice : '' };
  }
  const zero = n => Number.isFinite(n) ? n === 0 : null;
  const rules = [
    [qa.missingComponentSets?.length,'missing sets'], [qa.duplicateVariants,'duplicate variants'],
    [qa.verticalHugIssues,'container sizing'], [qa.unresolvedIcons,'missing icons'],
    [qa.effectStylesChecked ? qa.detachedEffectStyles : null,'effect styles'],
    [qa.compositionChecks ? qa.compositionIssues?.length : null,'template composition'],
    [qa.detailedChecks ? qa.detailedErrors : null,'component errors'],
    [qa.detailedChecks ? qa.detailedWarnings : null,'component warnings']
  ];
  return pilotHealthReport([
    count('Attached text styles',qa.textLayersChecked,qa.textLayersChecked-qa.detachedTextStyles,'Reconnect detached text styles.'),
    count('Typography variables',coverage?.typography,coverage?.typographyBound ?? 0,'Check family, weight, size, line height and tracking in the local text styles.'),
    count('Bound corners',coverage?.radii,coverage?.radiiBound ?? 0,'Bind positive corner radii to radius variables.'),
    count('Bound solid paints',coverage?.paints,coverage?.paints-qa.unboundColorPaints,'Bind solid fills and strokes to variables.'),
    count('Bound padding and gaps',coverage?.spacing,coverage?.spacingBound,'Bind positive spacing values. ' + (coverage?.examples?.[0] || '')),
    pilotHealthRow('Component rules',rules.map(([n]) => zero(n)), 'Review ' + rules.filter(([n]) => n > 0).map(([,label]) => label).join(', ') + '.'),
    pilotHealthRow('Accessibility',qa.accessibilityChecks ? [zero(qa.accessibilityBlockingIssues),zero(qa.accessibilityWarnings)] : [],
      'Review accessibility findings in the QA report.', 'No accessibility checks run')
  ]);
}

let pilotHealthFonts;
function pilotRenderHealth(anchor,id,title,report,description,guide) {
  let panel = document.getElementById(id);
  if (!panel) {
    panel = document.createElement('details');
    panel.id = id;
    panel.className = 'pilot-health';
    panel.append(document.createElement('summary'),document.createElement('div'));
    anchor.after(panel);
  }
  panel.hidden = false;
  const summary = panel.firstElementChild;
  const body = panel.lastElementChild;
  function add(parent,tag,text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }
  summary.replaceChildren();
  add(summary,'strong',title);
  if (report.rows.some(row => row.good < row.total)) add(summary,'span','Fix issues');
  const meter = add(summary,'progress','');
  meter.max = 100;
  meter.value = report.score || 0;
  meter.setAttribute('aria-hidden','true');
  add(summary,'b',report.score === null ? 'Unchecked' : report.score + '/100');
  body.replaceChildren();
  for (const row of report.rows) {
    const line = add(body,'div','');
    add(line,'span',row.label);
    add(line,'b',row.total ? row.good + ' / ' + row.total : 'Unchecked');
    if (row.note) add(line,'small',row.note);
    if (row.good < row.total || row.note === 'Icons unchecked') guide(line,row);
  }
  add(body,'small',description + ' Each measured row counts equally. Unchecked rows are excluded.');
}

function renderPilotPreviewHealth() {
  if (!currentPreview) return;
  pilotRenderHealth(ihSummary,'pilot-preview-health','Preview health',
    pilotPreviewReport(currentPreview,currentGeneratorTier === 'pro',reviewedSettings?.fonts,pilotHealthFonts),
    'Counts show passing checks. Component bindings and spacing are checked after library generation.', pilotGuidePreview);
}

function renderPilotLibraryHealth(output) {
  if (!output.componentLibraryQa || !(output.componentLibraryCount || output.componentLibraryPageName)) {
    const old = document.getElementById('pilot-library-health');
    if (old) old.hidden = true;
    return;
  }
  pilotRenderHealth(ihById('inhouse-complete-stats'),'pilot-library-health','Library health at generation',
    pilotLibraryReport(output.componentLibraryQa),
    'Accessibility checks for zero blockers and zero warnings. Regenerate to refresh after repairs.', (line,row) => pilotGuideLibrary(line,row,output.componentLibraryQa));
}

window.addEventListener('message', event => {
  const message = event.data?.pluginMessage;
  if (message?.type !== 'font-families') return;
  pilotHealthFonts = new Set(message.families || []);
  if (currentPreview) renderPilotPreviewHealth();
});

function pilotAction(host,label,run) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary pilot-guide-action';
  button.textContent = label;
  button.onclick = run;
  host.append(button);
  return button;
}

function pilotJump(target) {
  for (let el = target; el; el = el.parentElement) {
    if (el.tagName === 'DETAILS') el.open = true;
  }
  if (target.tabIndex < 0) target.tabIndex = -1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'center'});
}

function pilotGuidePreview(line,row) {
  if (row.label.startsWith('Contrast')) {
    const repair = currentPreview.foundationReuse?.labelRepairs?.length;
    pilotAction(line,repair ? 'Review label fixes' : 'Review pairs',() =>
      repair ? pilotLabelRepair.click() : pilotJump(contrastList));
  } else if (row.label === 'Conflict-free collections') {
    pilotAction(line,'Show conflicts',() => pilotJump(pilotConflictList.childElementCount ? pilotConflictList : pilotHelpConflict));
  } else if (row.label === 'Resolved color mappings' && !ihMappingDetails.hidden) {
    pilotAction(line,'Review mappings',() => pilotJump(ihMappingDetails.querySelector('summary')));
  } else if (row.label === 'Available font roles') {
    pilotAction(line,'Change fonts',() => {
      activateTab('generate');
      pilotJump([displayFont,bodyFont,monoFont].find(field => !pilotHealthFonts.has(field.value)) || displayFont);
    });
  } else if (row.label === 'Icon availability') {
    if (currentPreview.iconPreflightError) pilotAction(line,'Retry icon check',() => ihById('retry-icon-preview').click());
    else if (!ihIconReport.hidden) pilotAction(line,'Review icons',() => pilotJump(ihIconReport.querySelector('summary')));
  }
}

function pilotGuideLibrary(line,row,qa) {
  const coverage = qa.bindingCoverage;
  const spacing = row.label === 'Bound padding and gaps';
  const sizing = row.label === 'Component rules' ? coverage?.sizingIssues
    : row.label === 'Bound corners' ? coverage?.radiusIssues
    : row.label === 'Typography variables' ? coverage?.typographyIssues : undefined;
  const ids = sizing?.length ? sizing.map(issue => issue.id) : spacing ? coverage?.spacingNodes : row.label === 'Bound solid paints' ? coverage?.paintNodes : null;
  if (ids?.length) {
    ids.forEach((id,index) => {
      const group = document.createElement('div');
      group.className = 'pilot-layer-target';
      group.textContent = sizing?.length ? sizing[index].label : spacing ? coverage.examples[index] : 'Unbound paint · layer ' + (index+1);
      pilotAction(group,'Select in Figma',() => parent.postMessage({pluginMessage:{type:'inhouse-select-qa-finding',nodeIds:[id]}},'*'));
      line.append(group);
    });
  }
  if (row.label === 'Accessibility') {
    for (const issue of (qa.accessibilityIssues || []).slice(0,5)) {
      const note = document.createElement('small');
      note.textContent = issue;
      line.append(note);
    }
    pilotAction(line,'View QA report',() => pilotJump(ihById('inhouse-result-details')));
  } else if (!spacing && !sizing?.length && qa.findings?.length) {
    pilotAction(line,'Review findings',() => {
      const filter = ihFindings.querySelector('select');
      if (filter) {
        filter.value = 'all';
        filter.dispatchEvent(new Event('change'));
      }
      const index = ihLastFindings?.findings?.findIndex(f => row.label === 'Attached text styles'
        ? f.repair === 'text-style' || /text style/i.test(f.message)
        : row.label === 'Bound solid paints' ? /solid (fill|stroke)/i.test(f.message) : true);
      pilotJump(ihFindings.querySelectorAll('.ih-finding')[index] || ihFindings);
    });
  } else if (!ids?.length && !spacing) {
    pilotAction(line,'View QA report',() => pilotJump(ihById('inhouse-result-details')));
  }
}

function pilotFindingAction(row,finding) {
  const name = {'text-style':'Reconnect style','text-height':'Fix text height','skeleton-height':'Fix skeleton height'}[finding.repair];
  if (!name || !ihFindingsPageName) return;
  const button = pilotAction(row,name,() => {
    for (const action of ihFindings.querySelectorAll('.pilot-guide-action,#ih-fix-findings')) action.disabled = true;
    ihById('ih-repair-status').textContent = 'Rechecking this layer and applying the selected fix…';
    button.textContent = 'Fixing…';
    parent.postMessage({pluginMessage:{type:'pilot-repair-one',pageName:ihFindingsPageName,
      nodeIds:[finding.nodeId],repairKind:finding.repair}},'*');
  });
  button.setAttribute('aria-label',name + ' for ' + finding.layer + ' in ' + finding.component);
}

ihFindings.addEventListener('click',event => {
  if (event.target.id === 'ih-fix-findings') {
    for (const button of ihFindings.querySelectorAll('.pilot-guide-action')) button.disabled = true;
  }
});
window.addEventListener('message',event => {
  if (event.data?.pluginMessage?.type !== 'inhouse-repair-result') return;
  const status = ihById('ih-repair-status') || ihFindings.querySelector('[role=status]');
  if (status) pilotJump(status);
});
