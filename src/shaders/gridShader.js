export const GridVertexShader = `
varying vec2 vUv;
varying vec3 vPosition;
varying float vDistance;

void main() {
  vUv = uv;
  vPosition = position;
  vDistance = length(cameraPosition - (modelViewMatrix * vec4(position, 1.0)).xyz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GridFragmentShader = `
uniform float uTime;
uniform float uAudioIntensity;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform float uPulse;
uniform vec2 uRippleCenter;
uniform float uRippleTime;

varying vec2 vUv;
varying vec3 vPosition;
varying float vDistance;

float grid(vec2 uv, float size) {
  vec2 grid = abs(fract(uv * size - 0.5) - 0.5) / fwidth(uv * size);
  return 1.0 - min(min(grid.x, grid.y), 1.0);
}

// 多层波纹函数
float multiRipple(vec2 pos, float time, float intensity) {
  float dist = length(pos - uRippleCenter);
  float ripple = 0.0;
  
  // 3层波纹，不同半径和透明度
  for(int i = 0; i < 3; i++) {
    float fi = float(i);
    float waveSpeed = 15.0 + fi * 3.0; // 快速移动
    float radius = mod(time * waveSpeed - fi * 8.0, 60.0);
    float waveWidth = 3.0 + fi * 1.5;
    
    float wave = 1.0 - smoothstep(0.0, waveWidth, abs(dist - radius));
    wave *= exp(-radius * 0.03); // 衰减
    wave *= (1.0 - fi * 0.25); // 每层透明度递减
    
    ripple += wave;
  }
  
  return ripple * intensity * 3.0; // 亮度是普通网格的3倍以上
}

// 故障偏移噪声
float glitchNoise(vec2 uv, float time) {
  return fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453 + time * 20.0);
}

void main() {
  vec2 uv = vUv * 100.0;
  
  // 故障偏移效果
  float glitchOffset = 0.0;
  if(uPulse > 0.3 && glitchNoise(vUv * 10.0, uTime) > 0.7) {
    glitchOffset = sin(uTime * 20.0) * 0.15; // 5-10px的随机水平错位
  }
  
  vec2 glitchUv = uv + vec2(glitchOffset * 100.0, 0.0);
  
  float mainGrid = grid(glitchUv, 1.0);
  float subGrid = grid(glitchUv, 10.0) * 0.3;
  
  // 多层波纹脉冲
  float rippleIntensity = uPulse * uAudioIntensity;
  float pulseWave = multiRipple(vPosition.xz, uTime, rippleIntensity);
  
  // 故障干扰
  float interference = sin(uv.x * 0.1 + uTime) * sin(uv.y * 0.1 + uTime * 0.7) * 0.2;
  
  // 波纹经过时的高亮（纯白色高光）
  vec3 rippleColor = vec3(1.0, 1.0, 1.0) * pulseWave;
  
  float gridValue = mainGrid + subGrid + interference;
  
  float fogFactor = smoothstep(200.0, 20.0, vDistance);
  gridValue *= fogFactor;
  
  float colorMix = sin(uTime * 0.5 + length(vPosition.xz) * 0.01) * 0.5 + 0.5;
  vec3 gridColor = mix(uColor1, uColor2, colorMix);
  
  // 混合波纹高亮
  vec3 finalColor = gridColor * gridValue + rippleColor;
  
  // 故障时的颜色偏移
  if(glitchOffset != 0.0) {
    finalColor.r = mix(finalColor.r, finalColor.r * 1.5, abs(glitchOffset));
  }
  
  float alpha = (gridValue + pulseWave) * fogFactor * (0.5 + uAudioIntensity * 0.5);
  alpha = clamp(alpha, 0.0, 1.0);
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
