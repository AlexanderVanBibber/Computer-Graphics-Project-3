uniform float uVcMix;       // 0 = normal look, 1 = pure vertex colors
uniform float uHueShift;
uniform float uSaturation;
uniform float uShowSeams;   // > 0.5 = darken where regions meet

float hash11(float n) { return fract(sin(n * 127.1) * 43758.5453); }

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);

  // The largest barycentric coordinate belongs to the nearest corner
  int k = vBary.x > vBary.y ? (vBary.x > vBary.z ? 0 : 2)
                            : (vBary.y > vBary.z ? 1 : 2);
  float id = vTriIds[k];                             // that corner's original vertex index
  vec3 vc = hsv2rgb(vec3(fract(hash11(id) + uHueShift), uSaturation, 1.0));

  vec3 c = litColor(N, V, mix(baseAlbedo(), vc, uVcMix));

  if (uShowSeams > 0.5) {
    float m1 = max(max(vBary.x, vBary.y), vBary.z);
    float m3 = min(min(vBary.x, vBary.y), vBary.z);
    float m2 = (vBary.x + vBary.y + vBary.z) - m1 - m3;   // the middle value
    float d = m1 - m2;                                    // 0 where two regions meet
    float seam = 1.0 - smoothstep(0.0, fwidth(d) * 1.5 + 1e-4, d);
    c = mix(c, c * 0.3, seam);
  }
  fragColor = vec4(c, 1.0);
}