attribute float aGlass;
varying vec2 vPlane;
varying float vGlass;

void main() {
  vPlane = position.xy;
  vGlass = aGlass;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
