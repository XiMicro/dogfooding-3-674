export const GridVertexShader = `
varying vec2 vUv;
varying vec3 vPosition;
varying float vDistance;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vPosition = position;
  vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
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
uniform float uRippleTime;
uniform float uRippleIntensity;

varying vec2 vUv;
varying vec3 vPosition;
varying vec3 vWorldPos;
varying float vDistance;

float grid(vec2 uv, float size) {
  vec2 grid = abs(fract(uv * size - 0.5) - 0.5) / fwidth(uv * size);
  return 1.0 - min(min(grid.x, grid.y), 1.0);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec2 uv = vUv * 100.0;
  vec2 centerOffset = vPosition.xz;
  float distFromCenter = length(centerOffset);
  
  float glitchOffset = 0.0;
  if (uRippleIntensity > 0.3) {
    float glitchNoise = noise(vec2(vPosition.x * 0.5, uTime * 10.0));
    float glitchTrigger = step(0.7, glitchNoise) * uRippleIntensity;
    glitchOffset = sin(uTime * 20.0 + vPosition.z * 0.5) * 10.0 * glitchTrigger;
  }
  
  uv.x += glitchOffset * 0.01;
  
  float mainGrid = grid(uv, 1.0);
  float subGrid = grid(uv, 10.0) * 0.3;
  
  float ripple1 = 0.0;
  float ripple2 = 0.0;
  float ripple3 = 0.0;
  
  if (uRippleIntensity > 0.0) {
    float rippleSpeed = 50.0;
    float rippleTime = mod(uRippleTime, 3.0);
    
    float rippleRadius1 = rippleTime * rippleSpeed;
    float rippleDist1 = abs(distFromCenter - rippleRadius1);
    float rippleWidth1 = 8.0;
    ripple1 = smoothstep(rippleWidth1, 0.0, rippleDist1) * (1.0 - rippleTime / 3.0);
    ripple1 *= uRippleIntensity * 3.0;
    
    float rippleRadius2 = (rippleTime + 1.0) * rippleSpeed * 0.7;
    float rippleDist2 = abs(distFromCenter - mod(rippleRadius2, 100.0));
    ripple2 = smoothstep(rippleWidth1 * 1.5, 0.0, rippleDist2) * (1.0 - rippleTime / 3.0) * 0.7;
    ripple2 *= uRippleIntensity * 2.5;
    
    float rippleRadius3 = (rippleTime + 2.0) * rippleSpeed * 0.5;
    float rippleDist3 = abs(distFromCenter - mod(rippleRadius3, 100.0));
    ripple3 = smoothstep(rippleWidth1 * 2.0, 0.0, rippleDist3) * (1.0 - rippleTime / 3.0) * 0.5;
    ripple3 *= uRippleIntensity * 2.0;
  }
  
  float totalRipple = ripple1 + ripple2 + ripple3;
  
  float pulseWave = sin(length(vPosition.xz) * 0.5 - uTime * 3.0) * 0.5 + 0.5;
  pulseWave = pow(pulseWave, 4.0) * uPulse * uAudioIntensity;
  
  float interference = sin(uv.x * 0.1 + uTime) * sin(uv.y * 0.1 + uTime * 0.7) * 0.2;
  
  float gridValue = mainGrid + subGrid + pulseWave + interference;
  
  float fogFactor = smoothstep(200.0, 20.0, vDistance);
  gridValue *= fogFactor;
  
  float colorMix = sin(uTime * 0.5 + length(vPosition.xz) * 0.01) * 0.5 + 0.5;
  vec3 gridColor = mix(uColor1, uColor2, colorMix);
  
  vec3 rippleColor = vec3(1.0, 1.0, 1.0);
  rippleColor = mix(rippleColor, uColor1, 0.3);
  
  vec3 finalColor = gridColor * gridValue;
  finalColor += rippleColor * totalRipple;
  
  float alpha = (gridValue + totalRipple * 0.5) * fogFactor * (0.5 + uAudioIntensity * 0.5);
  alpha = clamp(alpha, 0.0, 1.0);
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
