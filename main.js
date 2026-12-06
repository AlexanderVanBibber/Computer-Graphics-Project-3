// main.js — STUDENT FILE. Loads a model and its texture, then draws it every frame.
//
// Read this file top to bottom: main() runs the startup steps in order,
// loadModel() shows how we wait for files, and render() draws one frame.

import { parseOBJ } from './obj-loader.js';
import {
  loadText, loadImage, showError, getWebGL2Context, resizeCanvasToDisplaySize,
  createProgram, getUniforms, createAttributeBuffer, createIndexBuffer, createTexture,
  OrbitCamera,
} from './helpers.js';

import { ui, buildControls, buildTab2, buildTab3, setupTabs, activeTab,
         hexToRgb, randomizeControls } from './controls.js';

const { mat3, mat4, vec3 } = glMatrix;

let emptyVao = null;

const MODELS = {
  spot:   { obj: 'models/spot.obj',   texture: 'Spot' },
  teapot: { obj: 'models/teapot.obj', texture: 'Bricks' },
  diamond1: { obj: 'models/diamond_01.obj'},
  diamond2: {obj: 'models/diamond_02.obj'},
};

// name shown in the dropdowns -> image URL. Add more files here to offer more textures.
const TEXTURES = {
  Spot:   'models/spot_texture.png',
  Bricks: 'models/bricks.png',
};

// Must match the layout(location = N) numbers in shaders/basic.vert.
const ATTRIB = { position: 0, normal: 1, texCoord: 2, bary: 3, extra: 4, triIds: 5 };

const BACKGROUND_COLOR = [0.15, 0.15, 0.17, 1.0];
const FALLBACK_COLOR = [1.0, 0.0, 1.0]; // magenta = "no texture coordinates"
const FIELD_OF_VIEW = (45 * Math.PI) / 180;

// A float has about 7 significant digits. If time grew forever, animations in
// the shader would get choppy after a few hours, so we wrap it around instead.
const TIME_WRAP_SECONDS = 1000;

const COMMON = ['uModel', 'uView', 'uProjection', 'uNormalMatrix', 'uTime', 'uCameraPos',
                'uTexture', 'uTexture2', 'uBlend', 'uHasTexture', 'uFallbackColor'];

let currentEffectName = 'standard';

// -----------------------------------------------------------------------------
// State shared between the functions below
// -----------------------------------------------------------------------------
let gl;              // the WebGL2 context
let camera;          // OrbitCamera from helpers.js
let currentModel = null; // what render() draws: { vao, indexCount, texture, hasUVs, buffers }
let latestLoadId = 0;    // see loadModel()
let planeModel = null;

let textureA = null, textureB = null;
const textureCache = new Map();   // name -> Promise<WebGLTexture>

function getTexture(name) {
  if (!textureCache.has(name)) {
    const p = loadImage(TEXTURES[name]).then((img) => createTexture(gl, img));
    p.catch(() => textureCache.delete(name));
    textureCache.set(name, p);
  }
  return textureCache.get(name);
}

const COMMON_UNIFORMS = [
  'uModel', 'uView', 'uProjection', 'uNormalMatrix', 'uTime', 'uCameraPos',
  'uTexture', 'uTexture2', 'uBlend', 'uHasTexture', 'uFallbackColor',
  'uSpecularColor', 'uShininess', 'uAmbientColor', 'uDirLightDir', 'uDirLightColor',
  'uPointLightPos', 'uPointLightColor', 'uPointAtten',
  'uSpotPos', 'uSpotDir', 'uSpotColor', 'uSpotInnerCos', 'uSpotOuterCos', 'uMirror',
];

