void main() {
  vec3 V = normalize(uCameraPos - vWorldPosition);
  vec3 dir = -V;                                               // ray from the eye to the floor
  vec3 c = floorColor(vWorldPosition, dir);

  float k = uPlaneReflect * (0.35 + 0.65 * pow(1.0 - abs(dir.y), 3.0));  // same mirror strength as floorColor
  float fade = 1.0 - smoothstep(25.0, 55.0, length(vWorldPosition.xz));
  c = 1.0 - exp(-1.6 * c);               // tone-map the floor first
  c = mix(bgColor(dir), c, fade);        // then fade to the actual background color

  fragColor = vec4(c, 1.0 - k);                                // alpha lets the mirrored gems show through
}