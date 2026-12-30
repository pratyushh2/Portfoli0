uniform vec3 uCyan;
uniform float uWidth;
uniform float uOpacity;
varying vec4 vSignal;
varying vec2 vLine;

void main() {
  float d = abs(vLine.y);
  float offset = vLine.x - vSignal.y;
  float pulse = vSignal.z > 0.001 ? vSignal.z * exp(-44.0 * offset * offset) : 0.0;
  float power = min(1.0, vSignal.x + pulse);
  float core = 1.0 - smoothstep(0.13, 0.84 + power * uWidth * 0.43, d);
  float halo = power * (1.0 - smoothstep(0.1, uWidth * 2.2, d));
  vec3 wire = mix(vec3(0.07, 0.11, 0.16), vec3(0.85, 0.93, 1.0),
                  smoothstep(0.05, 0.69, vLine.y));
  vec3 color = mix(wire, uCyan, min(1.0, power * 1.7));
  color += vec3(0.29, 0.32, 0.35) * pulse * core;
  float alpha = core * (0.59 * vSignal.w + 0.52 * power) + 0.17 * halo;
  gl_FragColor = vec4(color, uOpacity * min(1.0, alpha));
  #include <colorspace_fragment>
}

