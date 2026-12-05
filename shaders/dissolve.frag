uniform float uDissolve;    // 0..1 amount
uniform float uAnimate;     // > 0.5 = sweep automatically
uniform float uNoiseScale;
uniform float uEdgeWidth;
uniform vec3  uEdgeColor;

float hash31(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);
  if (dot(N, V) < 0.0) N = -N;       // inside faces get seen through the holes, so light them too

  float amt = uAnimate > 0.5 ? 0.5 + 0.5 * sin(uTime * 0.8) : uDissolve;
  float n = noise3(vWorldPosition * uNoiseScale);
  n = clamp((n - 0.25) / 0.5, 0.0, 1.0);             // stretch the noise to use the full 0..1 range

  float t = amt * (1.0 + uEdgeWidth);
  float cut = n - (t - uEdgeWidth);
  if (cut < 0.0) discard;                            // burned away

  float rim = 1.0 - smoothstep(0.0, uEdgeWidth, cut);  // 1 right at the burn edge
  vec3 c = mix(litColor(N, V, baseAlbedo()), uEdgeColor * 1.5, rim);
  fragColor = vec4(c, 1.0);
}