varying vec2 vPage;
varying vec3 vNormalView;
varying vec3 vEye;

void main() {
  vPage = position.xy / vec2(0.67, 1.) + 0.5;
  vNormalView = normalMatrix * normal;
  vec4 p = modelViewMatrix * vec4(position, 1.);
  vEye = -p.xyz;
  gl_Position = projectionMatrix * p;
}
