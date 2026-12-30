uniform float uOpacity;
varying float vAlpha;
varying float vStar;
varying float vHighlight;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float distanceToCenter = length(uv);
  if (distanceToCenter > 1.0 || vAlpha == 0.0) discard;

  vec3 cyan = vec3(0.037, 0.694, 0.888);
  vec3 color;
  float alpha;
  if (vStar > 0.5) {
    color = mix(vec3(1.0), cyan, smoothstep(0.08, 0.32, distanceToCenter));
    alpha = 1.0 - smoothstep(0.16, 0.46, distanceToCenter)
      + 0.48 * (1.0 - smoothstep(0.2, 1.0, distanceToCenter));
  } else {
    // Small round beads with a cool upper reflection and soft contact shadow.
    vec2 p = uv * 2.0;
    float edge = clamp(fwidth(distanceToCenter) * 0.55, 0.04, 0.3);
    float disk = 1.0 - smoothstep(0.5 - edge, 0.5 + edge, distanceToCenter);
    float shadow = 0.23 * (1.0 - smoothstep(0.2, 0.8, length(uv - vec2(0.07, 0.2))));
    vec3 graphite = vec3(0.018, 0.032, 0.056);
    vec3 silver = mix(vec3(0.62, 0.74, 0.86), graphite, smoothstep(-0.66, 0.33, p.y + p.x * 0.35));
    silver += vec3(0.34) * (1.0 - smoothstep(0.0, 0.64, length(p + vec2(0.28, 0.38))));
    silver = mix(silver, cyan, 0.48 * vHighlight);
    color = mix(graphite, silver, disk);
    alpha = max(shadow, disk);
  }
  gl_FragColor = vec4(color, min(1.0, alpha) * vAlpha * uOpacity);
  #include <colorspace_fragment>
}
