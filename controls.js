// controls.js — builds the control panel and keeps current values in `ui`.
export const ui = {};

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function group(parent, title) {
  const fs = document.createElement('fieldset');
  const lg = document.createElement('legend');
  lg.textContent = title;
  fs.append(lg);
  parent.append(fs);
  return fs;
}

function row(parent, text, ...children) {
  const label = document.createElement('label');
  label.className = 'row';
  const span = document.createElement('span');
  span.textContent = text;
  label.append(span, ...children);
  parent.append(label);
  return label;
}

function slider(parent, id, text, min, max, step, value) {
  ui[id] = value;
  const input = Object.assign(document.createElement('input'),
    { type: 'range', min, max, step, value });
  const out = document.createElement('output');
  out.textContent = value;
  input.addEventListener('input', () => {
    ui[id] = parseFloat(input.value);
    out.textContent = input.value;
  });
  row(parent, text, input, out);
}

function color(parent, id, text, value) {
  ui[id] = hexToRgb(value);                       // stored as [r, g, b] in 0..1
  const input = Object.assign(document.createElement('input'), { type: 'color', value });
  input.addEventListener('input', () => { ui[id] = hexToRgb(input.value); });
  row(parent, text, input).classList.add('wide');
}

function checkbox(parent, id, text, checked) {
  ui[id] = checked;
  const input = Object.assign(document.createElement('input'), { type: 'checkbox', checked });
  input.addEventListener('input', () => { ui[id] = input.checked; });
  row(parent, text, input).classList.add('wide');
}

function select(parent, id, text) {
  const sel = document.createElement('select');
  sel.id = id;
  row(parent, text, sel).classList.add('wide');
}

export function buildControls(container) {
  let g = group(container, 'Textures');
  select(g, 'tex-a', 'Texture A');
  select(g, 'tex-b', 'Texture B');
  slider(g, 'texBlend', 'Blend A→B', 0, 1, 0.01, 0);
  checkbox(g, 'texEnabled', 'Use textures', true);
  const file = Object.assign(document.createElement('input'),
    { type: 'file', accept: 'image/*', id: 'tex-upload' });
  row(g, 'Upload → B', file).classList.add('wide');

  g = group(container, 'Material');
  slider(g, 'shininess', 'Shininess', 1, 256, 1, 64);        // low = matte, high = glossy
  slider(g, 'specStrength', 'Specular', 0, 1, 0.01, 0.5);    // 0 = fully matte

  g = group(container, 'Ambient');
  color(g, 'ambientColor', 'Color', '#202024');
  slider(g, 'ambientI', 'Intensity', 0, 2, 0.01, 1);

  g = group(container, 'Directional light');
  checkbox(g, 'dirOn', 'On', true);
  color(g, 'dirColor', 'Color', '#fff5e0');
  slider(g, 'dirI', 'Intensity', 0, 2, 0.01, 0.6);
  slider(g, 'dirAz', 'Azimuth °', 0, 360, 1, 40);
  slider(g, 'dirEl', 'Elevation °', -90, 90, 1, 45);

  g = group(container, 'Point light');
  checkbox(g, 'ptOn', 'On', true);
  color(g, 'ptColor', 'Color', '#ff9955');
  slider(g, 'ptI', 'Intensity', 0, 3, 0.01, 1);
  slider(g, 'ptX', 'X', -3, 3, 0.05, 1.5);
  slider(g, 'ptY', 'Y', -3, 3, 0.05, 0.8);
  slider(g, 'ptZ', 'Z', -3, 3, 0.05, 0);
  checkbox(g, 'ptOrbit', 'Orbit model', true);

  g = group(container, 'Spot light');
  checkbox(g, 'spOn', 'On', true);
  color(g, 'spColor', 'Color', '#6699ff');
  slider(g, 'spI', 'Intensity', 0, 3, 0.01, 1);
  slider(g, 'spX', 'X', -3, 3, 0.05, 0);
  slider(g, 'spY', 'Y', -3, 3, 0.05, 2.5);
  slider(g, 'spZ', 'Z', -3, 3, 0.05, 0);
  slider(g, 'spAngle', 'Cone angle °', 5, 60, 1, 25);
  slider(g, 'spSoft', 'Edge softness °', 0, 20, 1, 8);
}

export let activeTab = 'tab1';   // other modules can read this to see which tab is showing

export function buildTab2(container) {
  const g = group(container, 'Tab 2');
  // Use the same helpers as tab 1, for example:
  // slider(g, 'myValue', 'My value', 0, 1, 0.01, 0.5);
  // checkbox(g, 'myToggle', 'My toggle', false);
  const note = document.createElement('p');
  note.textContent = 'Controls for tab 2 go here.';
  g.append(note);
}

export function buildTab3(container) {
  const g = group(container, 'Tab 3');
  const note = document.createElement('p');
  note.textContent = 'Controls for tab 3 go here.';
  g.append(note);
}

export function setupTabs() {
  const buttons = document.querySelectorAll('#tabs [role=tab]');
  const pages = document.querySelectorAll('.tab-page');
  function show(id) {
    activeTab = id;
    buttons.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    pages.forEach((p) => { p.hidden = p.id !== id; });
  }
  buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  show('tab1');
}