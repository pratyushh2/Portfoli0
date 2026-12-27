varying vec3 vNormalVS;
varying vec3 vPositionVS;
varying vec3 vLocal;

void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  vLocal = position;
  vNormalVS = normalize(normalMatrix * n);
  vec4 view = modelViewMatrix * p;
  vPositionVS = view.xyz;
  gl_Position = projectionMatrix * view;
}
