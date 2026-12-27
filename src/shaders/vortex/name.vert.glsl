uniform vec4 uBox;
uniform vec2 uSize;
uniform vec2 uCenter;
uniform vec4 uCursor;
uniform float uTime;
uniform float uProgress;
uniform float uDiameter;
uniform float uRadius;
uniform float uDrift;
uniform vec2 uExit;
varying vec2 vTint;

void main() {
  vec2 source = uBox.xy + position.xy;
  vec2 path = uSize * uCenter - source;
  vec2 side = vec2(-path.y, path.x);
  float seed = fract(position.z);
  vec2 pixel;
  float alpha;
  float light;
  if (uProgress > uExit.x) {
    float scatter = sin(seed * 417.0);
    // The HTML gradient travels from 110% to -10% across the heading.
    float wipe = (uProgress - uExit.x) / (uExit.y - uExit.x);
    float local = 1.2 * wipe - 1.1 + position.x / uBox.z + 0.095 * scatter;
    float age = clamp(local / (1.02 + 0.3 * seed), 0.0, 1.0);
    float flight = age * age * (2.0 - age);
    float arc = sin(age * 3.14159);
    pixel = source + path * flight + side * arc * (0.22 + 0.24 * scatter);
    pixel += arc * vec2(sin(19.0 * seed + 4.0 * age), cos(seed * 77.0)) * 32.0;
    alpha = smoothstep(-0.07, 0.06, local) * (1.0 - smoothstep(0.76, 1.0, age));
    light = smoothstep(0.03, 0.66, age);
  } else {
    vec2 cursor = vec2(uCursor.x, 1.0 - uCursor.y) * uSize;
    float nearCursor = 1.0 - smoothstep(0.0, uRadius, distance(source, cursor));
    if (nearCursor == 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      return;
    }
    float scatter = sin(seed * 417.0);
    float age = fract(seed + uTime * (0.39 + 0.12 * scatter));
    float drift = uDrift * age * age;
    pixel = source + drift * (path + side * (0.42 + 0.38 * scatter));
    pixel += vec2(scatter, cos(77.0 * seed)) * age * 16.0;
    alpha = uCursor.z * nearCursor * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.25, 1.0, age));
    light = age * 0.9;
  }
  gl_PointSize = uDiameter * (0.57 + seed * 0.77);
  gl_Position = vec4(pixel / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  vTint = vec2(light, alpha);
}