const GEM_ENV_PARAMS = {
  uGemPanel: 'gemPanel', uGemEnvRot: 'gemEnvRot', uGemEnvSpin: 'gemEnvSpin',
  uLtCount: 'ltCount', uLtAz: 'ltAz', uLtEl: 'ltEl', uLtSpread: 'ltSpread', uLtSize: 'ltSize',
  uLtBright: 'ltBright', uLtHue: 'ltHue', uLtTwinkle: 'ltTwinkle',
  uPlaneOn: 'planeOn', uPlaneY: 'planeY', uPlaneColor: 'planeColor', uPlaneReflect: 'planeReflect',
  uBgMode: 'bgMode', uBgTop: 'bgTop', uBgBottom: 'bgBottom', uBgBright: 'bgBright',
};

// direction TOWARD a light, from azimuth/elevation in degrees
const dirToward = (azDeg, elDeg) => {
  const a = (azDeg * Math.PI) / 180, e = (elDeg * Math.PI) / 180;
  return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
};

// Colors are vec3 in the shader. Everything else (numbers, checkboxes, choices) is a float.
// Declare ints and bools as `uniform float` too, and use int(uBands), (uAnimate > 0.5), etc.
const EFFECTS = {
  standard: {            // your existing basic.frag, with the gem uniforms
    frag: 'shaders/basic.frag', useCommon: false,
    params: { uGem: () => (ui.gemOn ? 1 : 0), uIOR: 'ior', uDispersion: 'dispersion',
              uFlatShading: () => (ui.gemOn && ui.flat ? 1 : 0) },
  },
  recolor: { frag: 'shaders/recolor.frag', useCommon: true,
    params: { uBlackColor: 'blackColor', uThreshold: 'threshold',
              uSoftness: 'softness', uRecolorMode: 'recolorMode' } },
  contour: { frag: 'shaders/contour.frag', useCommon: true,
    params: { uAxis: 'cAxis', uSpacing: 'cSpacing', uLineWidth: 'cLineWidth', uLineColor: 'cLineColor',
              uRampLow: 'rampLow', uRampHigh: 'rampHigh', uRampMix: 'rampMix' } },
  dissolve: { frag: 'shaders/dissolve.frag', useCommon: true,
    params: { uDissolve: 'dissolveAmt', uAnimate: 'dissolveAuto', uNoiseScale: 'noiseScale',
              uEdgeWidth: 'edgeWidth', uEdgeColor: 'edgeColor' } },
  toon: { frag: 'shaders/toon.frag', useCommon: true,
    params: { uBands: 'bands', uShadowTint: 'shadowTint', uRimColor: 'rimColor',
              uRimPower: 'rimPower', uOutlineWidth: 'outlineWidth', uOutlineColor: 'outlineColor' } },
  vertexcolor: { frag: 'shaders/vertexcolor.frag', useCommon: true,
    params: { uVcMix: 'vcMix', uHueShift: 'vcHue', uSaturation: 'vcSat', uShowSeams: 'vcSeams' } },
  bary: { frag: 'shaders/bary.frag', useCommon: true,
    params: { uMode: 'baryMode', uEdgeWidth: 'baryEdgeWidth', uEdgeColor: 'baryEdgeColor',
              uBandLo: 'baryLo', uBandHi: 'baryHi', uColorA: 'baryColorA', uColorB: 'baryColorB',
              uStripeFreq: 'baryFreq' } },
  split: { frag: 'shaders/split.frag', useCommon: true,
    params: { uSplitMode: 'splitChannel', uSplitSoft: 'splitSoft',
              uLightDirA: () => dirToward(ui.splitAzA, ui.splitElA),   // direction toward the light
              uLightDirB: () => dirToward(ui.splitAzB, ui.splitElB),
              uLightColorA: 'splitColorA', uLightColorB: 'splitColorB' } },
  infection: { frag: 'shaders/infection.frag', useCommon: true,
    params: { uProgress: 'infProgress', uAutoPlay: 'infAuto', uSpeed: 'infSpeed',
              uFrontWidth: 'infFront', uInfectedColor: 'infColor', uGlowColor: 'infGlow' } },
  gem: { frag: 'shaders/gem.frag', useCommon: true, includes: ['shaders/gemenv.glsl'],
  params: { ...GEM_ENV_PARAMS,
            uGemColor: 'gemColor', uGemIOR: 'gemIOR', uGemDispersion: 'gemDisp',
            uGemBounces: 'gemBounces', uGemFacets: 'gemFacets', uGemFlat: 'gemFlat',
            uGemReflect: 'gemReflect', uGemBright: 'gemBright', uGemGlint: 'gemGlint' } },
  plane: { frag: 'shaders/plane.frag', useCommon: true, includes: ['shaders/gemenv.glsl'],
  params: { ...GEM_ENV_PARAMS } },
  bg: { frag: 'shaders/bg.frag', vert: 'shaders/fullscreen.vert', useCommon: true,
      includes: ['shaders/gemenv.glsl'], params: { ...GEM_ENV_PARAMS } },
};

