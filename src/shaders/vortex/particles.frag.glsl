varying vec4 vGrain;
varying vec3 vStreak;

void main() {
  vec2 p = heroUV();
  vec2 q = 2.0 * gl_PointCoord - 1.0;
  q += (vStreak.z - 1.0) * (q - dot(q, vStreak.xy) * vStreak.xy);
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;

  float r = sqrt(r2);
  float blur = vGrain.z;
  float edge = min(0.44, 0.09 + vGrain.w);
  float sharp = 1.0 - smoothstep(0.52 - edge, 0.52 + edge, r);
  float soft = exp(-3.9 * r2) * (1.0 - smoothstep(0.78, 1.0, r));
  float grain = mix(0.88 * sharp + 0.12 * soft, soft, blur);
  float intensity = vGrain.y;
  vec3 color = mix(uSilver, uIce, intensity);
  color = mix(color, uOpening, sharp * intensity);
  float weight = mix(1.0, 0.32 + 0.68 * smoothstep(0.35, 0.85, p.y), blur);
  float alpha = vGrain.x * grain * weight * uOpacity * pow(visibility(p), 0.74);
  gl_FragColor = vec4(color, min(1.0, alpha));
  #include <colorspace_fragment>
}
