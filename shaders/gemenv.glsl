// Shared by gem.frag and plane.frag.
uniform float uGemPanel;      // brightness of the studio light panels
uniform float uGemEnvRot;     // environment rotation, degrees
uniform float uGemEnvSpin;    // > 0.5 = environment rotates over time

uniform float uLtCount;       // number of colored lights, 1..8
uniform float uLtAz;          // direction of the cluster's center, degrees
uniform float uLtEl;          // elevation of the cluster's center, degrees (90 = straight up)
uniform float uLtSpread;      // angular radius of the cluster, degrees
uniform float uLtSize;        // size of each visible dot, degrees
uniform float uLtBright;
uniform float uLtHue;         // 0..1 hue offset for the whole set
uniform float uLtTwinkle;     // 0..1

uniform float uPlaneOn;       // > 0.5 = floor exists
uniform float uPlaneY;        // floor height
uniform vec3  uPlaneColor;
uniform float uPlaneReflect;  // 0..1 mirror strength

uniform float uBgMode;     // 0 = studio (what the gems reflect), 1 = gradient, 2 = solid color
uniform vec3  uBgTop;
uniform vec3  uBgBottom;
uniform float uBgBright;

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec3 rotY(vec3 d, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);
}

float panel(vec3 d, vec3 dir, float size) {
  return smoothstep(size, size + 0.02, dot(d, normalize(dir)));
}

// ---- colored light cluster: directions TOWARD each light ----
vec3 ltDir(int i) {
  float az = radians(uLtAz), el = radians(uLtEl);
  vec3 c = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  vec3 up = abs(c.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 u = normalize(cross(up, c));
  vec3 v = cross(c, u);
  float a = float(i) * 2.39996 + uTime * 0.15;               // sunflower pattern, slowly turning
  float r = tan(radians(uLtSpread)) * sqrt((float(i) + 0.5) / uLtCount);
  return normalize(c + r * (cos(a) * u + sin(a) * v));
}

vec3 ltColor(int i) {
  float tw = 1.0 - uLtTwinkle * (0.5 + 0.5 * sin(uTime * (2.0 + float(i) * 1.3) + float(i) * 5.0));
  return hsv2rgb(vec3(fract(float(i) / uLtCount + uLtHue), 0.75, 1.0)) * tw * uLtBright;
}

// Sharp colored highlights on a facet from every light in the cluster
vec3 ltGlints(vec3 N, vec3 V) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uLtCount) break;
    vec3 L = ltDir(i);
    vec3 H = normalize(L + V);
    s += ltColor(i) * pow(max(dot(N, H), 0.0), max(uShininess, 40.0)) * step(0.0, dot(N, L));
  }
  return s;
}

// ---- the studio that everything reflects ----
vec3 envMap(vec3 d) {
  vec3 dr = rotY(d, radians(uGemEnvRot) + (uGemEnvSpin > 0.5 ? uTime * 0.5 : 0.0));
  vec3 col = mix(vec3(0.02, 0.02, 0.05), vec3(0.30, 0.40, 0.65), dr.y * 0.5 + 0.5) * 0.5;
  vec3 P = vec3(uGemPanel);
  col += P * vec3(1.0, 1.0, 0.95) * panel(dr, vec3( 0.5,  0.8,  0.3), 0.90);
  col += P * vec3(1.0, 0.75, 0.5) * panel(dr, vec3(-0.7,  0.3,  0.6), 0.88);
  col += P * vec3(0.5, 0.75, 1.0) * panel(dr, vec3( 0.0, -0.3, -1.0), 0.92);
  col += P * vec3(1.0)            * panel(dr, vec3( 0.8, -0.2, -0.4), 0.93);
  col += P * vec3(1.0, 0.6, 0.8)  * panel(dr, vec3(-0.3,  0.9, -0.5), 0.94);
  float ang = atan(dr.z, dr.x);
  col += P * 0.6 * smoothstep(0.85, 0.95, sin(ang * 4.0))
                 * (1.0 - smoothstep(0.05, 0.35, abs(dr.y - 0.15)));

  // colored points of light: fixed in the world, not rotated with the environment
  float cs = cos(radians(uLtSize));
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uLtCount) break;
    col += ltColor(i) * 2.0 * smoothstep(cs, mix(cs, 1.0, 0.4), dot(d, ltDir(i)));
  }
  return col;
}

// What the camera sees where nothing else is drawn. The result is display-ready.
vec3 bgColor(vec3 dir) {
  if (uBgMode < 0.5) return 1.0 - exp(-1.6 * envMap(dir) * uBgBright);
  if (uBgMode < 1.5) return mix(uBgBottom, uBgTop, smoothstep(-0.4, 0.6, dir.y)) * uBgBright;
  return uBgBottom * uBgBright;
}

// What the floor looks like where a ray travelling along `dir` hits it at `hit`
vec3 floorColor(vec3 hit, vec3 dir) {
  float c = clamp(-dir.y, 0.0, 1.0);                          // cosine of the incidence angle
  float k = uPlaneReflect * (0.35 + 0.65 * pow(1.0 - c, 3.0)); // more mirror-like at grazing angles
  vec3 refl = envMap(vec3(dir.x, -dir.y, dir.z));              // the floor mirrors the studio and the lights

  vec3 wash = vec3(0.0);                                       // colored light pooled under the gems
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uLtCount) break;
    wash += ltColor(i) * max(ltDir(i).y, 0.0);
  }
  float pool = exp(-dot(hit.xz, hit.xz) * 0.6);
  return uPlaneColor + wash / max(uLtCount, 1.0) * pool * 0.6 + refl * k;
}