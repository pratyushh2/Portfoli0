attribute vec3 aStyle; // scale, opacity, delay along the tail (-1 for land)
uniform vec2 uSize;
uniform vec2 uStart;
uniform vec2 uEnd;
uniform vec3 uPointer;
uniform float uSpacing;
uniform float uTravel;
uniform bool uJourney;
uniform float uArticleEdge;
uniform float uSelection;
uniform float uRatio;
varying float vAlpha;
varying float vStar;
varying float vHighlight;

void main() {
  vAlpha = aStyle.y;
  vStar = step(0.0, aStyle.z);
  vHighlight = 0.0;
  if (vStar > 0.5) {
    float t = uTravel - 0.18 * aStyle.z;
    vec2 pixel = mix(uStart, uEnd, max(0.0, t));
    float scale = clamp(2.3 * uSpacing, 12.0, 32.0);
    pixel += position.xy * scale * 0.42;
    gl_Position = vec4((pixel / uSize - 0.5) * vec2(2.0, -2.0), 0.0, 1.0);
    gl_PointSize = scale * aStyle.x * uRatio;
    vAlpha *= smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.92, 1.0, uTravel));
    return;
  }

  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec2 pixel = (clip.xy / clip.w * vec2(0.5, -0.5) + 0.5) * uSize;
  // Reveal the coast below the departing SYNAPS copy, even when it wraps.
  if (uArticleEdge > 0.0) {
    vAlpha *= smoothstep(uArticleEdge - 0.12, uArticleEdge, pixel.y / uSize.y);
  }
  // Amaravati sits inland. Quiet the beads directly behind its HTML label.
  float labelHeight = clamp(0.027 * uSize.y, 14.0, 32.0);
  vec2 label = (pixel - uEnd) / labelHeight;
  vAlpha *= 1.0 - 0.84 * smoothstep(0.28, 1.0, label.x)
    * (1.0 - smoothstep(0.42, 0.91, abs(label.y)));
  vec2 delta = pixel - uPointer.xy;
  float radius = clamp(8.0 * uSpacing, 36.0, 100.0);
  float falloff = uPointer.z > 0.001 ? 1.0 - smoothstep(0.0, radius, length(delta)) : 0.0;
  vec2 push = delta * (0.38 * falloff * uPointer.z);
  // Only the beads next to the travelling head lift. The tail is a short
  // particle cluster, with no stored track or line left on the coast.
  if (uJourney) {
    vec2 drift = mix(uStart, uEnd, uTravel) - pixel;
    float field = 1.0 - smoothstep(0.0, radius * 0.81, length(drift));
    float passing = 4.0 * uTravel * (1.0 - uTravel);
    push += field * ((0.12 + 0.15 * passing) * drift + passing * vec2(drift.y, -drift.x) * 0.22);
    vHighlight = (0.26 + 0.55 * passing) * field;
  }
  clip.xy += push * vec2(2.0, -2.0) * clip.w / uSize;

  if (uSelection >= 0.0) {
    vec2 city = mix(uStart, uEnd, uSelection);
    vHighlight = max(vHighlight, 1.0 - smoothstep(0.0, radius * 0.72, distance(city, pixel)));
  }
  gl_Position = clip;
  gl_PointSize = max(3.0, 1.06 * uSpacing * aStyle.x * uRatio) * (1.0 + 0.14 * vHighlight);
}
