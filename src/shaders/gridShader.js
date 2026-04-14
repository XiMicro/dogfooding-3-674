export const GridVertexShader = `
varying vec2 vUv;
varying vec3 vPosition;
varying float vDistance;

uniform float uTime;
uniform float uRippleTime1;
uniform float uRippleTime2;
uniform float uRippleTime3;

float random(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

void main() {
  vUv = uv;
  vPosition = position;
  vDistance = length(cameraPosition - (modelViewMatrix * vec4(position, 1.0)).xyz);
  
  vec3 pos = position;
  
  float dist = length(pos.xz);
  float glitchOffset = 0.0;
  
  float ripple1 = 1.0 - smoothstep(0.0, 100.0, dist - uRippleTime1 * 100.0);
  float ripple2 = 1.0 - smoothstep(0.0, 100.0, dist - uRippleTime2 * 100.0);
  float ripple3 = 1.0 - smoothstep(0.0, 100.0, dist - uRippleTime3 * 100.0);
  
  float totalRipple = ripple1 + ripple2 + ripple3;
  if (totalRipple > 0.1) {
    glitchOffset = sin(uTime * 20.0 + random(pos.xz) * 6.28) * totalRipple * 0.3;
  }
  
  pos.x += glitchOffset;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const GridFragmentShader = `
uniform float uTime;
uniform float uAudioIntensity;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform float uPulse;
uniform float uRippleTime1;
uniform float uRippleTime2;
uniform float uRippleTime3;

varying vec2 vUv;
varying vec3 vPosition;
varying float vDistance;

float grid(vec2 uv, float size) {
  vec2 grid = abs(fract(uv * size - 0.5) - 0.5) / fwidth(uv * size);
  return 1.0 - min(min(grid.x, grid.y), 1.0);
}

void main() {
  vec2 uv = vUv * 100.0;
  float dist = length(vPosition.xz);
  
  float mainGrid = grid(uv, 1.0);
  float subGrid = grid(uv, 10.0) * 0.3;
  
  float ripple1 = smoothstep(-5.0, 0.0, dist - uRippleTime1 * 100.0) - smoothstep(0.0, 10.0, dist - uRippleTime1 * 100.0);
  float ripple2 = smoothstep(-5.0, 0.0, dist - uRippleTime2 * 100.0) - smoothstep(0.0, 10.0, dist - uRippleTime2 * 100.0);
  float ripple3 = smoothstep(-5.0, 0.0, dist - uRippleTime3 * 100.0) - smoothstep(0.0, 10.0, dist - uRippleTime3 * 100.0);
  
  ripple1 = pow(ripple1, 2.0) * 3.0;
  ripple2 = pow(ripple2, 2.0) * 2.5;
  ripple3 = pow(ripple3, 2.0) * 2.0;
  
  float totalRipple = ripple1 + ripple2 + ripple3;
  
  float interference = sin(uv.x * 0.1 + uTime) * sin(uv.y * 0.1 + uTime * 0.7) * 0.2;
  
  float gridValue = mainGrid + subGrid + interference;
  float rippleValue = totalRipple * 3.0;
  
  float fogFactor = smoothstep(200.0, 20.0, vDistance);
  gridValue *= fogFactor;
  rippleValue *= fogFactor;
  
  float colorMix = sin(uTime * 0.5 + length(vPosition.xz) * 0.01) * 0.5 + 0.5;
  vec3 gridColor = mix(uColor1, uColor2, colorMix);
  vec3 rippleColor = vec3(1.0, 1.0, 1.0);
  
  vec3 finalColor = gridColor * gridValue + rippleColor * rippleValue;
  float alpha = (gridValue + rippleValue) * fogFactor * (0.5 + uAudioIntensity * 0.5);
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
