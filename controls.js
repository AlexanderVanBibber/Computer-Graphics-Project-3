// controls.js — builds the control panel and keeps current values in `ui`.
//I asked Claude to do most of this
export const ui = {};

const registry = [];
let buildingTab = 'tab1';                 // set at the start of each build function
const NO_RANDOM = new Set(['planeY']);    // controls that should never be randomized

function register(entry) { registry.push({ tab: buildingTab, ...entry }); }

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
  register({ id, kind: 'slider', el: input, min, max, step });
}

function color(parent, id, text, value) {
  ui[id] = hexToRgb(value);                       // stored as [r, g, b] in 0..1
  const input = Object.assign(document.createElement('input'), { type: 'color', value });
  input.addEventListener('input', () => { ui[id] = hexToRgb(input.value); });
  row(parent, text, input).classList.add('wide');
  register({ id, kind: 'color', el: input });
}

function checkbox(parent, id, text, checked) {
  ui[id] = checked;
  const input = Object.assign(document.createElement('input'), { type: 'checkbox', checked });
  input.addEventListener('input', () => { ui[id] = input.checked; });
  row(parent, text, input).classList.add('wide');
  register({ id, kind: 'checkbox', el: input });
}

function select(parent, id, text) {
  const sel = document.createElement('select');
  sel.id = id;
  row(parent, text, sel).classList.add('wide');
  register({ id, kind: 'select', el: sel });
}

