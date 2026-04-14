export const AudioBarVertexShader = `
uniform float uTime;
uniform float uAudioIntensity;
uniform float uFrequencyData[64];

attribute float aIndex;
attribute float aRadius;
attribute float aAngle;

varying float vIndex;
varying float vHeight;

void main() {
  vIndex = aIndex;
  
  int freqIndex = int(mod(aIndex, 64.0));
  float frequency = uFrequencyData[freqIndex];
  
  float barHeight = 0.5 + frequency * 4.0 * uAudioIntensity;
  vHeight = barHeight;
  
  vec3 pos = position;
  pos.y *= barHeight;
  
  float x = cos(aAngle) * aRadius;
  float z = sin(aAngle) * aRadius;
  pos.x += x;
  pos.z += z;
  
  float pulse = sin(aIndex * 0.5 + uTime * 2.0) * 0.05 * uAudioIntensity;
  pos.x += pulse * cos(aAngle);
  pos.z += pulse * sin(aAngle);
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const AudioBarFragmentShader = `
uniform float uTime;
uniform vec3 uColor1;
uniform vec3 uColor2;

varying float vIndex;
varying float vHeight;

void main() {
  float colorMix = sin(vIndex * 0.1 + uTime) * 0.5 + 0.5;
  vec3 barColor = mix(uColor1, uColor2, colorMix);
  
  float glow = smoothstep(0.0, 1.0, vHeight);
  barColor *= 0.8 + glow * 0.4;
  
  float alpha = 0.9 + glow * 0.1;
  
  gl_FragColor = vec4(barColor, alpha);
}
`;

export const PulseCoreVertexShader = `
uniform float uTime;
uniform float uBassIntensity;

varying vec3 vNormal;
varying vec3 vPosition;
varying float vDistortion;

void main() {
  vNormal = normal;
  vPosition = position;
  
  float distortion = sin(length(position) * 5.0 - uTime * 4.0) * uBassIntensity * 0.3;
  vDistortion = distortion;
  
  vec3 pos = position + normal * distortion;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const PulseCoreFragmentShader = `
uniform float uTime;
uniform float uBassIntensity;
uniform vec3 uColor;

varying vec3 vNormal;
varying vec3 vPosition;
varying float vDistortion;

void main() {
  vec3 normal = normalize(vNormal);
  float fresnel = pow(1.0 - abs(dot(normal, vec3(0.0, 1.0, 0.0))), 2.0);
  
  vec3 color = uColor;
  color += fresnel * 0.5;
  color *= 1.0 + uBassIntensity * 0.5;
  color += vDistortion * 2.0;
  
  float alpha = 0.7 + fresnel * 0.3 + uBassIntensity * 0.3;
  
  gl_FragColor = vec4(color, alpha);
}
`;
