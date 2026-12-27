uniform vec2 uHeroSize;
uniform vec4 uPointer;
uniform vec2 uPointerVelocity;
uniform float uRadius;
uniform float uRepulsion;
uniform float uVelocityInfluence;
uniform float uWakeStrength;
uniform float uIdleSwirl;
uniform vec3 uLayerResponse;
uniform int uWakeCount;
uniform vec4 uWakeBounds;
uniform vec4 uWakeSegments[WAKE_SAMPLES];
uniform vec2 uWakeWeights[WAKE_SAMPLES];
uniform vec4 uWaves[SHOCK_LIMIT];
uniform int uWaveCount;
uniform vec3 uShock;
uniform vec3 uPull;
uniform vec3 uGravity;

vec2 wakeAt(vec2 pixel) {
  if (uWakeCount == 0 || any(lessThan(pixel, uWakeBounds.xy - uRadius))
      || any(greaterThan(pixel, uWakeBounds.zw + uRadius))) return vec2(0.0);

  vec2 wake = vec2(0.0);
  for (int i = 0; i < uWakeCount; ++i) {
    vec4 segment = uWakeSegments[i];
    vec2 weights = uWakeWeights[i];
    vec2 delta = pixel - segment.xy;
    float along = clamp(dot(delta, segment.zw) * weights.x, 0.0, 1.0);
    vec2 across = (delta - segment.zw * along) / uRadius;
    float kernel = max(0.0, 1.0 - dot(across, across));
    // Carry grains forward and fan them out to either side of the path.
    vec2 impulse = segment.zw * weights.y;
    wake += (impulse + across * length(impulse) * 0.85) * kernel * kernel;
  }
  return wake * uWakeStrength;
}

// Displace the current animated position, never the underlying path samples.
void applyPointer(inout vec4 view, float seed, float response, float foreground) {
  if ((uPointer.z <= 0.0 && uWakeCount == 0 && uWaveCount == 0 && uPull.z == 0.0) || view.z >= -0.08) return;

  vec2 focal = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
  vec2 ndc = focal * view.xy / (-view.z) - projectionMatrix[2].xy;
  vec2 pixel = (0.5 + 0.5 * ndc) * uHeroSize;
  vec2 offset = pixel - uPointer.xy * uHeroSize;
  vec2 force = wakeAt(pixel);
  float d2 = dot(offset, offset);
  if (uPointer.z > 0.0 && d2 < uRadius * uRadius) {
    float falloff = 1.0 - smoothstep(0.0, uRadius, sqrt(d2));
    float phase = 6.2831853 * seed + dot(pixel, vec2(0.036, 0.023));
    float noiseValue = sin(phase + uTime * 1.3);
    // A soft core and variable coupling keep the center porous.
    vec2 outward = offset * inversesqrt(d2 + 36.0);
    vec2 tangent = vec2(-outward.y, outward.x);
    float push = 0.64 + uVelocityInfluence * length(uPointerVelocity);
    vec2 local = outward * (push + 0.11 * noiseValue)
               + tangent * (0.16 * noiseValue) + uPointerVelocity * 0.18;
    if (uPointer.w > 0.001) {
      float orbit = 1.7 * uTime + phase;
      local += uIdleSwirl * uPointer.w * (tangent * (1.0 + 0.55 * cos(orbit))
                                      - outward * 0.55 * sin(orbit));
    }
    force += local * (uPointer.z * falloff);
  }

  if (uPull.z > 0.0) {
    vec2 delta = uPull.xy * uHeroSize - pixel;
    float influence = 1.0 - smoothstep(0.0, uGravity.x, length(delta));
    vec2 pull = delta * uGravity.y + vec2(-delta.y, delta.x) * uGravity.z;
    force = mix(force, pull * influence / max(uRepulsion, 1.0), uPull.z);
  }
  if (uWaveCount == 0 && dot(force, force) == 0.0) return;
  force *= response * (0.18 + 0.82 * sqrt(seed));
  float amount = length(force);
  vec2 shift = uRepulsion * force / max(1.0, amount);
  for (int i = 0; i < uWaveCount; ++i) {
    vec4 wave = uWaves[i];
    vec2 delta = pixel - wave.xy * uHeroSize;
    float front = uShock.x * wave.z;
    float margin = uShock.z + 0.024 * front;
    float radius = length(delta);
    if (abs(radius - front) >= margin) continue;
    float wobble = 0.024 * sin(dot(delta, vec2(0.033, 0.019)) + seed * 2.0);
    float distanceToFront = radius - front * (1.0 + wobble);
    float band = 1.0 - smoothstep(0.0, uShock.z, abs(distanceToFront));
    shift += delta / max(1.0, radius) * uShock.y * band * wave.w * min(1.0, response);
  }
  if (dot(shift, shift) == 0.0) return;

  // Move foreground grains along their view rays before undoing the screen
  // projection. The final offset remains in CSS pixels at every depth and DPR.
  view.xyz *= 1.0 - 0.21 * foreground * min(1.0, amount);
  view.xy += shift * (-2.0 * view.z) / (uHeroSize * focal);
}
