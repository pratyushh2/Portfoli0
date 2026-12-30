attribute vec4 aGrain;
attribute vec3 aFlow;
attribute vec3 aTravel;
attribute vec3 aOffset;
uniform float uPointScale;
uniform float uGrainScale;
uniform float uMaxDiameter;
uniform float uDepthSpeed;
uniform float uTurbulence;
uniform float uParticleBrightness;
varying vec4 vGrain;
varying vec3 vStreak;
uniform float uStreak;
uniform float uSection;
uniform vec3 uTargets[NODE_CAPACITY];
uniform int uNodeCount;

void main() {
  float time = uTime * uFlowSpeed;
  float foreground = step(0.5, aTravel.z);
  float distant = 1.0 - step(-0.5, aTravel.z);
  bool flyby = aTravel.z > 1.5;

  // Invert the seeded depth distribution before advancing a uniform cycle.
  // This keeps the original density even after every grain has wrapped.
  float initial = clamp((aFlow.x - 0.04) / 0.9, 0.0, 1.0);
  float start = mix(initial * (2.0 - initial), (aFlow.x - 0.11) / 0.24, foreground);
  float age = fract((flyby ? 1.0 - start : start) + uTravelTime * uFlowSpeed * uDepthSpeed * aTravel.y);
  float progress = 1.0 - sqrt(1.0 - age);
  float t = mix(0.04 + 0.9 * progress, 0.11 + 0.24 * (flyby ? 1.0 - age : age), foreground);
  // Carry a seeded subset into the remaining length of the tunnel. Otherwise
  // the camera overtakes nearly the whole field before the luminous handoff.
  t += smoothstep(0.855, 0.955, aFlow.z) * uSection * (1.0 - t) * (1.0 - foreground);
  float fade = smoothstep(0.0, mix(0.045, 0.13, foreground), age)
             * (1.0 - smoothstep(mix(0.98, 0.82, foreground), 1.0, age));

  // Only morphing grains can re-enter the frustum from behind the camera.
  bool collecting = uAssembly > 0.0 && aFlow.z > 0.93 && foreground < 0.5;
  // A conservative depth margin accounts for the tunnel's displaced walls.
  // During flight most near grains can leave before any texture reads.
  if (fade <= 0.001 || (!collecting && foreground < 0.5 && t + 0.22 < uSection)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  vec3 point = pathAt(int(aTravel.x), t);
  float z = point.z + aOffset.z + modelViewMatrix[3].z;
  if (!collecting && z > (foreground > 0.0 ? 0.34 : 0.0)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  vec3 axis = axisAt(t);
  vec2 radial = point.xy - axis.xy;
  float phase = aFlow.y + 6.2831853 * aFlow.z;
  float drift = time * (0.53 + 0.42 * aFlow.z);
  float strength = uTurbulence * (1.0 + 2.5 * foreground)
                 * (1.0 - smoothstep(0.64, 0.93, t)) * smoothstep(0.0, 1.0, time);
  vec2 wander = strength * vec2(sin(phase + drift + 9.0 * t), cos(phase - 0.79 * drift + 7.0 * t));
  point.xy += radial * (aOffset.x + wander.x)
            + vec2(-radial.y, radial.x) * (aOffset.y + wander.y);
  point.z += aOffset.z + foreground * 2.0 * wander.y;
  radial = point.xy - axis.xy;
  point = deformTunnel(point, radial, atan(radial.y, radial.x + 0.00001), t);
  if (flyby) point.z = mix(point.z, 0.18, smoothstep(0.15, 0.98, age));

  vec4 view = modelViewMatrix * vec4(point, 1.0);
  float response = mix(1.0, uLayerResponse.x, distant);
  applyPointer(view, aFlow.z, mix(response, uLayerResponse.y, foreground), foreground);
  // Reuse the grains carried into the throat by the Hero flight. Their stable
  // IDs map to the same view-space spheres while scrubbing either direction.
  float gather = 0.0;
  if (collecting) {
    float delay = 0.19 * aGrain.y;
    gather = smoothstep(delay, 0.84 + 0.12 * aGrain.z, uAssembly);
    vec3 target = uTargets[gl_VertexID % uNodeCount];
    float arc = gather * (1.0 - gather);
    vec3 bend = vec3(sin(phase), cos(phase), -0.52) * (0.42 + 0.85 * aGrain.y);
    view.xyz = mix(view.xyz, target, gather) + arc * bend;
  }
  gl_Position = projectionMatrix * view;
  vec2 screen = vec2(0.5) + vec2(0.5, -0.5) * gl_Position.xy / max(0.08, gl_Position.w);
  if (any(greaterThan(abs(screen - 0.5), vec2(0.58)))) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  float cover = visibility(screen);
  if (cover < 0.001) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  float depth = max(0.1, -view.z);
  float size = aGrain.x * (1.0 - 0.34 * distant) * (1.0 - 0.1 * foreground);
  size *= mix(uGrainScale, 1.0, foreground);
  float perspectiveSize = 3.25 / depth;
  float diameter = min(uMaxDiameter, size * sqrt(perspectiveSize * sqrt(perspectiveSize))) * uPointScale;
  float softness = max(aGrain.w, 0.56 * (1.0 - smoothstep(1.4, 2.6, depth)));
  // Cover tiny grains with a fractional pixel's energy instead of letting them flicker.
  float light = 0.93 + 0.09 * smoothstep(0.15, 0.76, t) + 0.065 * sin(phase + drift - 10.0 * t);
  float energy = min(1.0, diameter * diameter) * fade * smoothstep(0.12, 0.65, depth);
  energy *= uParticleBrightness * light * (1.0 - 0.22 * distant) * (0.97 + 0.12 * aGrain.z);
  float brightness = 0.33 + 0.46 * aGrain.z + 0.21 * aFlow.z;
  energy *= 1.0 + 0.62 * uAssembly;
  energy = mix(energy, fade * 1.6 * smoothstep(0.12, 0.65, depth), gather);
  brightness = mix(brightness, 1.0, smoothstep(0.0, 0.6, uAssembly));
  float baseSize = max(2.5, 1.7 * diameter) + 2.4 * gather * uPointScale;
  vStreak = vec3(0.0, 0.0, 1.0);
  if (uFlight > 0.0 && depth < 4.0) {
    vStreak.xy = normalize(view.xy * vec2(1.0, -1.0) + vec2(0.00001));
    vStreak.z += uStreak * uFlight * (1.0 - 0.8 * uLight) * (1.0 - smoothstep(0.4, 4.0, depth));
  }
  // Visibility is effectively constant across a grain. Evaluating it here
  // removes two sine waves and a chain of falloffs per covered fragment.
  energy *= sqrt(cover * sqrt(cover)) * mix(1.0, 0.32 + 0.68 * smoothstep(0.35, 0.85, screen.y), softness);
  gl_PointSize = min(42.0, baseSize * vStreak.z);
  vGrain = vec4(energy * aGrain.y, brightness, softness, 1.0 / baseSize);
}
