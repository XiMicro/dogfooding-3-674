export const RingVertexShader = `
uniform float uTime;
uniform float uBassIntensity;
uniform float uRotationSpeed;
uniform float uPulseScale;

varying vec2 vUv;
varying vec3 vNormal;
varying float vEmissive;

void main() {
  vUv = uv;
  vNormal = normal;
  
  vec3 pos = position;
  
  // 节拍时整体缩放脉动
  float pulse = 1.0 + uBassIntensity * 0.4 * sin(uTime * 20.0);
  pos *= pulse * uPulseScale;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const RingFragmentShader = `
uniform float uTime;
uniform vec3 uColor;
uniform float uEmissive;
uniform float uBassIntensity;

varying vec2 vUv;
varying vec3 vNormal;

void main() {
  // 基础颜色
  vec3 baseColor = uColor;
  
  // 能量流动效果
  float energy = sin(vUv.x * 20.0 + uTime * 5.0) * 0.5 + 0.5;
  energy = pow(energy, 2.0);
  
  // 节拍闪烁
  float flash = 1.0 + uBassIntensity * 2.0;
  
  // 边缘发光
  float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.0);
  
  // 最终颜色 - 高emissive值让Bloom生效
  vec3 finalColor = baseColor * uEmissive * flash;
  finalColor += baseColor * energy * 0.5;
  finalColor += vec3(1.0) * fresnel * uEmissive * 0.5;
  
  float alpha = 0.9 + fresnel * 0.1;
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
