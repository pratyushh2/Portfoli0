attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec4 aSignal;
uniform vec2 uViewport;
uniform float uWidth;
varying vec4 vSignal;
varying vec2 vLine;

void main() {
  vec4 a = projectionMatrix * modelViewMatrix * vec4(aStart, 1.0);
  vec4 b = projectionMatrix * modelViewMatrix * vec4(aEnd, 1.0);
  vec2 tangent = (b.xy / b.w - a.xy / a.w) * uViewport;
  vec2 perpendicular = vec2(-tangent.y, tangent.x) / max(0.001, length(tangent));
  // Only active connections need a wider strip for the travelling halo.
  float extent = 1.6 + max(aSignal.x, aSignal.z) * uWidth * 3.25;
  vLine = vec2(position.x, position.y * extent);
  vSignal = aSignal;
  vec4 clip = mix(a, b, position.x);
  clip.xy += 2.0 * perpendicular * vLine.y * clip.w / uViewport;
  gl_Position = clip;
}

