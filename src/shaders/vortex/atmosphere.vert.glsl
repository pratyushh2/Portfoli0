attribute vec3 aFlow;
attribute vec3 aRadial;
varying vec3 vFlow;
varying float vSheen;

void main() {
  vFlow = aFlow;
  float t = aFlow.x;
  float a = aFlow.y;
  float warp = a + 0.035 * sin(3.0 * a + 8.0 * t) + 0.011 * sin(9.0 * a - 6.0 * t);
  vFlow.y = warp;
  vSheen = 0.5 + 0.3 * sin(5.0 * warp - 4.0 * t) + 0.2 * sin(8.0 * warp + 7.0 * t);
  vec3 point = deformTunnel(position, aRadial.xy, aRadial.z, t);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
}
