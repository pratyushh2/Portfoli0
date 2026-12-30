varying vec4 vGrain;
varying vec3 vStreak;

void main() {
  vec2 q = 2.0 * gl_PointCoord - 1.0;
  if (uFlight > 0.0) q += (vStreak.z - 1.0) * (q - dot(q, vStreak.xy) * vStreak.xy);
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;

  float r = sqrt(r2);
  float blur = vGrain.z;
  float edge = min(0.44, 0.09 + vGrain.w);
  float sharp = 1.0 - smoothstep(0.52 - edge, 0.52 + edge, r);
  float soft = (1.0 - r2) * (1.0 - r2);
  soft *= soft;
  float grain = mix(0.88 * sharp + 0.12 * soft, soft, blur);
  float intensity = vGrain.y;
  vec3 color = mix(uSilver, uIce, intensity);
  color = mix(color, uOpening, sharp * intensity);
  float alpha = vGrain.x * grain * uOpacity;
  gl_FragColor = vec4(color, min(1.0, alpha));
  #include <colorspace_fragment>
}
