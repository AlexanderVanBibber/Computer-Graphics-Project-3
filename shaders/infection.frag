uniform float uProgress;      // 0..1, used when auto-play is off
uniform float uAutoPlay;      // > 0.5 = loop automatically
uniform float uSpeed;
uniform float uFrontWidth;
uniform vec3  uInfectedColor;
uniform vec3  uGlowColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);

  float p = uAutoPlay > 0.5 ? clamp(fract(uTime * uSpeed) * 1.2, 0.0, 1.0)   // brief hold at 100%
                            : uProgress;
  float d = vExtra.z;                                  // distance from the seed vertex, 0..1
  float front = p * (1.0 + uFrontWidth);
  float infected = 1.0 - smoothstep(front - uFrontWidth, front, d);
  float glow = infected * (1.0 - infected) * 4.0;      // peaks on the moving front

  vec3 c = litColor(N, V, mix(baseAlbedo(), uInfectedColor, infected));
  c += uGlowColor * glow * 1.2;
  fragColor = vec4(c, 1.0);
}