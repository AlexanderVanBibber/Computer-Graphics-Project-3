uniform float uAxis;        // 0 = X, 1 = Y, 2 = Z
uniform float uSpacing;     // distance between lines
uniform float uLineWidth;   // fraction of the spacing
uniform vec3  uLineColor;
uniform vec3  uRampLow;
uniform vec3  uRampHigh;
uniform float uRampMix;     // 0 = keep the texture, 1 = pure ramp

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);

  float h = vWorldPosition[int(uAxis + 0.5)];
  float t = clamp(h * 0.5 + 0.5, 0.0, 1.0);          // the model fits in [-1, 1]
  vec3 albedo = mix(baseAlbedo(), mix(uRampLow, uRampHigh, t), uRampMix);

  float f = h / uSpacing;
  float d = abs(fract(f + 0.5) - 0.5);               // 0 on a line, 0.5 halfway between lines
  float aa = fwidth(f);                              // keeps lines smooth at any zoom
  float line = 1.0 - smoothstep(uLineWidth * 0.5 - aa, uLineWidth * 0.5 + aa, d);

  fragColor = vec4(mix(litColor(N, V, albedo), uLineColor, line), 1.0);
}