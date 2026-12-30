attribute vec3 aSurface;
attribute vec3 aEdge;
uniform vec3 uShape;
varying vec3 vSurface;
varying vec3 vNormal;
varying vec3 vEye;
varying vec3 vLocal;

void main() {
  mat3 basis = mat3(instanceMatrix);
  if (dot(basis[0], basis[0]) < 0.0000000001) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  // A single subdivided shell interpolates from a sphere to a rounded
  // rectangle or a disk. No alternate scene, geometry upload or second draw.
  float boxWeight = uShape.x + uShape.z;
  float diskWeight = uShape.y;
  vec3 sphere = normalize(position);
  vec3 local = sphere * (1.0 - boxWeight - diskWeight);
  vec3 n = local;
  if (boxWeight > 0.0) {
    vec3 core = clamp(aEdge, -0.92, 0.92);
    vec3 bevel = normalize(aEdge - core);
    n += bevel * boxWeight;
    local += (core + 0.08 * bevel) * boxWeight;
  }
  if (diskWeight > 0.0) {
    vec2 axis = aEdge.xz / max(length(aEdge.xz), 0.0001);
    vec2 cap = vec2(max(abs(aEdge.x), abs(aEdge.z)), aEdge.y);
    vec2 core = clamp(cap, -0.92, 0.92);
    vec2 bevel = normalize(cap - core);
    vec2 profile = core + 0.08 * bevel;
    n += vec3(axis.x * bevel.x, bevel.y, axis.y * bevel.x) * diskWeight;
    local += vec3(axis.x * profile.x, profile.y, axis.y * profile.x) * diskWeight;
  }

  vec4 view = modelViewMatrix * instanceMatrix * vec4(local, 1.0);
  mat3 rotation = mat3(normalize(basis[0]), normalize(basis[1]), normalize(basis[2]));
  vNormal = normalMatrix * rotation * n;
  vEye = -view.xyz;
  vSurface = aSurface;
  vLocal = local;
  gl_Position = projectionMatrix * view;
}
