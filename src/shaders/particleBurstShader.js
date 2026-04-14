export const ParticleBurstVertexShader = `
uniform float uTime;
uniform float uHighFreqIntensity;
uniform float uTrigger;

attribute vec3 aVelocity;
attribute vec3 aOffset;
attribute float aIndex;
attribute float aLife;

varying float vLife;
varying float vSpeed;

// 伪随机数
float rand(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  // 基于时间的生命周期计算
  float timeOffset = aIndex * 0.01;
  float life = fract((uTime + timeOffset) * 0.5);
  
  // 触发时重置
  float triggerBoost = uTrigger > 0.5 ? 1.0 : 0.0;
  
  // 位置计算 - 从中心向上喷射
  vec3 pos = aOffset;
  
  // 爆发力度 - 初始速度随机方向，Y轴正向偏置
  vec3 velocity = aVelocity;
  velocity.y = abs(velocity.y) + 0.5; // Y轴正向偏置
  velocity *= (2.0 + uHighFreqIntensity * 3.0 + triggerBoost * 5.0);
  
  // 应用重力和速度
  float t = life * 2.0;
  pos += velocity * t;
  pos.y -= 4.9 * t * t; // 重力
  
  // 循环重置
  if(pos.y < 0.0) {
    pos.y = 0.0;
    life = 0.0;
  }
  
  vLife = 1.0 - life;
  vSpeed = length(velocity);
  
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  
  // 拖尾效果 - 基于速度拉伸
  float stretch = 1.0 + vSpeed * 0.5;
  gl_PointSize = (4.0 + uHighFreqIntensity * 4.0) * stretch / -mvPosition.z * 100.0;
  
  gl_Position = projectionMatrix * mvPosition;
}
`;

export const ParticleBurstFragmentShader = `
uniform float uTime;
uniform float uHighFreqIntensity;

varying float vLife;
varying float vSpeed;

// 颜色渐变 - 白->青->紫
vec3 getGradientColor(float t) {
  vec3 white = vec3(1.0, 1.0, 1.0);
  vec3 cyan = vec3(0.0, 0.95, 1.0);
  vec3 purple = vec3(0.75, 0.0, 1.0);
  
  if(t < 0.3) {
    return mix(white, cyan, t / 0.3);
  } else if(t < 0.7) {
    return mix(cyan, purple, (t - 0.3) / 0.4);
  } else {
    return purple;
  }
}

void main() {
  vec2 center = gl_PointCoord - 0.5;
  float dist = length(center);
  
  if(dist > 0.5) discard;
  
  // 拖尾形状 - 基于速度方向拉伸
  float stretchFactor = 1.0 - smoothstep(0.0, 0.5, dist);
  
  // 核心亮度
  float core = 1.0 - smoothstep(0.0, 0.2, dist);
  
  // 光晕
  float glow = 1.0 - smoothstep(0.0, 0.5, dist);
  glow = pow(glow, 2.0);
  
  // 基于生命周期的颜色
  float colorT = 1.0 - vLife;
  vec3 particleColor = getGradientColor(colorT);
  
  // 高饱和度增强
  particleColor = mix(particleColor, vec3(1.0), core * 0.5);
  
  vec3 finalColor = particleColor * (core + glow * 0.8) * 2.0;
  float alpha = (core + glow * 0.5) * vLife;
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
