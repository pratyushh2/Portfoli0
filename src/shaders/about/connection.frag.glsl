uniform vec3 uCyan;
uniform float uWidth;
uniform float uOpacity;
varying vec4 vSignal;
varying vec2 vLine;

void main() {
  float d = abs(vLine.y);
  float offset = vLine.x - vSignal.y;
  float pulse = vSignal.z * exp(-44.0 * offset * offset);
  float power = min(1.0, vSignal.x + pulse);
  float core = 1.0 - smoothstep(0.13, 0.84 + power * uWidth * 0.43, d);
  float halo = power * exp(-0.25 * d * d / (uWidth * uWidth));
  vec3 wire = mix(vec3(0.07, 0.11, 0.16), vec3(0.85, 0.93, 1.0),
                  smoothstep(0.05, 0.69, vLine.y));
  vec3 color = mix(wire, uCyan, min(1.0, power * 1.7));
  color += vec3(0.84, 0.96, 1.0) * (pulse + power * 0.25) * core;
  float alpha = core * (0.49 * vSignal.w + 0.61 * power) + 0.3 * halo;
  gl_FragColor = vec4(color, uOpacity * min(1.0, alpha));
  #include <colorspace_fragment>
}

