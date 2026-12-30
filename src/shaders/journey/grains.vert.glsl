attribute vec3 aTarget;
attribute vec3 aSeed;
uniform vec3 uLens;
uniform float uBlend;
uniform float uRatio;
uniform float uReturn;
uniform float uSourceY;
uniform float uTargetY;
varying vec2 vGrain;

void main() {
  // A little stagger across the release front, fully scroll reversible.
  float delay = 0.16 * aSeed.z;
  float t = smoothstep(delay, 0.84 + delay, uBlend);
  float arc = 4.0 * t * (1.0 - t);
  float angle = 6.2831853 * aSeed.x + t * (1.6 + 1.9 * uReturn);
  vec2 direction = vec2(cos(angle), sin(angle));
  vec2 start = position.xy + vec2(0.0, uSourceY);
  vec2 end = aTarget.xy + vec2(0.0, uTargetY);
  vec2 span = (end - start) * uLens.xy;
  float radius = min(0.105 * min(uLens.x, uLens.y), 26.0 + 0.23 * length(span));
  vec2 curl = direction * radius * (0.18 + aSeed.y * aSeed.y);
  curl += vec2(span.y, -span.x) * (0.1 + 0.13 * uReturn);
  vec2 uv = mix(start, end, t);
  vec2 px = (uv - 0.5) * uLens.xy + arc * curl;
  float z = mix(position.z, aTarget.z, t) * (1.0 - arc * 0.22 * aSeed.z);
  gl_Position = projectionMatrix * vec4(px.x * z / uLens.z, -px.y * z / uLens.z, -z, 1.0);
  gl_PointSize = uRatio * clamp((0.9 + 1.6 * aSeed.z) * sqrt(4.5 / max(0.1, z)), 1.1, 3.6);
  float fade = smoothstep(0.015, 0.38, uBlend) * (1.0 - smoothstep(0.61, 0.985, uBlend));
  vGrain = vec2(aSeed.x * 0.74 + 0.26 * aSeed.y, fade * (0.34 + 0.58 * aSeed.z));
}

