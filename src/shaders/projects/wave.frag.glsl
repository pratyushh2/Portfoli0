varying vec4 vColor;

void main() {
  gl_FragColor = vColor;
  #ifndef STRAND
    gl_FragColor.a *= 1. - smoothstep(.19, .5, length(gl_PointCoord - .5));
  #endif
  #include <colorspace_fragment>
}
