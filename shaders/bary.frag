uniform float uMode;        // 0 wireframe, 1 center dots, 2 coordinate range, 3 stripes
uniform float uEdgeWidth;   // wireframe line width, in pixels
uniform vec3  uEdgeColor;
uniform float uBandLo;
uniform float uBandHi;
uniform vec3  uColorA;
uniform vec3  uColorB;
uniform float uStripeFreq;

float band(float b, float lo, float hi) {
  float aa = fwidth(b) + 1e-4;
  return smoothstep(lo - aa, lo + aa, b) * (1.0 - smoothstep(hi - aa, hi + aa, b));
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);
  vec3 albedo = baseAlbedo();
  float edge = 0.0;
  int mode = int(uMode + 0.5);

  if (mode == 0) {
    // Wireframe: how close is this pixel to the nearest triangle edge?
    vec3 w = smoothstep(vec3(0.0), fwidth(vBary) * uEdgeWidth, vBary);
    edge = 1.0 - min(min(w.x, w.y), w.z);
  } else if (mode == 1) {
    // Dot at the center of every triangle; Band high sets its size
    float r = length(vBary - vec3(1.0 / 3.0));
    float R = uBandHi * 0.408;                       // 0.408 = largest circle that fits in the triangle
    float aa = fwidth(r) + 1e-4;
    albedo = mix(albedo, uColorA, 1.0 - smoothstep(R - aa, R + aa, r));
  } else if (mode == 2) {
    // Color A where the first coordinate is in range, color B where the second is
    albedo = mix(albedo, uColorA, band(vBary.x, uBandLo, uBandHi));
    albedo = mix(albedo, uColorB, band(vBary.y, uBandLo, uBandHi));
  } else {
    // Stripes alternating A and B across each triangle
    float f = vBary.x * uStripeFreq;
    float aa = fwidth(f) + 1e-4;
    albedo = mix(uColorA, uColorB, smoothstep(0.5 - aa, 0.5 + aa, fract(f)));
  }

  fragColor = vec4(mix(litColor(N, V, albedo), uEdgeColor, edge), 1.0);
}