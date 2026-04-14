export const GeometryVertexShader = `
uniform float uTime;
uniform float uAudioIntensity;
uniform float uBassIntensity;

varying vec3 vNormal;
varying vec3 vPosition;
varying float vDeformation;

void main() {
  vNormal = normal;
  vPosition = position;
  
  float deformation = sin(position.x * 3.0 + uTime) * cos(position.y * 3.0 + uTime * 0.7);
  deformation *= sin(position.z * 3.0 + uTime * 0.5);
  deformation *= uAudioIntensity * 0.3;
  deformation += uBassIntensity * 0.1;
  
  vDeformation = deformation;
  
  vec3 pos = position + normal * deformation;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const GeometryFragmentShader = `
uniform float uTime;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform float uWireframe;

varying vec3 vNormal;
varying vec3 vPosition;
varying float vDeformation;

void main() {
  vec3 normal = normalize(vNormal);
  vec3 lightDir = normalize(vec3(1.0, 1.0, 1.0));
  float diffuse = max(dot(normal, lightDir), 0.0);
  
  float fresnel = pow(1.0 - abs(dot(normal, vec3(0.0, 0.0, 1.0))), 3.0);
  
  float colorMix = sin(uTime * 0.5) * 0.5 + 0.5;
  vec3 baseColor = mix(uColor1, uColor2, colorMix);
  
  vec3 color = baseColor * (0.3 + diffuse * 0.7);
  color += fresnel * baseColor * 0.5;
  color += abs(vDeformation) * 2.0;
  
  float alpha = 0.8 + fresnel * 0.2;
  
  if (uWireframe > 0.5) {
    float edge = max(
      smoothstep(0.0, 0.1, abs(dot(normal, vec3(1.0, 0.0, 0.0)))),
      smoothstep(0.0, 0.1, abs(dot(normal, vec3(0.0, 1.0, 0.0))))
    );
    edge = max(edge, smoothstep(0.0, 0.1, abs(dot(normal, vec3(0.0, 0.0, 1.0)))));
    alpha = edge * 0.9 + 0.1;
    color = baseColor * (1.0 + fresnel);
  }
  
  gl_FragColor = vec4(color, alpha);
}
`;

export const ParticleVertexShader = `
uniform float uTime;
uniform float uHighFreqIntensity;

attribute float aIndex;
attribute vec3 aVelocity;

varying float vAlpha;

void main() {
  vec3 pos = position;
  
  float life = fract(aIndex + uTime * 0.5);
  pos += aVelocity * life * 5.0 * uHighFreqIntensity;
  pos.y += life * 3.0 * uHighFreqIntensity;
  
  vAlpha = 1.0 - pow(life, 2.0);
  
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = (2.0 + uHighFreqIntensity * 3.0) / -mvPosition.z * 100.0;
  gl_Position = projectionMatrix * mvPosition;
}
`;

export const ParticleFragmentShader = `
uniform vec3 uColor;

varying float vAlpha;

void main() {
  vec2 center = gl_PointCoord - 0.5;
  float dist = length(center);
  
  if (dist > 0.5) discard;
  
  float glow = 1.0 - smoothstep(0.0, 0.5, dist);
  glow = pow(glow, 2.0);
  
  vec3 color = uColor * glow;
  float alpha = glow * vAlpha;
  
  gl_FragColor = vec4(color, alpha);
}
`;
