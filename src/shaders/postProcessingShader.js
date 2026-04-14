export const PostProcessingVertexShader = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const PostProcessingFragmentShader = `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uBloomIntensity;
uniform float uCRTIntensity;
uniform float uAberrationIntensity;
uniform float uVignetteIntensity;
uniform vec2 uResolution;
uniform float uGlitchIntensity;
uniform float uGlitchSeed;
uniform float uBassIntensity;

varying vec2 vUv;

float hash(float n) {
  return fract(sin(n) * 43758.5453);
}

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash2(i);
  float b = hash2(i + vec2(1.0, 0.0));
  float c = hash2(i + vec2(0.0, 1.0));
  float d = hash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec3 blur(sampler2D tex, vec2 uv, float radius) {
  vec3 color = vec3(0.0);
  vec2 texelSize = 1.0 / uResolution * radius;
  
  float total = 0.0;
  
  for (float x = -4.0; x <= 4.0; x += 1.0) {
    for (float y = -4.0; y <= 4.0; y += 1.0) {
      float weight = 1.0 - length(vec2(x, y)) / 6.0;
      weight = max(weight, 0.0);
      color += texture2D(tex, uv + vec2(x, y) * texelSize).rgb * weight;
      total += weight;
    }
  }
  
  return color / total;
}

void main() {
  vec2 uv = vUv;
  vec3 originalColor = texture2D(tDiffuse, uv).rgb;
  vec3 finalColor = originalColor;
  
  float glitchEffect = uGlitchIntensity;
  float autoGlitch = step(0.97, hash(floor(uTime * 2.0) + uGlitchSeed));
  glitchEffect = max(glitchEffect, autoGlitch * uBassIntensity * 2.0);
  
  if (glitchEffect > 0.0) {
    float sliceY = floor(uv.y * 20.0 + uGlitchSeed * 10.0);
    float sliceNoise = hash(sliceY + floor(uTime * 30.0));
    
    if (sliceNoise > 0.7) {
      float offset = (sliceNoise - 0.7) * 0.15 * glitchEffect;
      offset = sign(hash(sliceY + 1.0) - 0.5) * offset;
      uv.x += offset;
    }
    
    float blockGlitch = step(0.85, hash2(floor(uv * vec2(8.0, 6.0)) + floor(uTime * 15.0)));
    if (blockGlitch > 0.0) {
      uv += vec2(
        (hash(floor(uTime * 50.0)) - 0.5) * 0.1 * glitchEffect,
        (hash(floor(uTime * 50.0) + 100.0) - 0.5) * 0.05 * glitchEffect
      );
    }
  }
  
  finalColor = texture2D(tDiffuse, uv).rgb;
  
  if (uAberrationIntensity > 0.0 || glitchEffect > 0.0) {
    float aberration = uAberrationIntensity * 0.015;
    vec2 centerOffset = uv - 0.5;
    float aberrationAmount = length(centerOffset) * aberration;
    
    float glitchAberration = glitchEffect * 0.03;
    aberrationAmount += glitchAberration;
    
    float r = texture2D(tDiffuse, uv + vec2(aberrationAmount * 1.5, 0.0)).r;
    float g = texture2D(tDiffuse, uv).g;
    float b = texture2D(tDiffuse, uv - vec2(aberrationAmount * 1.5, 0.0)).b;
    
    vec3 aberratedColor = vec3(r, g, b);
    finalColor = mix(finalColor, aberratedColor, max(uAberrationIntensity, glitchEffect));
  }
  
  if (glitchEffect > 0.3) {
    float scanlineGlitch = sin(uv.y * uResolution.y * 0.5 + uTime * 100.0) * 0.5 + 0.5;
    scanlineGlitch = step(0.8, scanlineGlitch) * glitchEffect;
    finalColor = mix(finalColor, finalColor.gbr, scanlineGlitch * 0.5);
    
    float noiseVal = hash2(uv * uResolution + uTime * 1000.0);
    finalColor += (noiseVal - 0.5) * 0.3 * glitchEffect;
  }
  
  if (uBloomIntensity > 0.0) {
    float brightness = dot(originalColor, vec3(0.2126, 0.7152, 0.0722));
    float bloomThreshold = smoothstep(0.2, 0.6, brightness);
    
    vec3 bloomColor = blur(tDiffuse, uv, 4.0) * bloomThreshold;
    bloomColor += blur(tDiffuse, uv, 8.0) * bloomThreshold * 0.5;
    bloomColor += blur(tDiffuse, uv, 12.0) * bloomThreshold * 0.3;
    
    finalColor = finalColor + bloomColor * uBloomIntensity * 1.5;
  }
  
  if (uCRTIntensity > 0.0) {
    float scanline = sin(uv.y * uResolution.y * 1.5) * 0.5 + 0.5;
    scanline = scanline * 0.25 + 0.75;
    
    float scanline2 = sin(uv.x * uResolution.x * 0.3 + uTime * 8.0) * 0.5 + 0.5;
    scanline2 = scanline2 * 0.08 + 0.92;
    
    float crtEffect = scanline * scanline2;
    
    float curve = 1.0 - pow(length(uv - 0.5) * 1.2, 2.0) * 0.3;
    crtEffect *= curve;
    
    finalColor = mix(finalColor, finalColor * crtEffect, uCRTIntensity);
  }
  
  if (uVignetteIntensity > 0.0) {
    vec2 vignetteUV = uv * (1.0 - uv.yx);
    float vignette = vignetteUV.x * vignetteUV.y * 15.0;
    vignette = pow(vignette, 0.25);
    finalColor = mix(finalColor, finalColor * vignette, uVignetteIntensity);
  }
  
  float noise = fract(sin(dot(uv, vec2(12.9898, 78.233)) + uTime) * 43758.5453);
  finalColor += (noise * 2.0 - 1.0) * 0.015;
  
  gl_FragColor = vec4(finalColor, 1.0);
}
`;
