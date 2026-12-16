// Runs inside the interactive preview's shadow root. All state is local to the demo.
const playground = (() => {
  const panel = get('.playground');
  panel.innerHTML = `
    <div class="pg-title">
      <h1>Component playground</h1>
      <p>Try the controls or pin a state to inspect your colors.</p>
    </div>
    <section class="pg-actions">
      <div class="row">
        <h2>Buttons</h2>
        <select aria-label="Button state" class="pg-state">
          <option value="live">Interactive</option><option value="hover">Hover</option>
          <option value="active">Pressed</option><option value="focus">Focus</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>
      <div class="pg-buttons">
        <button data-variant="primary">Primary</button>
        <button data-variant="secondary">Secondary</button>
        <button data-variant="tertiary">Tertiary</button>
      </div>
      <div class="pg-token"><i aria-hidden="true"></i><code></code><b></b></div>
    </section>
    <section class="pg-fields">
      <h2>Form fields</h2>
      <label for="pg-name">Project name</label>
      <input id="pg-name" placeholder="Enter a project name" maxlength="48" aria-describedby="pg-hint" required>
      <p id="pg-hint" role="status"></p>
      <label for="pg-access">Access</label>
      <select id="pg-access"><option>Team only</option><option>Anyone with the link</option><option>Private</option></select>
      <button class="primary pg-check">Validate fields</button>
    </section>
    <section class="pg-options">
      <h2>Selection controls</h2>
      <label>Notifications<input type="checkbox" role="switch" checked></label>
      <label>Weekly digest<input type="checkbox" checked></label>
      <label>Send reminders<input type="checkbox"></label>
    </section>
    <section class="pg-status">
      <h2>Status badges</h2>
      <div class="pg-badges" role="group" aria-label="Select a status">
        <button data-status="success">Success</button><button data-status="warning">Warning</button>
        <button data-status="error">Error</button><button data-status="info">Info</button>
      </div>
      <p role="status"></p>
    </section>`;
  const find = selector => panel.querySelector(selector);
  const state = find('.pg-state');
  const buttons = [...panel.querySelectorAll('[data-variant]')];
  const badges = [...panel.querySelectorAll('[data-status]')];
  const project = find('#pg-name');
  const access = find('#pg-access');
  const hint = find('#pg-hint');
  const [notifications, digest, reminders] = panel.querySelectorAll('input[type=checkbox]');
  let selected = buttons[0];
  let activeMode = 'light';
  let palette;
  const read = path => palette?.get(path)?.[activeMode + 'Hex'];
  function inspect(button, interaction = 'default') {
    selected = button;
    const pinned = state.value;
    const visual = pinned === 'live' ? interaction : pinned;
    const family = button.dataset.variant;
    const path = visual === 'focus' ? 'border/focus' : visual === 'disabled' ? 'background/muted'
      : 'action/' + family + '/' + visual;
    const value = read(path);
    find('.pg-token code').textContent = path;
    find('.pg-token b').textContent = value || 'Fallback';
    find('.pg-token i').style.background = value || 'var(--muted)';
  }
  function applyState() {
    panel.dataset.state = state.value;
    for (const button of buttons) button.disabled = state.value === 'disabled';
    inspect(selected);
  }
  for (const button of buttons) {
    button.onpointerenter = () => inspect(button, 'hover');
    button.onpointerdown = () => inspect(button, 'active');
    button.onpointerup = () => inspect(button, 'hover');
    button.onpointerleave = () => inspect(button, button.matches(':focus-visible') ? 'focus' : 'default');
    button.onfocus = () => inspect(button, button.matches(':focus-visible') ? 'focus' : 'hover');
    button.onblur = () => inspect(button);
    button.onkeydown = event => { if (['Enter',' '].includes(event.key)) inspect(button, 'active'); };
    button.onkeyup = () => inspect(button, 'focus');
  }
  state.onchange = applyState;
  function validate() {
    const valid = project.value.trim().length >= 3;
    project.setAttribute('aria-invalid', String(!valid));
    hint.textContent = valid ? 'Looks good · ' + access.value : 'Enter at least 3 characters.';
    if (!valid) project.focus();
  }
  function clearValidation() {
    project.removeAttribute('aria-invalid');
    hint.textContent = 'Use at least 3 characters.';
  }
  project.oninput = clearValidation;
  project.onkeydown = event => { if (event.key === 'Enter') validate(); };
  find('.pg-check').onclick = validate;
  access.onchange = () => { if (project.getAttribute('aria-invalid') === 'false') validate(); };
  function syncOptions() {
    digest.disabled = reminders.disabled = !notifications.checked;
  }
  notifications.onchange = syncOptions;
  function selectBadge(badge) {
    for (const button of badges) button.setAttribute('aria-pressed',String(button === badge));
    const key = badge.dataset.status;
    const note = find('.pg-status p');
    note.textContent = {success:'Changes saved.',warning:'Review pending.',error:'Could not save.',info:'Update available.'}[key];
    note.style.color = 'var(--' + key + '-text)';
    note.style.background = 'var(--' + key + '-subtle)';
  }
  badges.forEach(button => button.onclick = () => selectBadge(button));
  function theme(mode, colors) {
    activeMode = mode;
    palette = colors;
    const set = (node, prop, path, fallback) => {
      const value = read(path);
      node.style.setProperty('--' + prop, /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback);
    };
    for (const button of buttons) {
      const base = 'action/' + button.dataset.variant + '/';
      set(button,'fill',base + 'default','var(--brand)');
      set(button,'ink',base + 'on-primary','var(--on)');
      for (const key of ['hover','active']) {
        set(button,'fill-' + key,base + key,'var(--fill)');
        set(button,'ink-' + key,base + 'on-' + key,'var(--ink)');
      }
    }
    for (const badge of badges) {
      const name = badge.dataset.status;
      for (const key of ['text','subtle']) {
        set(panel,name + '-' + key,'status/' + name + '/' + key,key === 'text' ? 'var(--text)' : 'var(--muted)');
      }
      badge.style.color = 'var(--' + name + '-text)';
      badge.style.background = 'var(--' + name + '-subtle)';
    }
    set(panel,'disabled-ink','text/disabled','var(--sub)');
    inspect(selected);
  }
  function reset() {
    selected = buttons[0];
    state.value = 'live';
    applyState();
    project.value = '';
    access.selectedIndex = 0;
    clearValidation();
    notifications.checked = digest.checked = true;
    reminders.checked = false;
    syncOptions();
    selectBadge(badges[0]);
    panel.scrollTop = 0;
  }
  return { theme, reset, show(visible) { panel.hidden = !visible; } };
})();