export function buildControls(container) {
  let g = group(container, 'Textures');
  select(g, 'tex-a', 'Texture A');
  select(g, 'tex-b', 'Texture B');
  slider(g, 'texBlend', 'Blend A→B', 0, 1, 0.01, 0);
  checkbox(g, 'texEnabled', 'Use textures', true);
  color(g, 'baseColor', 'Base color', '#cccccc');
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

function choice(parent, id, text, options, value) {
  ui[id] = value;
  const sel = document.createElement('select');
  for (const [v, label] of options) sel.add(new Option(label, v));
  sel.value = value;
  sel.addEventListener('change', () => { ui[id] = Number(sel.value); });
  row(parent, text, sel).classList.add('wide');
  register({ id, kind: 'select', el: sel });
}
const BUILDERS = { slider, color, checkbox, choice };

export const EFFECT_LIST = [
  ['recolor',     'Black → color'],
  ['contour',     'Contours & height ramp'],
  ['dissolve',    'Dissolve'],
  ['toon',        'Toon + outline'],
  ['vertexcolor', 'Nearest-vertex color'],
  ['bary',        'Barycentric patterns'],
  ['split',       'Split-personality lights'],
  ['infection',   'Infection spread'],
];

// ['slider', id, label, min, max, step, value] · ['color', id, label, hex]
// ['checkbox', id, label, checked] · ['choice', id, label, [[value, text], ...], value]
const EFFECT_CONTROLS = {
  recolor: [
    ['color',  'blackColor',  'Replace black with', '#ff3366'],
    ['slider', 'threshold',   'Darkness cutoff', 0, 1, 0.01, 0.15],
    ['slider', 'softness',    'Edge softness', 0, 0.5, 0.01, 0.1],
    ['choice', 'recolorMode', 'Apply to', [[0, 'Dark texels'], [1, 'Final lit color']], 0],
  ],
  contour: [
    ['choice', 'cAxis',      'Slice axis', [[0, 'X'], [1, 'Y'], [2, 'Z']], 1],
    ['slider', 'cSpacing',   'Line spacing', 0.05, 0.5, 0.01, 0.15],
    ['slider', 'cLineWidth', 'Line width', 0.02, 0.5, 0.01, 0.1],
    ['color',  'cLineColor', 'Line color', '#ffffff'],
    ['color',  'rampLow',    'Ramp: low', '#2255ff'],
    ['color',  'rampHigh',   'Ramp: high', '#ff3300'],
    ['slider', 'rampMix',    'Ramp amount', 0, 1, 0.01, 0.7],
  ],
  dissolve: [
    ['slider',   'dissolveAmt',  'Dissolve', 0, 1, 0.01, 0.4],
    ['checkbox', 'dissolveAuto', 'Auto-animate', false],
    ['slider',   'noiseScale',   'Noise scale', 1, 20, 0.5, 6],
    ['slider',   'edgeWidth',    'Edge width', 0.01, 0.3, 0.01, 0.08],
    ['color',    'edgeColor',    'Edge color', '#ff8800'],
  ],
  toon: [
    ['slider', 'bands',        'Shading bands', 2, 8, 1, 4],
    ['color',  'shadowTint',   'Shadow tint', '#334466'],
    ['color',  'rimColor',     'Rim color', '#88ccff'],
    ['slider', 'rimPower',     'Rim tightness', 0.5, 6, 0.1, 2.5],
    ['slider', 'outlineWidth', 'Outline width', 0, 0.5, 0.01, 0.25],
    ['color',  'outlineColor', 'Outline color', '#000000'],
  ],
  vertexcolor: [
    ['slider',   'vcMix',   'Effect amount', 0, 1, 0.01, 0.8],
    ['slider',   'vcHue',   'Hue shift', 0, 1, 0.01, 0],
    ['slider',   'vcSat',   'Saturation', 0, 1, 0.01, 0.8],
    ['checkbox', 'vcSeams', 'Show seams', true],
  ],
  bary: [
    ['choice', 'baryMode', 'Pattern',
      [[0, 'Wireframe'], [1, 'Center dots'], [2, 'Coordinate range'], [3, 'Stripes']], 0],
    ['slider', 'baryEdgeWidth', 'Edge width (px)', 0.5, 6, 0.1, 1.5],
    ['color',  'baryEdgeColor', 'Edge color', '#00ffcc'],
    ['slider', 'baryLo',        'Range low', 0, 1, 0.01, 0.2],
    ['slider', 'baryHi',        'Range high', 0, 1, 0.01, 0.5],
    ['color',  'baryColorA',    'Color A', '#ff4488'],
    ['color',  'baryColorB',    'Color B', '#4488ff'],
    ['slider', 'baryFreq',      'Stripe count', 1, 30, 1, 8],
  ],
  split: [
    ['choice', 'splitChannel', 'Vertex groups',
      [[0, 'Top / bottom half'], [1, 'Random'], [2, 'Distance from seed'], [3, 'Index parity']], 0],
    ['slider', 'splitSoft',    'Blend softness', 0.01, 0.5, 0.01, 0.15],
    ['slider', 'splitAzA',     'Light A azimuth °', 0, 360, 1, 40],
    ['slider', 'splitElA',     'Light A elevation °', -90, 90, 1, 45],
    ['color',  'splitColorA',  'Light A color', '#ff5533'],
    ['slider', 'splitAzB',     'Light B azimuth °', 0, 360, 1, 220],
    ['slider', 'splitElB',     'Light B elevation °', -90, 90, 1, 30],
    ['color',  'splitColorB',  'Light B color', '#3366ff'],
  ],
  infection: [
    ['slider',   'infProgress', 'Progress', 0, 1, 0.01, 0.3],
    ['checkbox', 'infAuto',     'Auto-play', true],
    ['slider',   'infSpeed',    'Speed', 0.05, 1, 0.01, 0.25],
    ['slider',   'infFront',    'Front width', 0.01, 0.4, 0.01, 0.1],
    ['color',    'infColor',    'Infected color', '#33ff66'],
    ['color',    'infGlow',     'Front glow', '#ffff99'],
  ],
};

export function buildTab2(container) {
  const top = group(container, 'Shader effect');
  ui.effect = EFFECT_LIST[0][0];
  const sel = document.createElement('select');
  for (const [key, label] of EFFECT_LIST) sel.add(new Option(label, key));
  row(top, 'Effect', sel).classList.add('wide');

  const pages = {};
  for (const [key, label] of EFFECT_LIST) {
    const fs = group(container, label);
    fs.hidden = key !== ui.effect;
    for (const [type, ...args] of EFFECT_CONTROLS[key]) BUILDERS[type](fs, ...args);
    pages[key] = fs;
  }
  sel.addEventListener('change', () => {
    ui.effect = sel.value;
    for (const [key, fs] of Object.entries(pages)) fs.hidden = key !== sel.value;
  });
}

export function buildTab3(container) {
  buildingTab = 'tab3';
  let g = group(container, 'Stone');
  color(g, 'gemColor', 'Stone color', '#ffffff');
  slider(g, 'gemOpacity', 'Opacity', 0.05, 1, 0.01, 1);
  slider(g, 'gemIOR', 'Refraction (IOR)', 1.2, 2.8, 0.01, 2.4);
  slider(g, 'gemDisp', 'Dispersion (fire)', 0, 0.12, 0.005, 0.04);
  slider(g, 'gemBounces', 'Internal bounces', 1, 3, 1, 2);
  slider(g, 'gemFacets', 'Interior complexity', 1, 20, 0.5, 8);
  checkbox(g, 'gemFlat', 'Faceted normals', true);

  g = group(container, 'Reflection & light');
  slider(g, 'gemReflect', 'Surface reflection', 0, 1, 0.01, 1);
  slider(g, 'gemBright', 'Interior brightness', 0.3, 3, 0.01, 1.4);
  slider(g, 'gemPanel', 'Environment light', 0.5, 5, 0.05, 2.5);
  slider(g, 'gemEnvRot', 'Environment rotation °', 0, 360, 1, 0);
  ui.gemEnvSpin = true;
  slider(g, 'gemGlint', 'Light glints', 0, 2, 0.01, 0.6);

  g = group(container, 'Reflective plane');
  ui.planeOn = true;
  slider(g, 'planeY', 'Height', -1.5, 0.5, 0.01, -1.05);
  color(g, 'planeColor', 'Floor color', '#10131c');
  slider(g, 'planeReflect', 'Reflectivity', 0, 1, 0.01, 0.7);

  g = group(container, 'Colored lights above');
  slider(g, 'ltCount', 'Number of lights', 1, 8, 1, 6);
  slider(g, 'ltAz', 'Direction azimuth °', 0, 360, 1, 30);
  slider(g, 'ltEl', 'Direction elevation °', 10, 90, 1, 65);
  slider(g, 'ltSpread', 'Cluster spread °', 2, 45, 1, 18);
  slider(g, 'ltSize', 'Dot size °', 0.5, 8, 0.1, 2.5);
  slider(g, 'ltBright', 'Brightness', 0, 6, 0.05, 2.5);
  slider(g, 'ltHue', 'Hue shift', 0, 1, 0.01, 0);
  slider(g, 'ltTwinkle', 'Twinkle', 0, 1, 0.01, 0.4);

  g = group(container, 'Background');
  choice(g, 'bgMode', 'Style',
    [[0, 'Studio (what gems reflect)'], [1, 'Gradient'], [2, 'Solid color']], 0);
  color(g, 'bgTop', 'Top color', '#1b2a49');
  color(g, 'bgBottom', 'Bottom / solid color', '#05060a');
  slider(g, 'bgBright', 'Brightness', 0, 2, 0.01, 1);
}

function decimals(step) {
  const s = String(step);
  return s.includes('.') ? s.split('.')[1].length : 0;
}

// Random but pleasant: avoids near-black and near-white colors
function randomColorHex() {
  const h = Math.random(), s = 0.5 + 0.5 * Math.random(), l = 0.35 + 0.4 * Math.random();
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return '#' + [f(0), f(8), f(4)]
    .map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

export function randomizeControls(tab) {
  for (const c of registry) {
    if (c.tab !== tab || NO_RANDOM.has(c.id)) continue;
    if (c.el.closest('fieldset[hidden]')) continue;
    let event = 'input';

    if (c.kind === 'slider') {
      const steps = Math.round((c.max - c.min) / c.step);
      const v = c.min + Math.round(Math.random() * steps) * c.step;   // always on the slider's own grid
      c.el.value = v.toFixed(decimals(c.step));
    } else if (c.kind === 'color') {
      c.el.value = randomColorHex();
    } else if (c.kind === 'checkbox') {
      c.el.checked = Math.random() < 0.5;
    } else if (c.kind === 'select') {
      if (!c.el.options.length) continue;
      c.el.selectedIndex = Math.floor(Math.random() * c.el.options.length);
      event = 'change';
    }
    c.el.dispatchEvent(new Event(event));      // runs the control's own handler, which updates `ui` and the readout
  }
}