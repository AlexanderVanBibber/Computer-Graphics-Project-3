void main() {
  vec3 V = normalize(uCameraPos - vWorldPosition);
  vec3 dir = -V;                                               // ray from the eye to the floor
  vec3 c = floorColor(vWorldPosition, dir);

  float k = uPlaneReflect * (0.35 + 0.65 * pow(1.0 - abs(dir.y), 3.0));  // same mirror strength as floorColor
  float fade = 1.0 - smoothstep(4.0, 8.0, length(vWorldPosition.xz));
  c = mix(vec3(0.15, 0.15, 0.17), c, fade);                    // fade into the background at the edge
  c = 1.0 - exp(-1.6 * c);

  fragColor = vec4(c, 1.0 - k);                                // alpha lets the mirrored gems show through
}