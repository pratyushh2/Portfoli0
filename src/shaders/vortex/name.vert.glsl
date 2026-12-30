uniform vec4 uBox;
uniform vec2 uSize;
uniform vec2 uCenter;
uniform vec4 uCursor;
uniform float uTime;
uniform float uProgress;
uniform float uDiameter;
uniform float uRadius;
uniform float uDrift;
uniform vec3 uExit;
varying vec2 vTint;

void main() {
  // Grains on the still-solid side of the wipe and outside the hover radius
  // skip all motion work. The DOM remains the only resting representation.
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0;
  vec2 source = uBox.xy + position.xy;
  float seed = position.z;
  float scatter = 2.0 * fract(37.0 * seed) - 1.0;
  float release;
  float alpha;
  bool dissolving = uProgress > uExit.x;
  if (dissolving) {
    // Match the HTML 110% to -10% front and its 14% blend band.
    float wipe = (uProgress - uExit.x) / (uExit.y - uExit.x);
    float threshold = 1.1 - position.x / uBox.z - 0.032 * scatter;
    float local = 1.2 * wipe - threshold;
    if (local <= -0.07) return;
    release = mix(uExit.x, uExit.y, threshold / 1.2);
    alpha = smoothstep(-0.07, 0.07, local);
  } else {
    vec2 delta = source - vec2(uCursor.x, 1.0 - uCursor.y) * uSize;
    float d2 = dot(delta, delta);
    if (d2 >= uRadius * uRadius) return;
    alpha = uCursor.z * (1.0 - smoothstep(0.0, uRadius, sqrt(d2)));
  }

  vec2 path = uSize * uCenter - source;
  vec2 side = vec2(-path.y, path.x);
  vec2 pixel;
  float light;
  if (dissolving) {
    float age = max(0.0, (uProgress - release) / (uExit.z - release - 0.035 * seed));
    if (age >= 1.0) return;
    float flight = age * age;
    float arc = 4.0 * flight * (1.0 - flight);
    pixel = source + path * flight + side * arc * (0.22 + 0.21 * scatter);
    pixel += arc * vec2(sin(19.0 * seed + 4.0 * age), cos(seed * 77.0)) * 27.0;
    alpha *= 1.0 - smoothstep(0.76, 1.0, age);
    light = smoothstep(0.03, 0.72, age);
  } else {
    float age = fract(seed + uTime * (0.39 + 0.12 * scatter));
    float drift = uDrift * age * age;
    pixel = source + drift * (path + side * (0.42 + 0.38 * scatter));
    pixel += vec2(scatter, cos(77.0 * seed)) * age * 16.0;
    alpha *= smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.25, 1.0, age));
    light = age * 0.9;
  }
  gl_PointSize = uDiameter * (0.65 + seed * 0.69);
  gl_Position = vec4(pixel / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  vTint = vec2(light, alpha);
}
