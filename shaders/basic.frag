#version 300 es
// basic.frag — STUDENT FILE. Decides the color of each pixel.
// Right now: the texture color only, with no lighting at all.
precision highp float;

in vec2 vTexCoord;
in vec3 vWorldNormal;   // interpolated normals are no longer unit length: normalize() before use
in vec3 vWorldPosition;

uniform sampler2D uTexture;
uniform bool uHasTexture;     // false if the model has no texture coordinates
uniform vec3 uFallbackColor;  // used when uHasTexture is false
uniform float uTime;          // seconds, wraps around every 1000 s (see main.js)

// Camera
uniform vec3 uCameraPos;

// Material
uniform vec3 uSpecularColor;
uniform float uShininess;

// Ambient light
uniform vec3 uAmbientColor;

// Directional light (uDirLightDir = direction the light travels)
uniform vec3 uDirLightDir;
uniform vec3 uDirLightColor;

// Point light
uniform vec3 uPointLightPos;
uniform vec3 uPointLightColor;
uniform vec3 uPointAtten;       // (constant, linear, quadratic)

// Spot light
uniform vec3 uSpotPos;
uniform vec3 uSpotDir;          // direction the spotlight points
uniform vec3 uSpotColor;
uniform float uSpotInnerCos;    // cos(inner angle): full brightness inside
uniform float uSpotOuterCos;    // cos(outer angle): zero brightness outside

uniform sampler2D uTexture2;   // texture B
uniform float uBlend;          // 0 = all A, 1 = all B

out vec4 fragColor;

// Blinn-Phong for one light. L points from the surface TO the light.
vec3 blinnPhong(vec3 N, vec3 V, vec3 L, vec3 lightColor, vec3 albedo) {
  float NdotL = max(dot(N, L), 0.0);
  vec3 diffuse = albedo * lightColor * NdotL;

  vec3 H = normalize(L + V);                       // halfway vector
  float spec = pow(max(dot(N, H), 0.0), uShininess);
  vec3 specular = uSpecularColor * lightColor * spec * step(0.0, NdotL); // no highlight on unlit side

  return diffuse + specular;
}

void main() {
  vec3 albedo = uFallbackColor;
  
  if (uHasTexture) {
    vec3 a = texture(uTexture,  vTexCoord).rgb;
    vec3 b = texture(uTexture2, vTexCoord).rgb;
    albedo = mix(a, b, uBlend);
  }

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraPos - vWorldPosition);

  // Ambient
  vec3 color = uAmbientColor * albedo;

  // Directional light: same direction everywhere, no falloff
  color += blinnPhong(N, V, normalize(-uDirLightDir), uDirLightColor, albedo);

  // Point light: direction varies per pixel, intensity falls off with distance
  {
    vec3 toLight = uPointLightPos - vWorldPosition;
    float d = length(toLight);
    float atten = 1.0 / (uPointAtten.x + uPointAtten.y * d + uPointAtten.z * d * d);
    color += atten * blinnPhong(N, V, toLight / d, uPointLightColor, albedo);
  }

  // Spot light: a point light restricted to a cone
  {
    vec3 toLight = uSpotPos - vWorldPosition;
    float d = length(toLight);
    vec3 L = toLight / d;
    float cosAngle = dot(-L, normalize(uSpotDir));
    float cone = smoothstep(uSpotOuterCos, uSpotInnerCos, cosAngle);
    float atten = 1.0 / (uPointAtten.x + uPointAtten.y * d + uPointAtten.z * d * d);
    color += cone * atten * blinnPhong(N, V, L, uSpotColor, albedo);
  }

  fragColor = vec4(color, 1.0);
}