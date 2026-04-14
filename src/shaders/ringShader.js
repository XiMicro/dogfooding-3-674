export const RingVertexShader = `
uniform float uTime;
uniform float uBassIntensity;

varying vec2 vUv;
varying vec3 vNormal;
varying float vGlow;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  
  float pulse = sin(uTime * 3.0) * 0.1 + 1.0;
  pulse += uBassIntensity * 0.3;
  
  vec3 pos = position * pulse;
  
  vGlow = uBassIntensity;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const RingFragmentShader = `
uniform vec3 uColor;
uniform float uTime;
uniform float uBassIntensity;
uniform float uEmissive;

varying vec2 vUv;
varying vec3 vNormal;
varying float vGlow;

void main() {
  float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
  
  float scanline = sin(vUv.x * 50.0 + uTime * 5.0) * 0.2 + 0.8;
  
  vec3 coreColor = vec3(1.0);
  vec3 ringColor = uColor;
  
  vec3 finalColor = mix(ringColor, coreColor, fresnel * 0.5);
  finalColor *= scanline;
  finalColor *= (1.0 + vGlow * 2.0);
  finalColor *= uEmissive;
  
  float alpha = 0.7 + fresnel * 0.3 + uBassIntensity * 0.3;
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;
