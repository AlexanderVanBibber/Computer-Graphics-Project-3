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

const { mat3, mat4 } = glMatrix;

import { ui, buildControls, buildTab2, buildTab3, setupTabs, hexToRgb } from './controls.js';

const MODELS = {
  spot:   { obj: 'models/spot.obj',   texture: 'Spot' },
  teapot: { obj: 'models/teapot.obj', texture: 'Bricks' },
  gemstones: { obj: 'models/model_obj.obj'}
};

// name shown in the dropdowns -> image URL. Add more files here to offer more textures.
const TEXTURES = {
  Spot:   'models/spot_texture.png',
  Bricks: 'models/bricks.png',
};

// Must match the layout(location = N) numbers in shaders/basic.vert.
const ATTRIB = { position: 0, normal: 1, texCoord: 2 };

const BACKGROUND_COLOR = [0.15, 0.15, 0.17, 1.0];
const FALLBACK_COLOR = [1.0, 0.0, 1.0]; // magenta = "no texture coordinates"
const FIELD_OF_VIEW = (45 * Math.PI) / 180;

// A float has about 7 significant digits. If time grew forever, animations in
// the shader would get choppy after a few hours, so we wrap it around instead.
const TIME_WRAP_SECONDS = 1000;

// -----------------------------------------------------------------------------
// State shared between the functions below
// -----------------------------------------------------------------------------
let gl;              // the WebGL2 context
let program;         // the compiled shader program
let uniforms;        // uniform locations, by name
let camera;          // OrbitCamera from helpers.js
let currentModel = null; // what render() draws: { vao, indexCount, texture, hasUVs, buffers }
let latestLoadId = 0;    // see loadModel()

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
  // Back-face culling stays OFF: the teapot has open edges (around the lid and
  // spout), and culling would make the inside of those openings disappear.

  // Step 1: load both shader files *at the same time*, then wait for both.
  // Promise.all resolves when every promise in the list has resolved.
  const [vertexSource, fragmentSource] = await Promise.all([
    loadText('shaders/basic.vert'),
    loadText('shaders/basic.frag'),
  ]);
  program = createProgram(gl, vertexSource, fragmentSource);
  uniforms = getUniforms(gl, program, [
  'uModel', 'uView', 'uProjection', 'uNormalMatrix',
  'uTexture', 'uHasTexture', 'uFallbackColor', 'uTime',
  'uCameraPos', 'uSpecularColor', 'uShininess', 'uAmbientColor',
  'uDirLightDir', 'uDirLightColor',
  'uPointLightPos', 'uPointLightColor', 'uPointAtten',
  'uSpotPos', 'uSpotDir', 'uSpotColor', 'uSpotInnerCos', 'uSpotOuterCos',
  'uTexture2', 'uBlend'
  ]);

  camera = new OrbitCamera(canvas);

  // Step 2: load the first model. `await` pauses main() here until the OBJ
  // file AND its texture image have both arrived, so render() never runs
  // with a missing texture (the classic "black model" bug).
  const modelSelect = document.getElementById('model-select');

buildControls(document.getElementById('controls'));
buildTab2(document.getElementById('controls-2'));
buildTab3(document.getElementById('controls-3'));
setupTabs();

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
  const newModel = uploadModel(mesh);
  if (currentModel) deleteModel(currentModel);
  currentModel = newModel;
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

