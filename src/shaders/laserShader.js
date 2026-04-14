export const LaserVertexShader = `
uniform float uTime;
uniform float uBassIntensity;
uniform float uHeight;

varying vec2 vUv;
varying float vIntensity;

void main() {
  vUv = uv;
  vIntensity = uBassIntensity;
  
  vec3 pos = position;
  pos.y *= uHeight;
  
  float wave = sin(uTime * 10.0 + position.y * 2.0) * 0.1 * uBassIntensity;
  pos.x += wave;
  pos.z += wave * 0.5;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const LaserFragmentShader = `
uniform vec3 uColor;
uniform float uTime;
uniform float uBassIntensity;
uniform float uIntensity;

varying vec2 vUv;
varying float vIntensity;

void main() {
  float edgeFade = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
  
  float core = smoothstep(0.4, 0.5, vUv.x) * smoothstep(0.6, 0.5, vUv.x);
  float glow = 1.0 - abs(vUv.x - 0.5) * 2.0;
  glow = pow(glow, 2.0);
  
  float flicker = sin(uTime * 50.0) * 0.1 + sin(uTime * 73.0) * 0.1 + 0.8;
  
  float scanline = sin(vUv.y * 50.0 + uTime * 10.0) * 0.2 + 0.8;
  
  vec3 coreColor = vec3(1.0);
  vec3 glowColor = uColor;
  
  vec3 finalColor = mix(glowColor, coreColor, core);
  finalColor *= edgeFade * flicker * scanline;
  finalColor *= (1.0 + vIntensity * 2.0);
  
  float alpha = glow * edgeFade * (0.6 + uIntensity * 0.4);
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;

export const ArcVertexShader = `
uniform float uTime;

attribute float aSegmentIndex;

varying float vAlpha;
varying float vSegmentIndex;

void main() {
  vSegmentIndex = aSegmentIndex;
  vAlpha = 1.0 - abs(aSegmentIndex - 0.5) * 2.0;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ArcFragmentShader = `
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;

varying float vAlpha;
varying float vSegmentIndex;

void main() {
  float flicker = sin(uTime * 100.0 + vSegmentIndex * 20.0) * 0.3 + 0.7;
  
  vec3 coreColor = vec3(1.0);
  vec3 outerColor = uColor;
  
  float distFromCore = abs(vSegmentIndex - 0.5) * 2.0;
  vec3 finalColor = mix(coreColor, outerColor, distFromCore);
  finalColor *= flicker * uIntensity * 2.0;
  
  float alpha = vAlpha * flicker * uIntensity;
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
