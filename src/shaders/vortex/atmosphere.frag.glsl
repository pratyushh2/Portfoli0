varying vec3 vFlow;
varying float vSheen;

// Attenuate subpixel filaments as perspective compresses the far end.
float filament(float phase) {
  return sin(phase) * (1.0 - smoothstep(1.0, 3.1, fwidth(phase)));
}

void main() {
  vec2 p = heroUV();
  vec2 ray = (p - uCenter) * uResolution / uFocalLength;
  float radius = length(ray);
  float t = vFlow.x;
  float crest = vFlow.z;

  // Use the tube's material angle, rather than its screen-space polar angle,
  // so the light bands bend and compress with the actual three-dimensional folds.
  float warp = vFlow.y;
  float sheen = vSheen;
  float fibers = filament(83.0 * warp + 9.0 * t) * 0.5
               + filament(151.0 * warp - 13.0 * t) * 0.3
               + filament(287.0 * warp + 5.0 * t) * 0.2;
  float light = smoothstep(0.05, 0.75, t);
  float soft = smoothstep(0.12, 0.41, t);
  float silver = (0.025 + 0.11 * sheen + 0.12 * light) * crest
               + 0.055 * sheen * sheen + 0.028 * fibers;
  vec3 color = mix(uGraphite, uDeep, 0.08 + 0.6 * sheen + 0.3 * light);
  color = mix(color, uMidtone, max(silver, 0.0) * soft);
  color = mix(color, uSilver, 0.09 * light * light + 0.035 * crest * crest * soft);

  color = mix(color, uSilver, 0.025 * light * sheen);
  float halo = exp(-mix(72.0, 9.5, uLight) * radius * radius);
  color = mix(color, uIce, halo * (0.68 + 0.22 * sheen + 0.1 * crest));
  color = mix(color, uOpening, 1.0 - smoothstep(0.032, 0.065 + 0.13 * uLight, radius));
  color = mix(color, uIce, uLight * (0.54 + 0.11 * sheen));
  gl_FragColor = vec4(color, visibility(p) * uOpacity);
  #include <colorspace_fragment>
}
