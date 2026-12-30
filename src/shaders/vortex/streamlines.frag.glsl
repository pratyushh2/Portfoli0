varying float vStrength;

void main() {
  gl_FragColor = vec4(uSilver, vStrength * uOpacity);
  #include <colorspace_fragment>
}
