varying vec2 vTint;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float fade = 1.0 - smoothstep(0.0676, 0.25, dot(offset, offset));
  vec3 ink = mix(vec3(0.003, 0.004, 0.005), vec3(0.59, 0.72, 0.84), vTint.x);
  gl_FragColor = vec4(ink, fade * vTint.y);
  #include <colorspace_fragment>
}
