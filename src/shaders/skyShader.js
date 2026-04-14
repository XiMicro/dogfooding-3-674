export const SkyVertexShader = `
varying vec3 vPosition;
varying vec2 vUv;

void main() {
  vPosition = position;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SkyFragmentShader = `
uniform float uTime;
uniform float uAudioIntensity;
uniform vec3 uColorTop;
uniform vec3 uColorMid;
uniform vec3 uColorBot;
uniform float uHueShift;

varying vec3 vPosition;
varying vec2 vUv;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m;
  m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  float height = normalize(vPosition).y * 0.5 + 0.5;
  
  vec3 baseColor;
  if (height > 0.6) {
    baseColor = mix(uColorMid, uColorTop, (height - 0.6) / 0.4);
  } else if (height > 0.3) {
    baseColor = mix(uColorBot, uColorMid, (height - 0.3) / 0.3);
  } else {
    baseColor = uColorBot;
  }
  
  vec2 uv = vPosition.xz * 0.01 + uTime * 0.02;
  
  float aurora1 = snoise(uv + uTime * 0.1) * 0.5 + 0.5;
  float aurora2 = snoise(uv * 2.0 - uTime * 0.15) * 0.5 + 0.5;
  float aurora3 = snoise(uv * 4.0 + uTime * 0.08) * 0.5 + 0.5;
  
  float aurora = aurora1 * 0.5 + aurora2 * 0.3 + aurora3 * 0.2;
  aurora = pow(aurora, 2.0) * smoothstep(0.2, 0.8, height);
  aurora *= 0.5 + uAudioIntensity * 0.5;
  
  vec3 auroraColor1 = hsv2rgb(vec3(uHueShift, 0.8, 1.0));
  vec3 auroraColor2 = hsv2rgb(vec3(uHueShift + 0.1, 0.8, 1.0));
  vec3 auroraColor = mix(auroraColor1, auroraColor2, aurora2);
  
  vec3 finalColor = baseColor + auroraColor * aurora * 0.8;
  
  float stars = pow(snoise(vPosition.xy * 100.0) * 0.5 + 0.5, 20.0);
  stars *= smoothstep(0.5, 1.0, height);
  finalColor += vec3(stars);
  
  gl_FragColor = vec4(finalColor, 1.0);
}
`;
