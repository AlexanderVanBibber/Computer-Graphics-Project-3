uniform float uSplitMode;     // which vExtra channel: 0 top half, 1 random, 2 distance, 3 parity
uniform float uSplitSoft;
uniform vec3  uLightDirA;
uniform vec3  uLightDirB;
uniform vec3  uLightColorA;
uniform vec3  uLightColorB;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);
  vec3 albedo = baseAlbedo();

  float flag = vExtra[int(uSplitMode + 0.5)];
  float t = smoothstep(0.5 - uSplitSoft, 0.5 + uSplitSoft, flag);   // 0 = group B, 1 = group A

  vec3 shadeA = blinnPhong(N, V, normalize(uLightDirA), uLightColorA, albedo);
  vec3 shadeB = blinnPhong(N, V, normalize(uLightDirB), uLightColorB, albedo);

  fragColor = vec4(uAmbientColor * albedo + mix(shadeB, shadeA, t), 1.0);
}