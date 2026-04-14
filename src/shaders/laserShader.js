export const LaserVertexShader = `
uniform float uTime;
uniform float uBassIntensity;
uniform float uHeight;

varying vec2 vUv;
varying float vHeight;

void main() {
  vUv = uv;
  vHeight = position.y;
  
  vec3 pos = position;
  pos.y *= uHeight;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const LaserFragmentShader = `
uniform float uTime;
uniform float uBassIntensity;
uniform vec3 uColor;
uniform float uIntensity;

varying vec2 vUv;
varying float vHeight;

void main() {
  // 体积光效果
  float glow = 1.0 - abs(vUv.x - 0.5) * 2.0;
  glow = pow(glow, 0.5);
  
  // 垂直扫描线
  float scanline = sin(vHeight * 20.0 - uTime * 10.0) * 0.5 + 0.5;
  scanline = scanline * 0.3 + 0.7;
  
  // 能量脉冲
  float pulse = sin(vHeight * 5.0 - uTime * 5.0) * 0.5 + 0.5;
  pulse = pow(pulse, 3.0) * uBassIntensity;
  
  // 核心亮度
  float core = glow * scanline + pulse * 2.0;
  
  vec3 finalColor = uColor * core * uIntensity;
  
  // 添加白色核心
  finalColor += vec3(1.0) * pow(glow, 4.0) * 0.5;
  
  float alpha = core * 0.8;
  alpha = clamp(alpha, 0.0, 1.0);
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;

export const ArcVertexShader = `
uniform float uTime;
uniform vec3 uStart;
uniform vec3 uEnd;
uniform float uIntensity;

attribute float aProgress;

varying float vProgress;
varying float vIntensity;

// 噪声函数
float noise(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

void main() {
  vProgress = aProgress;
  vIntensity = uIntensity;
  
  // 贝塞尔曲线扭曲
  vec3 mid = (uStart + uEnd) * 0.5;
  mid += vec3(
    sin(uTime * 15.0 + aProgress * 10.0) * 2.0,
    cos(uTime * 12.0 + aProgress * 8.0) * 3.0,
    sin(uTime * 18.0 + aProgress * 12.0) * 2.0
  );
  
  // 二次贝塞尔曲线
  float t = aProgress;
  float oneMinusT = 1.0 - t;
  
  vec3 pos = oneMinusT * oneMinusT * uStart 
           + 2.0 * oneMinusT * t * mid 
           + t * t * uEnd;
  
  // 添加高频抖动
  pos += vec3(
    noise(pos + uTime) - 0.5,
    noise(pos + uTime + 100.0) - 0.5,
    noise(pos + uTime + 200.0) - 0.5
  ) * 0.3 * uIntensity;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = (8.0 + uIntensity * 5.0) / gl_Position.w * 100.0;
}
`;

export const ArcFragmentShader = `
uniform vec3 uColor;

varying float vProgress;
varying float vIntensity;

void main() {
  vec2 center = gl_PointCoord - 0.5;
  float dist = length(center);
  
  if(dist > 0.5) discard;
  
  // 白色核心 + 彩色光晕
  float core = 1.0 - smoothstep(0.0, 0.2, dist);
  float glow = 1.0 - smoothstep(0.0, 0.5, dist);
  
  vec3 coreColor = vec3(1.0) * core;
  vec3 glowColor = uColor * glow * vIntensity;
  
  vec3 finalColor = coreColor + glowColor;
  float alpha = (core + glow * 0.5) * vIntensity;
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