const effectPrograms = {};

async function initEffects(vertexSource) {
  const common = await loadText('shaders/common.glsl');
  await Promise.all(Object.entries(EFFECTS).map(async ([name, e]) => {
    try {
      const extras = await Promise.all((e.includes ?? []).map((p) => loadText(p)));
      let src = await loadText(e.frag);
      if (e.useCommon) src = common + '\n' + extras.join('\n') + '\n' + src;
      const vs = e.vert ? await loadText(e.vert) : vertexSource;
      const program = createProgram(gl, vs, src);
      effectPrograms[name] = {
        program, params: e.params,
        u: getUniforms(gl, program, [...COMMON_UNIFORMS, ...Object.keys(e.params)]),
      };
    } catch (err) {
      console.warn(`Effect "${name}" skipped:`, err.message);   // missing or broken shader file
    }
  }));
}

function getActiveEffect() {
  const name = activeTab === 'tab2' ? ui.effect
             : activeTab === 'tab3' ? 'gem'
             : 'standard';
  return effectPrograms[name] ?? effectPrograms.standard;
}

function setEffectUniforms(fx) {
  for (const [name, src] of Object.entries(fx.params)) {
    const loc = fx.u[name];
    if (loc == null) continue;                                  // shader doesn't use it
    const v = typeof src === 'function' ? src() : ui[src];
    if (Array.isArray(v)) {
      ({ 2: gl.uniform2fv, 3: gl.uniform3fv, 4: gl.uniform4fv })[v.length].call(gl, loc, v);
    } else {
      gl.uniform1f(loc, Number(v));
    }
  }
}

// Is the point under the cursor on the model? Casts a ray through the pixel and
// tests it against the model's bounding box.
function clickHitsModel(clientX, clientY) {
  if (!currentModel || !currentModel.bounds) return false;
  const rect = gl.canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * 2 - 1;
  const y = 1 - ((clientY - rect.top) / rect.height) * 2;

  const aspect = gl.canvas.width / gl.canvas.height;
  const proj = mat4.perspective(mat4.create(), FIELD_OF_VIEW, aspect, 0.05, 100);
  const viewProj = mat4.multiply(mat4.create(), proj, camera.getViewMatrix());
  const inv = mat4.invert(mat4.create(), viewProj);
  const near = vec3.transformMat4(vec3.create(), [x, y, -1], inv);
  const far  = vec3.transformMat4(vec3.create(), [x, y,  1], inv);
  const dir = vec3.normalize(vec3.create(), vec3.subtract(vec3.create(), far, near));

  // ray vs axis-aligned box ("slab" test)
  const { min, max } = currentModel.bounds;
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-8) {
      if (near[i] < min[i] || near[i] > max[i]) return false;
      continue;
    }
    let a = (min[i] - near[i]) / dir[i], b = (max[i] - near[i]) / dir[i];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}

// A click is a quick press and release with almost no movement. Anything else
// is an orbit/pan drag and is left to the camera.
function setupClickToRandomize(canvas) {
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), ok: e.button === 0 && !e.shiftKey };
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = down;
    down = null;
    if (!d || !d.ok) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;   // it was a drag
    if (performance.now() - d.t > 400) return;                      // held too long
    if (clickHitsModel(e.clientX, e.clientY)) randomizeControls(activeTab);
  });
}

