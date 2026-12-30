varying vec3 vFlow;
varying float vSheen;

void main() {
  vec2 p = heroUV();
  float t = vFlow.x;
  float crest = vFlow.z;

  // Evaluate derivatives before divergent flow. Fully transparent areas can
  // then skip the material, glow and color conversion without a depth discard.
  vec2 phase = vec2(83.0, 151.0) * vFlow.y + vec2(9.0, -13.0) * t;
  vec2 footprint = fwidth(phase);
  float cover = visibility(p);
  if (cover < 0.0001) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 ray = (p - uCenter) * uResolution / uFocalLength;
  float radius2 = dot(ray, ray);
  float sheen = vSheen;
  vec2 attenuation = 1.0 - smoothstep(vec2(1.0), vec2(3.1), footprint);
  float fibers = dot(sin(phase) * attenuation, vec2(0.62, 0.38));
  float light = smoothstep(0.05, 0.75, t);
  float soft = smoothstep(0.12, 0.41, t);
  float silver = (0.025 + 0.11 * sheen + 0.12 * light) * crest
               + 0.055 * sheen * sheen + 0.028 * fibers;
  vec3 color = mix(uGraphite, uDeep, 0.08 + 0.6 * sheen + 0.3 * light);
  color = mix(color, uMidtone, 0.14 + 0.14 * sheen + max(silver, 0.0) * soft);
  color = mix(color, uSilver, 0.09 * light * light + 0.035 * crest * crest * soft);

  color = mix(color, uSilver, 0.025 * light * sheen);
  float halo = exp(-mix(92.0, 42.0, uLight) * radius2);
  color = mix(color, uIce, halo * (0.52 + 0.20 * sheen + 0.08 * crest));
  color = mix(color, uOpening, 1.0 - smoothstep(0.022, 0.055 + 0.035 * uLight, sqrt(radius2)));
  color = mix(color, uIce, uLight * (0.42 + 0.09 * sheen));
  gl_FragColor = vec4(color, cover * uOpacity);
  #include <colorspace_fragment>
}
