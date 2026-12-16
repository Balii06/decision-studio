// Compare exactly the same content in both modes. Only the demo state is shared.
const comparison = (() => {
  const panel = get('.comparison');
  const pairs = [
    ['Heading', 'text/primary', 'surface/default'],
    ['Body text', 'text/secondary', 'surface/default'],
    ['Primary button', 'action/primary/on-primary', 'action/primary/default'],
    ['Button hover', 'action/primary/on-hover', 'action/primary/hover'],
    ['Button pressed', 'action/primary/on-active', 'action/primary/active'],
    ['Success badge', 'status/success/text', 'status/success/subtle']
  ];
  panel.innerHTML = `
    <div class="compare-intro">
      <div><h1>Compare themes</h1><p>Try either card. Both update together.</p></div>
      <label>Inspect<select aria-label="Compare color pair"></select></label>
    </div>
    <div class="compare-grid"></div>
    <div class="pair-summary"><span role="status"></span><button>Show issue</button></div>
    <p class="compare-note">The 4.5:1 target applies to the selected text pair only.</p>`;
  const picker = panel.querySelector('select');
  pairs.forEach(([label]) => picker.add(new Option(label)));
  const columns = ['light','dark'].map(mode => {
    const column = document.createElement('article');
    const label = mode === 'light' ? 'Light' : 'Dark';
    column.dataset.theme = mode;
    column.setAttribute('aria-label', label + ' theme');
    column.innerHTML = `
      <div class="compare-heading"><h2></h2>
        <button class="save" aria-label="Favorite project" aria-pressed="false">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M12 3l2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"/>
          </svg>
        </button>
      </div>
      <section class="project">
        <svg class="art" viewBox="0 0 240 74" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path fill="var(--brand)" d="M0 0h240v74H0z"/>
          <circle cx="170" cy="20" r="35" fill="var(--accent)"/>
          <path fill="var(--third,var(--on))" d="M0 0q55 0 110 50T240 0v74H0z"/>
          <path fill="none" stroke="var(--on)" stroke-width="1.4" d="M-10 50Q33 85 81 28T166 33T250 8M-10 58Q33 93 81 36T166 41T250 16M-10 66Q33 101 81 44T166 49T250 24"/>
        </svg>
        <div class="project-copy">
          <span class="project-status"></span>
          <h3>Brand launch</h3>
          <p>Review the final palette and type styles.</p>
          <button class="project-action"></button>
        </div>
      </section>
      <div class="pair-values">
        <div><i></i><code></code></div><div><i></i><code></code></div>
        <strong role="status"></strong>
      </div>`;
    column.querySelector('h2').textContent = label;
    panel.querySelector('.compare-grid').append(column);
    return column;
  });
  let saved = false;
  let done = false;
  function syncCards() {
    for (const column of columns) {
      column.querySelector('.save').setAttribute('aria-pressed',String(saved));
      column.querySelector('.project-status').textContent = done ? '✓ Complete' : '✓ On track';
      column.querySelector('.project-action').textContent = done ? 'Reopen task' : 'Mark complete';
    }
  }
  const summary = panel.querySelector('.pair-summary');
  const jump = summary.querySelector('button');
  const issues = [];
  function summarize() {
    issues.length = 0;
    let checks = 0;
    let failed = 0;
    pairs.forEach(([,fg,bg], index) => {
      for (const mode of ['lightHex','darkHex']) {
        const first = colors.get(fg)?.[mode];
        const second = colors.get(bg)?.[mode];
        if (![first,second].every(value => /^#[a-f0-9]{6}$/i.test(value || ''))) continue;
        checks++;
        if (contrastRatio(first,second) < 4.5) {
          failed++;
          if (!issues.includes(index)) issues.push(index);
        }
      }
    });
    const missing = pairs.length * 2 - checks;
    summary.querySelector('span').textContent = (checks - failed) + ' of ' + checks + ' text checks passed' +
      (failed ? ' · ' + failed + ' to review' : '') + (missing ? ' · ' + missing + ' unavailable' : '');
    summary.classList.toggle('has-issues', failed > 0);
    jump.hidden = !issues.length;
  }
  jump.onclick = () => {
    picker.selectedIndex = issues[(issues.indexOf(picker.selectedIndex) + 1) % issues.length];
    inspectPair();
    picker.focus();
  };
  function inspectPair() {
    const [label, foreground, background] = pairs[picker.selectedIndex];
    jump.textContent = issues.includes(picker.selectedIndex) ? (issues.length > 1 ? 'Next issue' : 'View selection') : 'Show issue';
    const fill = { 'Button hover':'hover', 'Button pressed':'pressed' }[label] || 'brand';
    for (const column of columns) {
      const mode = column.dataset.theme;
      const values = [foreground, background].map(path => colors.get(path)?.[mode + 'Hex']);
      const valid = values.every(value => /^#[a-f0-9]{6}$/i.test(value || ''));
      column.style.setProperty('--compare-ink', fill === 'brand' ? 'var(--on)' : 'var(--on-' + fill + ')');
      column.style.setProperty('--compare-fill', 'var(--' + fill + ')');
      column.querySelectorAll('.pair-values div').forEach((row, index) => {
        const path = index ? background : foreground;
        row.querySelector('i').style.background = values[index] || 'transparent';
        row.querySelector('code').textContent = values[index] || 'Unavailable';
        row.title = path;
        row.querySelector('code').setAttribute('aria-label',path + ' ' + row.querySelector('code').textContent);
      });
      const result = column.querySelector('.pair-values strong');
      if (!valid) { delete result.dataset.pass; result.textContent = 'Pair unavailable'; continue; }
      const ratio = contrastRatio(values[0],values[1]);
      const shown = (Math.floor(ratio * 100) / 100).toFixed(2);
      result.textContent = shown + ':1 · ' + (ratio >= 4.5 ? 'Pass' : 'Review');
      result.dataset.pass = String(ratio >= 4.5);
    }
    panel.querySelector('.compare-note').textContent = foreground + ' on ' + background + ' · 4.5:1 text target';
  }
  for (const column of columns) {
    column.querySelector('.save').onclick = () => { saved = !saved; syncCards(); };
    column.querySelector('.project-action').onclick = () => { done = !done; syncCards(); };
  }
  picker.onchange = inspectPair;
  return {
    reset() {
      saved = done = false;
      picker.selectedIndex = 2;
      syncCards();
      if (!panel.hidden) inspectPair();
      panel.scrollTop = 0;
    },
    show(visible) {
      panel.hidden = !visible;
      if (!visible) return;
      for (const column of columns) applyPreviewColors(column,column.dataset.theme);
      summarize();
      syncCards();
      inspectPair();
    }
  };
})();
