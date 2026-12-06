void main() {
  vec3 dir = normalize(vWorldPosition - uCameraPos);
  fragColor = vec4(bgColor(dir), 1.0);
}