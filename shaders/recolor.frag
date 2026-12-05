uniform vec3 uBlackColor;     // color that replaces dark pixels
uniform float uThreshold;     // luminance below this counts as "black"
uniform float uSoftness;      // width of the blend at the threshold
uniform float uRecolorMode;   // 0 = dark texels, 1 = final lit color

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);
  vec3 albedo = baseAlbedo();
  vec3 c;
  if (uRecolorMode < 0.5) {
    float k = 1.0 - smoothstep(uThreshold, uThreshold + uSoftness, lum(albedo));
    c = litColor(N, V, mix(albedo, uBlackColor, k));
  } else {
    c = litColor(N, V, albedo);
    float k = 1.0 - smoothstep(uThreshold, uThreshold + uSoftness, lum(c));
    c = mix(c, uBlackColor, k);
  }
  fragColor = vec4(c, 1.0);
}