// The browser calls render() once per screen refresh (usually 60 times a
// second) and passes the time in milliseconds since the page loaded.
function render(timeMs) {
  resizeCanvasToDisplaySize(gl.canvas);
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  gl.clearColor(...BACKGROUND_COLOR);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // --- Matrices ---
  // The loader already centered the model and scaled it to fit in [-1, 1],
  // so the model matrix starts as the identity.
  const model = mat4.create();
  const view = camera.getViewMatrix();
  const aspect = gl.canvas.width / gl.canvas.height;
  const projection = mat4.perspective(mat4.create(), FIELD_OF_VIEW, aspect, 0.05, 100);
  // Normals need the inverse transpose of the model matrix so they stay
  // perpendicular to the surface under non-uniform scaling.
  const normalMatrix = mat3.normalFromMat4(mat3.create(), model);

  gl.useProgram(program);
  gl.uniformMatrix4fv(uniforms.uModel, false, model);
  gl.uniformMatrix4fv(uniforms.uView, false, view);
  gl.uniformMatrix4fv(uniforms.uProjection, false, projection);
  gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, normalMatrix);
  gl.uniform1f(uniforms.uTime, (timeMs / 1000) % TIME_WRAP_SECONDS);

  // --- Textures ---
  const useTex = currentModel.hasUVs && ui.texEnabled;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, textureA);
  gl.uniform1i(uniforms.uTexture, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, textureB);
  gl.uniform1i(uniforms.uTexture2, 1);
  gl.uniform1f(uniforms.uBlend, ui.texBlend);
  gl.uniform1i(uniforms.uHasTexture, useTex ? 1 : 0);
  // magenta still means "model has no UVs"; plain grey means "textures switched off"
  gl.uniform3fv(uniforms.uFallbackColor, currentModel.hasUVs ? [0.8, 0.8, 0.8] : FALLBACK_COLOR);

  // --- Lighting ---
  const lit = (on, rgb, k) => (on ? rgb.map((c) => c * k) : [0, 0, 0]);
  gl.uniform3fv(uniforms.uCameraPos, camera.getPosition());

  // Material
  gl.uniform3f(uniforms.uSpecularColor, ui.specStrength, ui.specStrength, ui.specStrength);
  gl.uniform1f(uniforms.uShininess, ui.shininess);

  // Ambient
  gl.uniform3fv(uniforms.uAmbientColor, ui.ambientColor.map((c) => c * ui.ambientI));

  // Directional: azimuth/elevation give the direction TOWARD the light; the shader wants the opposite
  const az = (ui.dirAz * Math.PI) / 180, el = (ui.dirEl * Math.PI) / 180;
  gl.uniform3f(uniforms.uDirLightDir,
    -Math.cos(el) * Math.sin(az), -Math.sin(el), -Math.cos(el) * Math.cos(az));
  gl.uniform3fv(uniforms.uDirLightColor, lit(ui.dirOn, ui.dirColor, ui.dirI));

  // Point light (optionally orbiting at the radius set by the X/Z sliders)
  let px = ui.ptX, pz = ui.ptZ;
  if (ui.ptOrbit) {
    const r = Math.hypot(ui.ptX, ui.ptZ), t = timeMs / 1000;
    px = r * Math.cos(t);
    pz = r * Math.sin(t);
  }
  gl.uniform3f(uniforms.uPointLightPos, px, ui.ptY, pz);
  gl.uniform3fv(uniforms.uPointLightColor, lit(ui.ptOn, ui.ptColor, ui.ptI));
  gl.uniform3f(uniforms.uPointAtten, 1.0, 0.1, 0.1);

  // Spot light, always aimed at the model's center
  gl.uniform3f(uniforms.uSpotPos, ui.spX, ui.spY, ui.spZ);
  const len = Math.hypot(ui.spX, ui.spY, ui.spZ) || 1;
  gl.uniform3f(uniforms.uSpotDir, -ui.spX / len, -ui.spY / len, -ui.spZ / len);
  gl.uniform3fv(uniforms.uSpotColor, lit(ui.spOn, ui.spColor, ui.spI));
  const outer = ui.spAngle, inner = Math.max(outer - Math.max(ui.spSoft, 0.5), 0);
  gl.uniform1f(uniforms.uSpotOuterCos, Math.cos((outer * Math.PI) / 180));
  gl.uniform1f(uniforms.uSpotInnerCos, Math.cos((inner * Math.PI) / 180));

  // TODO (artistic): update any values that change over time here.

  // --- Draw ---
  gl.bindVertexArray(currentModel.vao);
  gl.drawElements(gl.TRIANGLES, currentModel.indexCount, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(null);

  requestAnimationFrame(render);
}
