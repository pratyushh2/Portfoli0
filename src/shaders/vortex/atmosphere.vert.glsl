attribute vec4 aFlow;
attribute vec3 aRadial;
varying vec3 vFlow;
varying float vSheen;

void main() {
  vFlow = aFlow.xyz;
  float t = aFlow.x;
  vSheen = aFlow.w;
  vec3 point = deformTunnel(position, aRadial.xy, aRadial.z, t);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
}