// -----------------------------------------------------------------------------
// Startup
// -----------------------------------------------------------------------------

// main() is async, so any error inside it becomes a rejected Promise.
// .catch(showError) puts that error on the page instead of failing silently.
main().catch(showError);

async function main() {
  const canvas = document.getElementById('canvas');
  gl = getWebGL2Context(canvas);
  gl.enable(gl.DEPTH_TEST);
  emptyVao = gl.createVertexArray();      // the background draws with no vertex buffers
  planeModel = uploadModel(makePlaneMesh(60));
  // Back-face culling stays OFF: the teapot has open edges (around the lid and
  // spout), and culling would make the inside of those openings disappear.

  const vertexSource = await loadText('shaders/basic.vert');
  await initEffects(vertexSource);
  camera = new OrbitCamera(canvas);

  setupClickToRandomize(canvas);
  // Step 2: load the first model. `await` pauses main() here until the OBJ
  // file AND its texture image have both arrived, so render() never runs
  // with a missing texture (the classic "black model" bug).
  const modelSelect = document.getElementById('model-select');

  buildControls(document.getElementById('controls'));
  buildTab2(document.getElementById('controls-2'));
  buildTab3(document.getElementById('controls-3'));
  setupTabs();

  const panel = document.getElementById('panel');
  const toggle = document.getElementById('toggle-panel');

  function setControlsHidden(hidden) {
    panel.hidden = hidden;
    toggle.textContent = hidden ? 'Show controls' : 'Hide controls';
  }
  
  toggle.addEventListener('click', () => setControlsHidden(!panel.hidden));
  window.addEventListener('keydown', (e) => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);   // don't hijack keys used by a focused control
    if (e.key.toLowerCase() === 'h' && !typing) setControlsHidden(!panel.hidden);
  });

  const texASelect = document.getElementById('tex-a');
  const texBSelect = document.getElementById('tex-b');
  for (const name of Object.keys(TEXTURES)) {
    texASelect.add(new Option(name, name));
    texBSelect.add(new Option(name, name));
  }
  texBSelect.value = 'Bricks';
  textureB = await getTexture('Bricks');

  texASelect.addEventListener('change', async () => { textureA = await getTexture(texASelect.value); });
  texBSelect.addEventListener('change', async () => { textureB = await getTexture(texBSelect.value); });

  // Optional: upload your own image as texture B
  document.getElementById('tex-upload').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    TEXTURES[file.name] = URL.createObjectURL(file);
    texBSelect.add(new Option(file.name, file.name));
    texBSelect.value = file.name;
    getTexture(file.name).then((t) => { textureB = t; }).catch(showError);
  });

  await loadModel(modelSelect.value);

  // Step 3: hook up the page controls.
  modelSelect.addEventListener('change', () => {
    loadModel(modelSelect.value).catch(showError);
  });
  document.getElementById('reset-view').addEventListener('click', () => camera.reset());

  // TODO (UI controls): connect your light controls in index.html here.

  // Step 4: everything is ready, so start drawing.
  requestAnimationFrame(render);
}

