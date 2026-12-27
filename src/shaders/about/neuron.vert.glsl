attribute vec3 aSurface;
varying vec3 vSurface;
varying vec3 vNormal;
varying vec3 vEye;

void main() {
  vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  vEye = -view.xyz;
  vSurface = aSurface;
  gl_Position = projectionMatrix * view;
}

