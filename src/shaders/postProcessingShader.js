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

varying vec2 vUv;

// 噪声函数
float noise(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

vec3 blur(sampler2D tex, vec2 uv, float radius) {
  vec3 color = vec3(0.0);
  vec2 texelSize = 1.0 / uResolution * radius;
  
  float total = 0.0;
  
  for(float x = -4.0; x <= 4.0; x += 1.0) {
    for(float y = -4.0; y <= 4.0; y += 1.0) {
      float weight = 1.0 - length(vec2(x, y)) / 6.0;
      weight = max(weight, 0.0);
      color += texture2D(tex, uv + vec2(x, y) * texelSize).rgb * weight;
      total += weight;
    }
  }
  
  return color / total;
}

// Glitch效果函数
vec3 applyGlitch(vec3 color, vec2 uv, float intensity, float seed) {
  if(intensity < 0.01) return color;
  
  vec2 texel = 1.0 / uResolution;
  vec3 result = color;
  
  // RGB分离 - 红色左移20px，蓝色右移20px
  float rgbShift = 20.0 * texel.x * intensity;
  float r = texture2D(tDiffuse, uv + vec2(-rgbShift, 0.0)).r;
  float g = texture2D(tDiffuse, uv).g;
  float b = texture2D(tDiffuse, uv + vec2(rgbShift, 0.0)).b;
  
  result = vec3(r, g, b);
  
  // 画面切片 - 随机选取10%高度的画面条带，水平错位50px
  float sliceHeight = 0.1; // 10%高度
  float sliceY = floor(uv.y / sliceHeight) * sliceHeight;
  float sliceNoise = noise(vec2(sliceY, seed));
  
  if(sliceNoise > 0.5) {
    float sliceShift = (noise(vec2(sliceY, seed + 1.0)) - 0.5) * 2.0 * 50.0 * texel.x * intensity;
    vec2 sliceUv = vec2(uv.x + sliceShift, uv.y);
    
    // 只在切片区域内应用
    float inSlice = step(fract(uv.y / sliceHeight), 0.8);
    result = mix(result, texture2D(tDiffuse, sliceUv).rgb, inSlice * intensity);
  }
  
  // 随机颜色反转
  float invertNoise = noise(vec2(uv.y * 10.0, seed + uTime));
  if(invertNoise > 0.9) {
    result = 1.0 - result;
  }
  
  // 扫描线干扰
  float scanNoise = noise(vec2(0.0, uv.y * 100.0 + uTime * 50.0));
  if(scanNoise > 0.95) {
    result += vec3(0.3) * intensity;
  }
  
  return result;
}

void main() {
  vec2 uv = vUv;
  vec3 originalColor = texture2D(tDiffuse, uv).rgb;
  vec3 finalColor = originalColor;
  
  // Glitch效果（在色差之前应用）
  if(uGlitchIntensity > 0.0) {
    finalColor = applyGlitch(finalColor, uv, uGlitchIntensity, uGlitchSeed);
  }
  
  if(uAberrationIntensity > 0.0) {
    float aberration = uAberrationIntensity * 0.015;
    vec2 centerOffset = uv - 0.5;
    float aberrationAmount = length(centerOffset) * aberration;
    
    float r = texture2D(tDiffuse, uv + centerOffset * aberrationAmount * 1.2).r;
    float g = texture2D(tDiffuse, uv + centerOffset * aberrationAmount * 0.3).g;
    float b = texture2D(tDiffuse, uv - centerOffset * aberrationAmount).b;
    
    finalColor = mix(finalColor, vec3(r, g, b), uAberrationIntensity);
  }
  
  if(uBloomIntensity > 0.0) {
    float brightness = dot(originalColor, vec3(0.2126, 0.7152, 0.0722));
    float bloomThreshold = smoothstep(0.2, 0.6, brightness);
    
    vec3 bloomColor = blur(tDiffuse, uv, 4.0) * bloomThreshold;
    bloomColor += blur(tDiffuse, uv, 8.0) * bloomThreshold * 0.5;
    bloomColor += blur(tDiffuse, uv, 12.0) * bloomThreshold * 0.3;
    
    finalColor = finalColor + bloomColor * uBloomIntensity * 1.5;
  }
  
  if(uCRTIntensity > 0.0) {
    float scanline = sin(uv.y * uResolution.y * 1.5) * 0.5 + 0.5;
    scanline = scanline * 0.25 + 0.75;
    
    float scanline2 = sin(uv.x * uResolution.x * 0.3 + uTime * 8.0) * 0.5 + 0.5;
    scanline2 = scanline2 * 0.08 + 0.92;
    
    float crtEffect = scanline * scanline2;
    
    float curve = 1.0 - pow(length(uv - 0.5) * 1.2, 2.0) * 0.3;
    crtEffect *= curve;
    
    finalColor = mix(finalColor, finalColor * crtEffect, uCRTIntensity);
  }
  
  if(uVignetteIntensity > 0.0) {
    vec2 vignetteUV = uv * (1.0 - uv.yx);
    float vignette = vignetteUV.x * vignetteUV.y * 15.0;
    vignette = pow(vignette, 0.25);
    finalColor = mix(finalColor, finalColor * vignette, uVignetteIntensity);
  }
  
  float noiseVal = fract(sin(dot(uv, vec2(12.9898, 78.233)) + uTime) * 43758.5453);
  finalColor += (noiseVal * 2.0 - 1.0) * 0.015;
  
  gl_FragColor = vec4(finalColor, 1.0);
}
`;