function expandMesh(mesh) {
  const idx = mesh.indices, n = idx.length, V = mesh.positions.length / 3;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2);
  const B = new Float32Array(n * 3), X = new Float32Array(n * 4), T = new Float32Array(n * 3);

  // per-vertex values, computed once on the original vertices
  let minY = Infinity, maxY = -Infinity, seed = 0;
  for (let v = 0; v < V; v++) {
    const y = mesh.positions[v * 3 + 1];
    minY = Math.min(minY, y);
    if (y > maxY) { maxY = y; seed = v; }       // seed = highest vertex
  }
  const midY = (minY + maxY) / 2;
  const dist = new Float32Array(V); let maxD = 1e-6;
  for (let v = 0; v < V; v++) {
    dist[v] = Math.hypot(
      mesh.positions[v * 3]     - mesh.positions[seed * 3],
      mesh.positions[v * 3 + 1] - mesh.positions[seed * 3 + 1],
      mesh.positions[v * 3 + 2] - mesh.positions[seed * 3 + 2]);
    maxD = Math.max(maxD, dist[v]);
  }
  const hash = (v) => { const s = Math.sin(v * 12.9898) * 43758.5453; return s - Math.floor(s); };

  for (let i = 0; i < n; i++) {
    const v = idx[i], tri = i - (i % 3);
    for (let k = 0; k < 3; k++) {
      P[i * 3 + k] = mesh.positions[v * 3 + k];
      N[i * 3 + k] = mesh.normals[v * 3 + k];
      T[i * 3 + k] = idx[tri + k];               // all 3 corners carry the same 3 vertex ids
    }
    for (let k = 0; k < 2; k++) UV[i * 2 + k] = mesh.uvs[v * 2 + k] || 0;
    B[i * 3 + (i % 3)] = 1;                      // (1,0,0), (0,1,0), (0,0,1)
    X.set([
      mesh.positions[v * 3 + 1] > midY ? 1 : 0,  // x: top half
      hash(v) > 0.5 ? 1 : 0,                     // y: random per vertex
      dist[v] / maxD,                            // z: distance from seed, 0..1
      v % 2,                                     // w: index parity
    ], i * 4);
  }
  return { positions: P, normals: N, uvs: UV, bary: B, extra: X, triIds: T,
           indices: Uint32Array.from({ length: n }, (_, i) => i), hasUVs: mesh.hasUVs };
}

function makePlaneMesh(S) {
  return {
    positions: new Float32Array([-S, 0, -S,  S, 0, -S,  S, 0, S,  -S, 0, S]),
    normals:   new Float32Array([0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0]),
    uvs:       new Float32Array([0, 0,  1, 0,  1, 1,  0, 1]),
    bary:      new Float32Array(12),
    extra:     new Float32Array(16),
    triIds:    new Float32Array(12),
    indices:   new Uint32Array([0, 2, 1,  0, 3, 2]),
    hasUVs: true,
  };
}

// -----------------------------------------------------------------------------
// Loading a model
// -----------------------------------------------------------------------------

async function loadModel(name) {
  const files = MODELS[name];
  if (!files) throw new Error(`No model named "${name}" in MODELS (main.js).`);

  // If the user picks another model before this one finishes loading, the
  // newer request should win. Each call takes a ticket number; when the files
  // arrive we check that our ticket is still the latest.
  const loadId = ++latestLoadId;
  setStatus(`Loading ${name}…`);

  const [objText, tex] = await Promise.all([
  loadText(files.obj),
  files.texture ? getTexture(files.texture) : null,
  ]);

  if (loadId !== latestLoadId) return;

  const mesh = parseOBJ(objText);
  const newModel = uploadModel(expandMesh(mesh));
  if (currentModel) deleteModel(currentModel);
  currentModel = newModel;

  const pos = mesh.positions, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  }
  currentModel.bounds = { min, max };

  textureA = tex;
  document.getElementById('tex-a').value = files.texture;
  camera.reset();

  const triangles = mesh.indices.length / 3;
  const vertices = mesh.positions.length / 3;
  setStatus(`${name}: ${triangles.toLocaleString()} triangles, ${vertices.toLocaleString()} vertices`);
}

/** Copy mesh data and the texture image into GPU memory. */
function uploadModel(mesh) {
  // A vertex array object (VAO) records which buffers feed which attributes,
  // so drawing later only needs gl.bindVertexArray(vao).
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = [
    createAttributeBuffer(gl, ATTRIB.position, mesh.positions, 3),
    createAttributeBuffer(gl, ATTRIB.normal, mesh.normals, 3),
    createAttributeBuffer(gl, ATTRIB.texCoord, mesh.uvs, 2),
    createAttributeBuffer(gl, ATTRIB.bary,   mesh.bary,   3),
    createAttributeBuffer(gl, ATTRIB.extra,  mesh.extra,  4),
    createAttributeBuffer(gl, ATTRIB.triIds, mesh.triIds, 3),
    createIndexBuffer(gl, mesh.indices),
  ];
  gl.bindVertexArray(null);

  return {
    vao,
    buffers,
    indexCount: mesh.indices.length,
    hasUVs: mesh.hasUVs,
  };
}

