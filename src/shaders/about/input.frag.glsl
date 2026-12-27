varying float vAlpha;

void main() {
  float r = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(0.96, 0.99, 1.0, vAlpha * (1.0 - smoothstep(0.1, 0.5, r)));
}

