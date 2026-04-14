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

varying vec2 vUv;
varying vec3 vPosition;
varying float vDistance;

float grid(vec2 uv, float size) {
  vec2 grid = abs(fract(uv * size - 0.5) - 0.5) / fwidth(uv * size);
  return 1.0 - min(min(grid.x, grid.y), 1.0);
}

void main() {
  vec2 uv = vUv * 100.0;
  
  float mainGrid = grid(uv, 1.0);
  float subGrid = grid(uv, 10.0) * 0.3;
  
  float pulseWave = sin(length(vPosition.xz) * 0.5 - uTime * 3.0) * 0.5 + 0.5;
  pulseWave = pow(pulseWave, 4.0) * uPulse * uAudioIntensity;
  
  float interference = sin(uv.x * 0.1 + uTime) * sin(uv.y * 0.1 + uTime * 0.7) * 0.2;
  
  float gridValue = mainGrid + subGrid + pulseWave + interference;
  
  float fogFactor = smoothstep(200.0, 20.0, vDistance);
  gridValue *= fogFactor;
  
  float colorMix = sin(uTime * 0.5 + length(vPosition.xz) * 0.01) * 0.5 + 0.5;
  vec3 gridColor = mix(uColor1, uColor2, colorMix);
  
  float alpha = gridValue * fogFactor * (0.5 + uAudioIntensity * 0.5);
  
  gl_FragColor = vec4(gridColor * gridValue, alpha);
}
`;
