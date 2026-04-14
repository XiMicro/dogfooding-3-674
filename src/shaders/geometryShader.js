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
uniform float uBurstTime;

attribute float aIndex;
attribute vec3 aVelocity;
attribute float aLifeOffset;
attribute vec3 aSpawnPos;

varying float vAlpha;
varying vec3 vVelocity;
varying float vLife;

void main() {
  vec3 pos = aSpawnPos;
  
  float life = fract(aIndex + aLifeOffset + uBurstTime * 2.0);
  float gravity = life * life * -9.8;
  
  pos += aVelocity * life * (8.0 + uHighFreqIntensity * 15.0);
  pos.y += life * 5.0 * uHighFreqIntensity + gravity * 0.5;
  
  vLife = life;
  vVelocity = aVelocity;
  vAlpha = 1.0 - pow(life, 1.5);
  
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = (3.0 + uHighFreqIntensity * 6.0) / -mvPosition.z * 150.0;
  gl_Position = projectionMatrix * mvPosition;
}
`;

export const ParticleFragmentShader = `
uniform vec3 uColor;
uniform float uTime;

varying float vAlpha;
varying vec3 vVelocity;
varying float vLife;

void main() {
  vec2 center = gl_PointCoord - 0.5;
  float dist = length(center);
  
  vec2 velocityDir = normalize(vVelocity.xz);
  float tailAngle = dot(center * 2.0, velocityDir);
  float tailFactor = smoothstep(-0.5, 1.0, tailAngle);
  
  float radius = 0.5 + tailFactor * 0.5 * (1.0 - vLife) * 3.0;
  
  if (dist > radius) discard;
  
  float glow = 1.0 - smoothstep(0.0, radius, dist);
  glow = pow(glow, 1.5);
  
  vec3 color1 = vec3(1.0, 1.0, 1.0);
  vec3 color2 = vec3(0.0, 1.0, 1.0);
  vec3 color3 = vec3(1.0, 0.0, 1.0);
  
  vec3 particleColor = mix(color1, color2, vLife);
  particleColor = mix(particleColor, color3, vLife * vLife);
  
  vec3 color = particleColor * glow * (1.0 + tailFactor * 0.5);
  float alpha = glow * vAlpha;
  
  gl_FragColor = vec4(color, alpha);
}
`;
