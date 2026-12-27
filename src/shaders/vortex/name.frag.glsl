varying vec2 vTint;
void main() {
  float fade = 1.0 - smoothstep(0.26, 0.5, length(gl_PointCoord - 0.5));
  vec3 ink = mix(vec3(0.003, 0.004, 0.005), vec3(0.78, 0.89, 1.0), vTint.x);
  gl_FragColor = vec4(ink, fade * vTint.y);
  #include <colorspace_fragment>
}
