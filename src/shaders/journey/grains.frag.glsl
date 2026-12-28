uniform vec3 uShade;
uniform vec3 uIce;
uniform vec3 uCyan;
varying vec2 vGrain;

void main() {
  vec2 delta = gl_PointCoord - 0.5;
  float coverage = 1.0 - smoothstep(0.065, 0.25, dot(delta, delta));
  vec3 silver = mix(uShade, uIce, vGrain.x * vGrain.x);
  gl_FragColor = vec4(mix(silver, uCyan, 0.76 * step(0.952, vGrain.x)), coverage * vGrain.y);
  #include <colorspace_fragment>
}