/** Free the GPU memory of a model we no longer draw. */
function deleteModel(model) {
  gl.deleteVertexArray(model.vao);
  model.buffers.forEach((buffer) => gl.deleteBuffer(buffer));
}

function setStatus(text) {
  document.getElementById('status').textContent = text;
}

// -----------------------------------------------------------------------------
// Drawing
// -----------------------------------------------------------------------------

/** Matrices, time, and textures: the same for every effect. */
function setCommonUniforms(u, timeMs, model = mat4.create()) {
  const view = camera.getViewMatrix();
  const aspect = gl.canvas.width / gl.canvas.height;
  const projection = mat4.perspective(mat4.create(), FIELD_OF_VIEW, aspect, 0.05, 100);
  const normalMatrix = mat3.normalFromMat4(mat3.create(), model);

  gl.uniformMatrix4fv(u.uModel, false, model);
  gl.uniformMatrix4fv(u.uView, false, view);
  gl.uniformMatrix4fv(u.uProjection, false, projection);
  gl.uniformMatrix3fv(u.uNormalMatrix, false, normalMatrix);
  gl.uniform1f(u.uTime, (timeMs / 1000) % TIME_WRAP_SECONDS);

  // Textures: A on unit 0, B on unit 1
  const useTex = currentModel.hasUVs && ui.texEnabled;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, textureA);
  gl.uniform1i(u.uTexture, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, textureB);
  gl.uniform1i(u.uTexture2, 1);
  gl.uniform1f(u.uBlend, ui.texBlend);
  gl.uniform1i(u.uHasTexture, useTex ? 1 : 0);
  gl.uniform3fv(u.uFallbackColor, ui.baseColor);
}

/** Camera, material, and all four lights: shared by every effect that uses them. */
function setLightingUniforms(u, timeMs) {
  const lit = (on, rgb, k) => (on ? rgb.map((c) => c * k) : [0, 0, 0]);

  gl.uniform3fv(u.uCameraPos, camera.getPosition());

  // Material
  gl.uniform3f(u.uSpecularColor, ui.specStrength, ui.specStrength, ui.specStrength);
  gl.uniform1f(u.uShininess, ui.shininess);

  // Ambient
  gl.uniform3fv(u.uAmbientColor, ui.ambientColor.map((c) => c * ui.ambientI));

  // Directional: azimuth/elevation give the direction TOWARD the light,
  // the shader wants the direction the light travels, hence the minus signs
  const az = (ui.dirAz * Math.PI) / 180, el = (ui.dirEl * Math.PI) / 180;
  gl.uniform3f(u.uDirLightDir,
    -Math.cos(el) * Math.sin(az), -Math.sin(el), -Math.cos(el) * Math.cos(az));
  gl.uniform3fv(u.uDirLightColor, lit(ui.dirOn, ui.dirColor, ui.dirI));

  // Point light, optionally orbiting at the radius set by the X/Z sliders
  let px = ui.ptX, pz = ui.ptZ;
  if (ui.ptOrbit) {
    const r = Math.hypot(ui.ptX, ui.ptZ), t = timeMs / 1000;
    px = r * Math.cos(t);
    pz = r * Math.sin(t);
  }
  gl.uniform3f(u.uPointLightPos, px, ui.ptY, pz);
  gl.uniform3fv(u.uPointLightColor, lit(ui.ptOn, ui.ptColor, ui.ptI));
  gl.uniform3f(u.uPointAtten, 1.0, 0.1, 0.1);

  // Spot light, always aimed at the model's center
  gl.uniform3f(u.uSpotPos, ui.spX, ui.spY, ui.spZ);
  const len = Math.hypot(ui.spX, ui.spY, ui.spZ) || 1;
  gl.uniform3f(u.uSpotDir, -ui.spX / len, -ui.spY / len, -ui.spZ / len);
  gl.uniform3fv(u.uSpotColor, lit(ui.spOn, ui.spColor, ui.spI));
  const outer = ui.spAngle, inner = Math.max(outer - Math.max(ui.spSoft, 0.5), 0);
  gl.uniform1f(u.uSpotOuterCos, Math.cos((outer * Math.PI) / 180));
  gl.uniform1f(u.uSpotInnerCos, Math.cos((inner * Math.PI) / 180));
}

