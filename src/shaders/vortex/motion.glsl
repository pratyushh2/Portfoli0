// Shared by the three vertex shaders. Rows are numerical XYZ samples only.
uniform highp sampler2D uPaths;
uniform float uTime;
uniform float uTravelTime;
uniform float uFlight;
uniform float uLight;
uniform float uFlowSpeed;
uniform float uSwirlStrength;
uniform float uWaveAmplitude;
uniform float uWaveSpeed;

vec3 pathAt(int row, float t) {
  int last = textureSize(uPaths, 0).x - 1;
  float section = clamp(t, 0.0, 1.0) * float(last);
  int i = min(int(section), last - 1);
  vec3 a = texelFetch(uPaths, ivec2(i, row), 0).xyz;
  vec3 b = texelFetch(uPaths, ivec2(i + 1, row), 0).xyz;
  return mix(a, b, section - float(i));
}

vec3 axisAt(float t) {
  return pathAt(textureSize(uPaths, 0).y - 1, t);
}

vec3 deformTunnel(vec3 point, vec2 radial, float angle, float t) {
  if (t >= 0.96) return point;
  float clockTime = uTime * uFlowSpeed * uWaveSpeed;
  float envelope = (1.0 - smoothstep(0.65, 0.96, t)) * smoothstep(0.0, 0.6, clockTime);
  float wave = 0.6 * sin(12.0 * t + 2.0 * angle - clockTime)
             + 0.4 * sin(19.0 * t - 3.0 * angle - 0.73 * clockTime);
  float breath = 0.65 * wave + 0.35 * sin(5.0 * t - 0.63 * clockTime);
  float twist = uSwirlStrength * envelope * sin(8.0 * t + angle - 0.82 * clockTime);
  point.xy += radial * (uWaveAmplitude * envelope * breath)
            + vec2(-radial.y, radial.x) * twist;
  point.z += uWaveAmplitude * envelope * wave;
  return point;
}
