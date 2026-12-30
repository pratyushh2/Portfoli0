attribute vec3 aFlow;
attribute vec3 aRadial;
uniform float uStrandSpeed;
varying float vStrength;

void main() {
  float t = aFlow.x;
  float phase = aFlow.y;
  float travel = uTravelTime * uFlowSpeed * uStrandSpeed * (1.0 + 0.21 * cos(phase));
  float variation = 0.65 + 0.35 * sin(phase + 23.0 * (t - travel));
  vStrength = aFlow.z * variation * smoothstep(0.12, 0.35, t)
            * (1.0 - smoothstep(0.55 + 0.32 * uFlight, 0.87 + 0.13 * uFlight, t));
  vec3 point = deformTunnel(position, aRadial.xy, aRadial.z, t);
  vec4 view = modelViewMatrix * vec4(point, 1.0);
  applyPointer(view, phase / 6.2831853, uLayerResponse.z, 0.0);
  gl_Position = projectionMatrix * view;
  vec2 screen = vec2(0.5) + vec2(0.5, -0.5) * gl_Position.xy / max(0.08, gl_Position.w);
  vStrength *= visibility(screen);
}
