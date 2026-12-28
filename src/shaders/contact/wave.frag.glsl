uniform float uOpacity;
varying vec4 vFinish;

void main() {
  vec2 p = 2.0 * gl_PointCoord - 1.0;
  float radius = length(p);
  if (radius > 1.0) discard;

  float core = 1.0 - smoothstep(0.43, 0.77, radius);
  float halo = exp(-3.5 * dot(p, p)) * (1.0 - smoothstep(0.76, 1.0, radius));
  float alpha = mix(max(core, 0.08 * halo), halo * 0.78, vFinish.y);
  vec3 graphite = vec3(0.027, 0.054, 0.088);
  vec3 silver = vec3(0.33, 0.46, 0.59);
  vec3 ice = vec3(0.86, 0.95, 1.0);
  vec3 color = mix(graphite, silver, smoothstep(0.12, 0.46, vFinish.x));
  color = mix(color, ice, smoothstep(0.49, 0.88, vFinish.x));
  float reflection = 1.0 - smoothstep(0.09, 0.59, length(p + vec2(0.18, 0.24)));
  color = mix(color, vec3(1.0), reflection * smoothstep(0.38, 0.9, vFinish.x));
  if (vFinish.z > 0.5) {
    color = mix(ice, vec3(0.036, 0.70, 0.90), smoothstep(0.06, 0.44, radius));
    alpha = max(core * 0.96, halo * 0.55);
  }
  gl_FragColor = vec4(color, min(1.0, alpha * vFinish.w) * uOpacity);
  #include <colorspace_fragment>
}
