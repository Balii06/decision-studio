// Review-only example. Keep all sample records inside the dialog.
(() => {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'secondary pilot-dashboard-launch';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.append(ihIcon('layers'), document.createTextNode('Interactive previews'));
  const titleRow = document.createElement('div');
  titleRow.className = 'pilot-review-title-row';
  const title = ihById('review-title');
  title.before(titleRow);
  titleRow.append(title, trigger);

  const host = document.createElement('div');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>/* DASHBOARD_STYLES */</style>
    <dialog aria-labelledby="dash-title">
      <header>
        <strong id="dash-title">Preview</strong>
        <select class="screen" aria-label="Preview screen">
          <option value="dashboard">Dashboard</option><option value="compare">Compare themes</option><option value="mobile">Mobile app</option><option value="components">Components</option><option value="login">Log in</option><option value="signup">Sign up</option>
        </select>
        <div class="modes" role="group" aria-label="Preview theme">
          <button data-mode="light">Light</button><button data-mode="dark">Dark</button>
        </div>
        <button class="close" aria-label="Close preview" autofocus>✕</button>
      </header>
      <div class="canvas">
        <div class="intro"><div><small>STUDIO / WORKSPACE</small><h1>Team overview</h1></div>
          <button class="primary add" aria-expanded="false" aria-controls="task-entry">＋ Add task</button>
        </div>
        <form id="task-entry" hidden>
          <input aria-label="New sample task" placeholder="Task name" maxlength="64" required>
          <button class="primary">Add</button><button type="button" class="cancel">Cancel</button>
        </form>
        <div class="metrics" aria-live="polite">
          <div>All tasks<strong></strong></div><div>Open<strong></strong></div><div>Completed<strong></strong></div>
        </div>
        <section class="chart">
          <div class="row"><h2>Focus hours</h2><select aria-label="Time range"><option>This week</option><option>Last week</option></select></div>
          <output aria-live="polite"></output>
          <div class="bars" role="group" aria-label="Hours by day"></div>
        </section>
        <section class="tasks">
          <div class="row"><h2>Team tasks</h2><select aria-label="Filter tasks"><option>All tasks</option><option>Open</option><option>Completed</option></select></div>
          <ul></ul><p class="empty" hidden>No tasks in this view.</p>
        </section>
      </div>
      <div class="account" hidden>
        <div class="account-card">
          <aside>
            <div class="wordmark"><span aria-hidden="true">✳</span> Orbit</div>
            <svg aria-hidden="true" viewBox="0 0 200 205" fill="none">
              <circle cx="100" cy="101" r="84" fill="var(--brand)"/>
              <circle cx="100" cy="101" r="58" fill="var(--accent)"/>
              <circle cx="100" cy="101" r="28" fill="var(--third,var(--on))"/>
              <g transform="rotate(-34 100 101)" stroke="var(--text)" stroke-width="1.5">
                <ellipse cx="100" cy="101" rx="109" ry="32"/>
                <circle cx="45" cy="129" r="7" fill="var(--surface)"/>
              </g>
            </svg>
            <small>TEAM WORKSPACE</small>
          </aside>
          <div class="account-content">
            <h1 tabindex="-1"></h1>
            <p class="notice">Use sample details only. This demo stays local.</p>
            <form id="account-form" method="dialog" novalidate autocomplete="off">
              <div class="field" hidden>
                <label for="demo-name">Name</label>
                <input id="demo-name" maxlength="48" placeholder="Alex Morgan" aria-describedby="name-error">
                <p id="name-error" hidden></p>
              </div>
              <div class="field">
                <label for="demo-email">Email</label>
                <input id="demo-email" type="email" placeholder="alex@example.com" aria-describedby="email-error" required>
                <p id="email-error" hidden></p>
              </div>
              <div class="field">
                <label for="demo-password">Sample password</label>
                <div class="secret">
                  <input id="demo-password" type="password" placeholder="8+ characters" autocomplete="new-password" aria-describedby="password-error" required>
                  <button type="button" class="reveal" aria-label="Show sample password">Show</button>
                </div>
                <p id="password-error" hidden></p>
              </div>
              <button class="primary submit"></button>
              <button type="button" class="fill">Fill sample details</button>
            </form>
            <div class="success" hidden>
              <p role="status"></p>
              <button class="primary visit">Open dashboard</button>
            </div>
            <button class="switch"></button>
          </div>
        </div>
      </div>
      <div class="mobile" hidden>
        <div class="phone">
          <div class="phone-status" aria-hidden="true">
            <span>9:41</span><i></i>
            <svg viewBox="0 0 50 14" width="50" height="14" fill="currentColor">
              <path d="M0 11V9h2v2zm4 0V7h2v4zm4 0V5h2v6zm4 0V3h2v8zM17 5q6-6 12 0l-6 7z"/>
              <rect x="32" y="3" width="15" height="8" rx="2" fill="none" stroke="currentColor"/>
              <path d="M34 5h11v4H34zm15 1h1v2h-1z"/>
            </svg>
          </div>
          <div class="phone-body">
            <div class="row"><div class="wordmark"><span aria-hidden="true">✳</span> Orbit</div><b class="avatar">AM</b></div>
            <h1>My day</h1>
            <div class="goal" aria-live="polite">
              <div><strong>Daily progress</strong><p></p></div>
              <div class="ring"><b></b></div>
            </div>
            <div class="row task-heading"><h2>Today's tasks</h2><button class="primary phone-add" aria-expanded="false" aria-controls="phone-form">＋ Add task</button></div>
            <form id="phone-form" method="dialog" hidden>
              <input maxlength="64" aria-label="Mobile task name" placeholder="Task name" required>
              <button class="primary">Add</button><button type="button">Cancel</button>
            </form>
            <div class="phone-tasks"></div>
            <p class="phone-empty" hidden></p>
          </div>
          <nav aria-label="Mobile task views">
            <button data-view="all"><svg viewBox="0 0 24 24"><path d="M3 10l9-7 9 7v10h-6v-7H9v7H3z"/></svg>Today</button>
            <button data-view="open"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>Open</button>
            <button data-view="done"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M7 12l3 3 7-7"/></svg>Done</button>
          </nav>
        </div>
      </div>
      <div class="playground" hidden></div>
      <div class="comparison" hidden></div>
      <footer><span>Sample data only. Changes reset on close.</span><button class="reset">Reset demo</button></footer>
    </dialog>`;
  const get = selector => root.querySelector(selector);
  const dialog = get('dialog');
  const form = get('form');
  const entry = get('input');
  const filter = get('.tasks select');
  const range = get('.chart select');
  const chartReadout = get('output');
  let tasks = [];
  let colors;
  let selectedDay = -1;
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const hours = [[4, 6, 3.5, 7, 5.5, 2, 1], [3, 4, 6, 4.5, 3, 1, 2]];
  /* COMPONENT_PLAYGROUND */
  /* THEME_COMPARISON */
  function theme(mode) {
    if (currentGeneratorTier !== 'pro') mode = 'light';
    playground.theme(mode, colors);
    for (const button of root.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      button.disabled = button.dataset.mode === 'dark' && currentGeneratorTier !== 'pro';
      button.title = button.disabled ? 'Dark preview requires Pro' : '';
    }
    applyPreviewColors(dialog, mode);
  }
  function applyPreviewColors(target, mode) {
    target.style.colorScheme = mode;
    for (const [property, name] of Object.entries({
      page:'background/subtle', surface:'surface/default', muted:'surface/subtle',
      text:'text/primary', sub:'text/secondary', line:'border/default', focus:'border/focus',
      brand:'action/primary/default', hover:'action/primary/hover', pressed:'action/primary/active',
      'on-hover':'action/primary/on-hover', 'on-pressed':'action/primary/on-active',
      on:'action/primary/on-primary', tint:'action/primary/subtle', accent:'action/secondary/default',
      success:'status/success/text', good:'status/success/subtle',
      third:'action/tertiary/default', error:'status/error/text', link:'text/link'
    })) {
      const hex = colors.get(name)?.[mode + 'Hex'];
      if (/^#[0-9a-f]{6}$/i.test(hex || '')) target.style.setProperty('--' + property, hex);
      else target.style.removeProperty('--' + property);
    }
  }
  function drawChart() {
    const values = hours[range.selectedIndex];
    const total = values.reduce((a,b) => a+b, 0);
    const bars = get('.bars');
    bars.replaceChildren();
    function selectDay(index) {
      selectedDay = index;
      chartReadout.textContent = index < 0 ? total + ' h total' : days[index] + ' · ' + values[index] + ' h of ' + total + ' h';
      [...bars.children].forEach((button,i) => button.setAttribute('aria-pressed',String(index === i)));
    }
    values.forEach((value,index) => {
      const button = document.createElement('button');
      button.setAttribute('aria-label',days[index] + ', ' + value + ' hours');
      button.style.setProperty('--height', value / 8 * 100 + '%');
      button.textContent = days[index];
      button.addEventListener('click', () => selectDay(index === selectedDay ? -1 : index));
      bars.append(button);
    });
    selectDay(-1);
  }
  function updateCounts() {
    const complete = tasks.filter(task => task.done).length;
    root.querySelectorAll('.metrics strong').forEach((span,i) => {
      span.textContent = [tasks.length, tasks.length - complete, complete][i];
    });
  }
  function drawTasks() {
    updateCounts();
    const list = get('ul');
    list.replaceChildren();
    for (const task of tasks) {
      if (filter.selectedIndex && filter.selectedIndex !== (task.done ? 2 : 1)) continue;
      const row = document.createElement('li');
      row.innerHTML = '<label><input type="checkbox"><span></span></label><small></small>';
      const checkbox = row.querySelector('input');
      checkbox.checked = task.done;
      row.querySelector('span').textContent = task.name;
      row.querySelector('small').textContent = task.done ? 'Completed' : 'Open';
      checkbox.addEventListener('change', () => {
        task.done = checkbox.checked;
        if (!filter.selectedIndex) {
          row.querySelector('small').textContent = task.done ? 'Completed' : 'Open';
          updateCounts();
          return;
        }
        const index = [...list.children].indexOf(row);
        drawTasks();
        const next = list.children[Math.min(index,list.children.length-1)];
        (next?.querySelector('input') || filter).focus({preventScroll:true});
      });
      list.append(row);
    }
    get('.empty').hidden = Boolean(list.children.length);
  }
  function toggleEntry(show) {
    form.hidden = !show;
    get('.add').setAttribute('aria-expanded',String(show));
    entry.value = '';
    if (show) entry.focus();
  }
  const phone = get('.mobile');
  const phoneBody = get('.phone-body');
  const phoneForm = get('#phone-form');
  const phoneInput = get('#phone-form input');
  const phoneAdd = get('.phone-add');
  const phoneList = get('.phone-tasks');
  const views = [...root.querySelectorAll('[data-view]')];
  let phoneView = 'all';

  function phoneEditor(open) {
    phoneForm.hidden = !open;
    phoneAdd.setAttribute('aria-expanded', String(open));
    phoneInput.value = '';
    if (open) phoneInput.focus();
  }
  function mobileSummary(records, view) {
    const complete = records.filter(task => task.done).length;
    const percent = records.length ? Math.round(100 * complete / records.length) : 0;
    const visible = records.filter(task => view === 'all' || task.done === (view === 'done'));
    return { complete, percent, visible };
  }
  function renderPhone() {
    const { complete, percent, visible } = mobileSummary(tasks, phoneView);
    get('.goal p').textContent = complete + ' of ' + tasks.length + ' tasks complete';
    get('.ring b').textContent = percent + '%';
    get('.ring').style.setProperty('--done', percent + '%');
    get('.task-heading h2').textContent = {all:"Today's tasks",open:'Open tasks',done:'Completed tasks'}[phoneView];
    views.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === phoneView)));
    phoneList.replaceChildren();
    for (const task of visible) {
      const row = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = task.done;
      const name = document.createElement('span');
      name.textContent = task.name;
      row.append(box, name);
      phoneList.append(row);
      box.onchange = () => {
        const position = [...phoneList.children].indexOf(row);
        task.done = box.checked;
        drawTasks();
        renderPhone();
        const next = phoneList.children[Math.min(position, phoneList.children.length - 1)];
        (next?.querySelector('input') || get('.mobile [aria-pressed=true]')).focus();
      };
    }
    const empty = get('.phone-empty');
    empty.hidden = Boolean(phoneList.childElementCount);
    empty.textContent = phoneView === 'done' ? 'Complete a task to see it here.' : 'All caught up for today.';
  }
  views.forEach(button => button.onclick = () => {
    phoneView = button.dataset.view;
    phoneEditor(false);
    renderPhone();
    phoneBody.scrollTop = 0;
  });
  phoneAdd.onclick = () => phoneEditor(phoneForm.hidden);
  get('#phone-form [type=button]').onclick = () => { phoneEditor(false); phoneAdd.focus(); };
  phoneForm.onsubmit = event => {
    event.preventDefault();
    const name = phoneInput.value.trim();
    if (!name) { phoneInput.focus(); return; }
    tasks.unshift({name, done:false});
    filter.selectedIndex = 0;
    phoneView = 'all';
    phoneEditor(false);
    drawTasks();
    renderPhone();
    get('.phone-tasks input').focus();
  };
  function reset() {
    playground.reset();
    comparison.reset();
    phoneView = 'all';
    phoneEditor(false);
    phoneList.replaceChildren();
    tasks = [{name:'Review brand palette',done:true},{name:'Prepare launch assets',done:false},{name:'Check mobile layouts',done:false}];
    filter.selectedIndex = range.selectedIndex = 0;
    toggleEntry(false);
    drawChart();
    drawTasks();
    get('.canvas').scrollTop = 0;
  }
  for (const button of root.querySelectorAll('[data-mode]')) button.onclick = () => theme(button.dataset.mode);
  get('.close').onclick = () => dialog.close();
  const screen = get('.screen');
  const account = get('#account-form');
  const fields = [...account.querySelectorAll('input')];
  const [nameField, emailField, passwordField] = fields;
  const heading = get('.account h1');
  function maskPassword(mask) {
    passwordField.type = mask ? 'password' : 'text';
    const button = get('.reveal');
    button.textContent = mask ? 'Show' : 'Hide';
    button.setAttribute('aria-label', button.textContent + ' sample password');
  }
  function fieldError(field, message) {
    const hint = get('#' + field.getAttribute('aria-describedby'));
    hint.textContent = message;
    hint.hidden = !message;
    if (message) field.setAttribute('aria-invalid','true');
    else field.removeAttribute('aria-invalid');
  }
  function changeScreen(value, moveFocus = false) {
    const pro = currentGeneratorTier === 'pro';
    const comparisonOption = get('option[value="compare"]');
    comparisonOption.hidden = comparisonOption.disabled = !pro;
    if (!pro && value === 'compare') value = 'dashboard';
    get('.modes').hidden = !pro || value === 'compare';
    comparison.show(value === 'compare');
    screen.value = value;
    const signup = value === 'signup';
    const dashboard = value === 'dashboard';
    get('.canvas').hidden = !dashboard;
    phone.hidden = value !== 'mobile';
    phoneEditor(false);
    if (!phone.hidden) {
      renderPhone();
      phoneBody.scrollTop = 0;
    }
    playground.show(value === 'components');
    get('.account').hidden = !['login','signup'].includes(value);
    get('.account').scrollTop = 0;
    account.hidden = false;
    account.reset();
    fields.forEach(field => fieldError(field,''));
    maskPassword(true);
    nameField.closest('.field').hidden = !signup;
    nameField.disabled = !signup;
    get('.notice').hidden = false;
    get('.success').hidden = true;
    heading.textContent = signup ? 'Create your account' : 'Welcome back';
    get('.submit').textContent = signup ? 'Sign up' : 'Log in';
    get('.switch').textContent = signup ? 'Already a member? Log in' : 'New to Orbit? Sign up';
    if (moveFocus) (dashboard ? get('.add') : heading).focus();
  }
  screen.onchange = () => changeScreen(screen.value);
  get('.reset').onclick = () => { reset(); changeScreen(screen.value); };
  get('.switch').onclick = () => changeScreen(screen.value === 'signup' ? 'login' : 'signup',true);
  get('.visit').onclick = () => changeScreen('dashboard',true);
  get('.reveal').onclick = () => maskPassword(passwordField.type === 'text');
  fields.forEach(field => field.oninput = () => fieldError(field,''));
  get('.fill').onclick = () => {
    if (!nameField.disabled) nameField.value = 'Alex Morgan';
    emailField.value = 'alex@example.com';
    passwordField.value = 'Sample-482';
    fields.forEach(field => fieldError(field,''));
    maskPassword(true);
    get('.submit').focus();
  };
  account.onsubmit = event => {
    event.preventDefault();
    fieldError(nameField, !nameField.disabled && !nameField.value.trim() ? 'Enter a sample name.' : '');
    fieldError(emailField, emailField.validity.valid ? '' : 'Enter an email like alex@example.com.');
    fieldError(passwordField, passwordField.value.trim().length < 8 ? 'Use at least 8 characters.' : '');
    const invalid = fields.find(field => field.hasAttribute('aria-invalid'));
    if (invalid) { invalid.focus(); return; }
    account.reset();
    maskPassword(true);
    account.hidden = true;
    get('.notice').hidden = true;
    heading.textContent = screen.value === 'signup' ? 'Signup preview complete' : 'Login preview complete';
    get('.success').hidden = false;
    get('.success p').textContent = 'Demo successful. No account was created or accessed.';
    heading.focus();
  };
  filter.onchange = drawTasks;
  range.onchange = drawChart;
  get('.add').onclick = () => toggleEntry(form.hidden);
  get('.cancel').onclick = () => { toggleEntry(false); get('.add').focus(); };
  form.onsubmit = event => {
    event.preventDefault();
    if (!entry.value.trim()) { entry.focus(); return; }
    tasks.unshift({name:entry.value.trim(), done:false});
    filter.selectedIndex = 0;
    toggleEntry(false);
    drawTasks();
    get('li input').focus();
  };
  trigger.onclick = () => {
    if (!currentPreview || !reviewedSettings) return;
    colors = new Map(currentPreview.mappings.map(item => [item.name,item]));
    const fonts = currentPreview.foundationReuse ? {} : reviewedSettings.fonts || {};
    get('footer span').textContent = currentPreview.foundationReuse
      ? 'Sample data and fonts. Colors from this file.'
      : 'Sample data only. Changes reset on close.';
    for (const role of ['display','body','mono']) {
      const fallback = role === 'mono' ? 'monospace' : 'system-ui';
      dialog.style.setProperty('--' + role, fonts[role] ? JSON.stringify(fonts[role]) + ', ' + fallback : fallback);
    }
    const style = reviewedSettings.generationModules?.componentLibrary && reviewedSettings.visualStyle;
    const corners = style?.corners || 'soft';
    dialog.style.setProperty('--card', visualCornerRadius(12,corners) + 'px');
    dialog.style.setProperty('--control', visualCornerRadius(8,corners) + 'px');
    dialog.style.setProperty('--gap', ({compact:9,spacious:15}[style?.density] || 12) + 'px');
    theme(ihById('inhouse-preview-mode').value);
    changeScreen('dashboard');
    dialog.showModal();
    reset();
  };
  dialog.onclose = () => { changeScreen('dashboard'); reset(); trigger.focus({preventScroll:true}); };
})();

