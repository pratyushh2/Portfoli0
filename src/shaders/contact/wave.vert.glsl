uniform vec2 uCurve[WAVE_SAMPLES];
uniform vec2 uViewport;
uniform vec2 uGrainScale;
uniform vec2 uVelocity;
uniform vec2 uPulse;
uniform vec3 uPointer;
uniform float uFocal;
uniform float uWidth;
uniform float uTime;
uniform float uTravel;
uniform float uRadius;

attribute vec4 aWave;
attribute vec4 aFinish;
varying vec4 vFinish;

void main() {
  float t = fract(aWave.x + uTravel * mix(0.82, 1.22, aFinish.y));
  float k = t * float(WAVE_SAMPLES - 1);
  int segment = min(WAVE_SAMPLES - 2, int(k));
  float along = k - float(segment);
  vec2 p0 = uCurve[max(0, segment - 1)];
  vec2 p1 = uCurve[segment];
  vec2 p2 = uCurve[segment + 1];
  vec2 p3 = uCurve[min(WAVE_SAMPLES - 1, segment + 2)];
  vec2 direction = normalize(mix(p2 - p0, p3 - p1, along));
  vec2 normal = vec2(direction.y, -direction.x);
  float band = 0.51 + 0.56 * (1.0 - smoothstep(0.05, 0.56, t)) + 0.32 * smoothstep(0.78, 0.98, t);
  float fold = 0.104 * sin(aWave.z + 12.0 * t - uTime * 0.64)
    + 0.034 * sin(2.0 * aWave.z - 21.0 * t + uTime * 0.92);
  vec2 pixel = mix(p1, p2, along) + normal * (uWidth * (aWave.y * band + fold));

  if (uPointer.z > 0.002) {
    vec2 cursor = pixel - uPointer.xy;
    float d2 = dot(cursor, cursor);
    if (d2 < uRadius * uRadius) {
      float distanceToPointer = sqrt(d2);
      float influence = uPointer.z * (1.0 - smoothstep(0.0, uRadius, distanceToPointer));
      float ripple = sin(distanceToPointer * 0.085 - 5.2 * uTime);
      pixel += influence * (9.0 * ripple * normal + 11.0 * cursor / max(1.0, distanceToPointer) + uVelocity);
    }
  }
  float pulse = 0.0;
  if (uPulse.y < 1.28) {
    float front = (abs(t - uPulse.x) - uPulse.y * 0.61) / 0.041;
    if (abs(front) < 2.6) {
      pulse = exp(-front * front) * smoothstep(0.0, 0.085, uPulse.y) * (1.0 - smoothstep(0.22, 1.28, uPulse.y));
      pixel += normal * (pulse * min(19.0, 0.32 * uWidth)) * cos(aWave.y * 3.2 - front * 1.5);
    }
  }

  float depth = aWave.w;
  vec2 projected = (pixel - 0.5 * uViewport) * vec2(1.0, -1.0) * depth / uFocal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(projected, -depth, 1.0);
  float soft = 1.0 - smoothstep(2.15, 3.55, depth);
  float edge = smoothstep(0.018, 0.12, t) * (1.0 - smoothstep(0.88, 0.985, t));
  float glint = 0.5 + 0.5 * sin(68.0 * t + 11.8 * aWave.y + 0.63 * uTime);
  float metallic = clamp((aFinish.y - 0.13) * 1.24 + 0.22 * glint + 0.17 * pulse, 0.0, 1.0);
  gl_PointSize = max(1.0, aFinish.x * uGrainScale.x);
  vFinish = vec4(metallic, soft, aFinish.w, edge * aFinish.z * uGrainScale.y);
}
