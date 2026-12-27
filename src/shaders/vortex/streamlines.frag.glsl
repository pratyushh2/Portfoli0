varying float vStrength;

void main() {
  gl_FragColor = vec4(uSilver, vStrength * visibility(heroUV()) * uOpacity);
  #include <colorspace_fragment>
}