// The browser calls render() once per screen refresh and passes the time in ms.
function render(timeMs) {
  resizeCanvasToDisplaySize(gl.canvas);
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  gl.clearColor(...BACKGROUND_COLOR);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  if (activeTab === 'tab3' && effectPrograms.gem && effectPrograms.plane && planeModel) {
    drawGemScene(timeMs);
  } else {
    useEffect(getActiveEffect(), timeMs, mat4.create(), 0);
    drawMesh(currentModel);
  }

  requestAnimationFrame(render);
}

function mirrorMatrix(h) {                       // reflects points across the plane y = h
  const m = mat4.create();
  mat4.translate(m, m, [0, h, 0]);
  mat4.scale(m, m, [1, -1, 1]);
  mat4.translate(m, m, [0, -h, 0]);
  return m;
}

function useEffect(fx, timeMs, model, mirror) {
  gl.useProgram(fx.program);
  setCommonUniforms(fx.u, timeMs, model);
  setLightingUniforms(fx.u, timeMs);
  setEffectUniforms(fx);
  gl.uniform1f(fx.u.uMirror, mirror);            // ignored by shaders that don't have it
}

function drawMesh(m) {
  gl.bindVertexArray(m.vao);
  gl.drawElements(gl.TRIANGLES, m.indexCount, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(null);
}

function drawGemScene(timeMs) {
  drawBackground(timeMs);
  const identity = mat4.create();
  if (ui.planeOn) {
    // 1. mirrored copy of the gems, below the floor
    drawGems(timeMs, mirrorMatrix(ui.planeY), 1);   // in place of the mirrored useEffect + drawMesh

    // 2. the floor, semi-transparent so the mirrored gems show through
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    useEffect(effectPrograms.plane, timeMs,
              mat4.fromTranslation(mat4.create(), [0, ui.planeY, 0]), 0);
    drawMesh(planeModel);
    gl.disable(gl.BLEND);
  }
  // 3. the real gems
  drawGems(timeMs, identity, 0);
}

function drawBackground(timeMs) {
  const fx = effectPrograms.bg;
  if (!fx) return;
  gl.disable(gl.DEPTH_TEST);            // the background never hides anything
  gl.depthMask(false);
  gl.useProgram(fx.program);
  setCommonUniforms(fx.u, timeMs);      // supplies uView, uProjection, uTime
  setLightingUniforms(fx.u, timeMs);    // supplies uCameraPos
  setEffectUniforms(fx);
  gl.bindVertexArray(emptyVao);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(null);
  gl.depthMask(true);
  gl.enable(gl.DEPTH_TEST);
}

function drawGemBlended(timeMs, model, mirror) {
  useEffect(effectPrograms.gem, timeMs, model, mirror);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);     // matches the premultiplied output
  gl.depthMask(false);                              // see-through surfaces don't hide what's behind them
  gl.enable(gl.CULL_FACE);
  gl.cullFace(mirror ? gl.BACK : gl.FRONT);         // far side of the stone first
  drawMesh(currentModel);
  gl.cullFace(mirror ? gl.FRONT : gl.BACK);         // then the near side
  drawMesh(currentModel);
  gl.disable(gl.CULL_FACE);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}

function drawGems(timeMs, model, mirror) {
  if (ui.gemOpacity >= 0.99) {                      // fully solid: the original path
    useEffect(effectPrograms.gem, timeMs, model, mirror);
    drawMesh(currentModel);
  } else {
    drawGemBlended(timeMs, model, mirror);
  }
}