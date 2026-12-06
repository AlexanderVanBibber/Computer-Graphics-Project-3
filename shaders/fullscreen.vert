#version 300 es
uniform mat4 uView;
uniform mat4 uProjection;
uniform vec3 uCameraPos;

out vec2 vTexCoord;
out vec3 vWorldNormal;
out vec3 vWorldPosition;
out vec3 vBary;
out vec4 vExtra;
flat out vec3 vTriIds;

void main() {
  vec2 ndc = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 1.0, 1.0);

  // direction of the ray through this pixel, in world space
  vec3 viewDir = vec3(ndc.x / uProjection[0][0], ndc.y / uProjection[1][1], -1.0);
  vec3 worldDir = transpose(mat3(uView)) * viewDir;

  vWorldPosition = uCameraPos + worldDir;     // the fragment shader recovers the ray from this
  vTexCoord = vec2(0.0);
  vWorldNormal = vec3(0.0, 1.0, 0.0);
  vBary = vec3(0.0);
  vExtra = vec4(0.0);
  vTriIds = vec3(0.0);
}