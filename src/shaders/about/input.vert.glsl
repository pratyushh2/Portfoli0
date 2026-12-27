uniform float uTime;
uniform float uRatio;
uniform vec3 uInput;
uniform vec3 uSource;
uniform float uOpacity;
varying float vAlpha;

void main() {
  float t = fract(position.x + uTime * 0.23);
  float radius = (1.0 - t) * (0.08 + 0.28 * position.y);
  float angle = 6.2831853 * position.z + t * 3.1;
  vec3 p = mix(uSource, uInput, vec3(1.0 - pow(1.0 - t, 1.65), t * t, t));
  p.yz += radius * vec2(sin(angle), cos(angle));
  p.x += radius * 0.7 * cos(2.0 * angle);
  vAlpha = uOpacity * (0.3 + 0.66 * position.z) * smoothstep(0.0, 0.21, t);
  gl_PointSize = (1.1 + 3.1 * position.y * position.y) * uRatio;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}

