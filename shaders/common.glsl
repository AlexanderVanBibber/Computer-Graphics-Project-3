#version 300 es
precision highp float;

in vec2 vTexCoord;
in vec3 vWorldNormal;
in vec3 vWorldPosition;
in vec3 vBary;
in vec4 vExtra;
flat in vec3 vTriIds;

uniform sampler2D uTexture;
uniform sampler2D uTexture2;
uniform float uBlend;
uniform bool uHasTexture;
uniform vec3 uFallbackColor;
uniform float uTime;
uniform vec3 uCameraPos;

uniform vec3 uSpecularColor;
uniform float uShininess;
uniform vec3 uAmbientColor;
uniform vec3 uDirLightDir;
uniform vec3 uDirLightColor;
uniform vec3 uPointLightPos;
uniform vec3 uPointLightColor;
uniform vec3 uPointAtten;
uniform vec3 uSpotPos;
uniform vec3 uSpotDir;
uniform vec3 uSpotColor;
uniform float uSpotInnerCos;
uniform float uSpotOuterCos;

out vec4 fragColor;

vec3 baseAlbedo() {
  return uHasTexture ? mix(texture(uTexture, vTexCoord).rgb,
                           texture(uTexture2, vTexCoord).rgb, uBlend)
                     : uFallbackColor;
}

vec3 blinnPhong(vec3 N, vec3 V, vec3 L, vec3 lightColor, vec3 albedo) {
  float NdotL = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), uShininess) * step(0.0, NdotL);
  return albedo * lightColor * NdotL + uSpecularColor * lightColor * spec;
}

// Full lighting: ambient + directional + point + spot
vec3 litColor(vec3 N, vec3 V, vec3 albedo) {
  vec3 color = uAmbientColor * albedo;
  color += blinnPhong(N, V, normalize(-uDirLightDir), uDirLightColor, albedo);

  vec3 toP = uPointLightPos - vWorldPosition;
  float dP = length(toP);
  color += blinnPhong(N, V, toP / dP, uPointLightColor, albedo)
           / (uPointAtten.x + uPointAtten.y * dP + uPointAtten.z * dP * dP);

  vec3 toS = uSpotPos - vWorldPosition;
  float dS = length(toS);
  float cone = smoothstep(uSpotOuterCos, uSpotInnerCos, dot(-toS / dS, normalize(uSpotDir)));
  color += cone * blinnPhong(N, V, toS / dS, uSpotColor, albedo)
           / (uPointAtten.x + uPointAtten.y * dS + uPointAtten.z * dS * dS);
  return color;
}