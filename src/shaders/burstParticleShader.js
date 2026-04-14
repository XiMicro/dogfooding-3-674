export const BurstParticleVertexShader = `
uniform float uTime;
uniform float uHighFreqIntensity;
uniform float uBurstTime;
uniform float uBurstActive;

attribute vec3 aVelocity;
attribute float aLife;
attribute float aIndex;

varying float vLife;
varying float vAlpha;
varying vec3 vColor;
varying vec2 vUv;

float rand(float n) {
  return fract(sin(n) * 43758.5453);
}

void main() {
  float life = aLife;
  
  if (uBurstActive > 0.5) {
    float burstAge = mod(uTime - uBurstTime + aIndex * 0.001, 2.0);
    life = burstAge / 2.0;
  }
  
  vLife = life;
  
  vec3 pos = position;
  
  float speed = 15.0 + rand(aIndex) * 10.0;
  float gravity = 9.8;
  float age = life * 2.0;
  
  pos += aVelocity * speed * age;
  pos.y -= gravity * age * age * 0.5;
  pos.y = max(pos.y, 0.0);
  
  float trailLength = 3.0 + uHighFreqIntensity * 2.0;
  vec3 trailDir = normalize(aVelocity);
  pos += trailDir * trailLength * (1.0 - life);
  
  float colorPhase = life;
  vec3 color1 = vec3(1.0, 1.0, 1.0);
  vec3 color2 = vec3(0.0, 0.95, 1.0);
  vec3 color3 = vec3(0.75, 0.0, 1.0);
  
  if (colorPhase < 0.33) {
    vColor = mix(color1, color2, colorPhase * 3.0);
  } else {
    vColor = mix(color2, color3, (colorPhase - 0.33) * 1.5);
  }
  
  vAlpha = (1.0 - life) * (1.0 - life);
  vAlpha *= uHighFreqIntensity * 2.0 + 0.5;
  
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  
  float size = 4.0 + uHighFreqIntensity * 6.0;
  size *= (1.0 - life * 0.5);
  
  gl_PointSize = size / -mvPosition.z * 100.0;
  gl_Position = projectionMatrix * mvPosition;
}
`;

export const BurstParticleFragmentShader = `
uniform float uTime;

varying float vLife;
varying float vAlpha;
varying vec3 vColor;

void main() {
  vec2 center = gl_PointCoord - 0.5;
  float dist = length(center);
  
  if (dist > 0.5) discard;
  
  float core = smoothstep(0.5, 0.0, dist);
  core = pow(core, 1.5);
  
  float glow = 1.0 - smoothstep(0.0, 0.5, dist);
  glow = pow(glow, 2.0);
  
  vec3 coreColor = vec3(1.0);
  vec3 finalColor = mix(vColor, coreColor, core * 0.5);
  finalColor *= glow * 1.5;
  
  float alpha = glow * vAlpha;
  alpha = clamp(alpha, 0.0, 1.0);
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
