uniform float uMirror;         // 1 while drawing the mirrored copy under the floor
uniform vec3  uGemColor;
uniform float uGemIOR;
uniform float uGemDispersion;
uniform float uGemBounces;
uniform float uGemFacets;
uniform float uGemFlat;
uniform float uGemReflect;
uniform float uGemBright;
uniform float uGemGlint;
uniform float uGemOpacity;

// What a ray leaving the stone sees: the floor if it points down and hits it, else the studio
vec3 sceneLookup(vec3 origin, vec3 dir) {
  if (uPlaneOn > 0.5 && dir.y < -0.001 && origin.y > uPlaneY) {
    float t = (uPlaneY - origin.y) / dir.y;
    return floorColor(origin + dir * t, dir);
  }
  return envMap(dir);
}

void main() {
  // The mirrored copy is shaded as the REAL stone seen from the mirrored camera,
  // so un-mirror the position, normal, and camera before doing any lighting.
  vec3 wp = vWorldPosition;
  vec3 cam = uCameraPos;
  vec3 N = normalize(vWorldNormal);
  if (uMirror > 0.5) {
    wp.y  = 2.0 * uPlaneY - wp.y;
    cam.y = 2.0 * uPlaneY - cam.y;
    N.y   = -N.y;
  }
  vec3 V = normalize(cam - wp);
  if (uGemFlat > 0.5) N = normalize(cross(dFdx(wp), dFdy(wp)));   // true facet normal
  if (dot(N, V) < 0.0) N = -N;

  vec3 I = -V;
  float F0 = pow((uGemIOR - 1.0) / (uGemIOR + 1.0), 2.0);
  float fres = F0 + (1.0 - F0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);

  vec3 reflected = sceneLookup(wp, reflect(I, N));

  int bounces = int(uGemBounces + 0.5);
  vec3 iors = vec3(uGemIOR) + vec3(-1.0, 0.0, 1.0) * uGemDispersion;
  vec3 refracted;
  for (int c = 0; c < 3; c++) {
    vec3 r = refract(I, N, 1.0 / iors[c]);
    for (int b = 0; b < 3; b++) {
      if (b >= bounces) break;
      vec3 tweak = sin(N * uGemFacets * 0.7 + vec3(0.0, 2.1, 4.2) + float(b) * 1.7);
      vec3 nbRaw = -N + 0.7 * tweak;
      vec3 nb = dot(nbRaw, nbRaw) > 1e-4 ? normalize(nbRaw) : -N;
      r = reflect(r, nb);
    }
    refracted[c] = sceneLookup(wp, r)[c];
  }
  refracted *= pow(uGemColor, vec3(1.0 + 0.5 * float(bounces)));

  vec3 body = mix(refracted * uGemBright, reflected, clamp(fres * uGemReflect, 0.0, 1.0));
  vec3 glints = uGemGlint * ltGlints(N, V);
  if (uMirror < 0.5) glints += uGemGlint * litColor(N, V, vec3(0.0));

  // Clear through the middle of a facet, solid at grazing angles
  float alpha = mix(uGemOpacity, 1.0, clamp(fres * uGemReflect, 0.0, 1.0));

  body   = 1.0 - exp(-1.6 * body);
  glints = 1.0 - exp(-1.6 * glints);
  fragColor = vec4(body * alpha + glints, alpha);      // premultiplied alpha: glints stay bright
}