uniform float uBands;
uniform vec3  uShadowTint;
uniform vec3  uRimColor;
uniform float uRimPower;
uniform float uOutlineWidth;
uniform vec3  uOutlineColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);
  vec3 albedo = baseAlbedo();

  // Brightness from all lights, measured on a white surface, then snapped into bands
  vec3 lit = litColor(N, V, vec3(1.0));
  float li = clamp(dot(lit, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
  float bands = max(floor(uBands + 0.5), 2.0);
  float q = floor(li * bands) / bands;
  vec3 c = albedo * mix(uShadowTint, vec3(1.0), q);

  float ndv = max(dot(N, V), 0.0);

  // Hard-edged rim light
  float rim = pow(1.0 - ndv, uRimPower);
  c = mix(c, uRimColor, smoothstep(0.4, 0.5, rim));

  // Outline where the surface turns edge-on to the camera
  float outline = 1.0 - smoothstep(uOutlineWidth, uOutlineWidth + 0.05, ndv);
  c = mix(c, uOutlineColor, outline);

  fragColor = vec4(c, 1.0);
}