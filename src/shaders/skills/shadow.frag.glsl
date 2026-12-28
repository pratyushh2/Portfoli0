uniform vec3 uGraphite;
uniform vec3 uIce;
uniform float uOpacity;
varying vec2 vPlane;
varying float vGlass;

void main() {
  vec2 center = vPlane + vec2(0.40, -0.16);
  float contact = exp(-90.0 * center.x * center.x - 29.0 * center.y * center.y);
  vec2 penumbra = vPlane + vec2(0.13, -0.12 + 0.23 * vPlane.x);
  float shadow = exp(-6.5 * penumbra.x * penumbra.x - 11.0 * penumbra.y * penumbra.y);
  vec2 streak = vPlane + vec2(0.18, 0.07 + 0.41 * vPlane.x);
  float caustic = vGlass * exp(-8.5 * streak.x * streak.x - 80.0 * streak.y * streak.y);
  vec3 color = mix(uGraphite, uIce * 1.75, caustic * 0.94);
  float feather = (1.0 - smoothstep(0.78, 1.0, max(abs(vPlane.x), abs(vPlane.y))));
  float alpha = (0.29 * contact + 0.11 * shadow + 0.29 * caustic) * feather;
  gl_FragColor = vec4(color, alpha * uOpacity);
  #include <colorspace_fragment>
}
