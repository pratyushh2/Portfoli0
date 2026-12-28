// Shared fragment coordinates. The canvas stays transparent outside the flow.
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uFalloff;
uniform float uFocalLength;
uniform float uCopyBottom;
uniform float uOpacity;
uniform float uFlight;
uniform float uLight;
uniform float uAssembly;
uniform float uArrival;
uniform vec3 uOpening;
uniform vec3 uIce;
uniform vec3 uSilver;
uniform vec3 uMidtone;
uniform vec3 uDeep;
uniform vec3 uGraphite;

vec2 heroUV() {
  return vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uResolution;
}

float visibility(vec2 p) {
  if (uFlight >= 1.0) return 1.0 - smoothstep(0.12, 0.99, uAssembly);
  float ripple = 0.022 * sin(15.0 * p.y + 4.0 * p.x)
               + 0.012 * sin(21.0 * p.x - 9.0 * p.y);
  float amount;
  if (uCopyBottom >= 0.0) {
    // On portrait screens the field opens below the actual copy and controls.
    float y = p.y + ripple + 0.075 * smoothstep(0.6, 1.0, p.x);
    amount = smoothstep(uCopyBottom - 0.13, uCenter.y + 0.035, y);
  } else {
    float edge = p.x + ripple + 0.25 * smoothstep(0.61, 1.0, p.y)
               - 0.11 * smoothstep(0.0, 0.2, p.y)
               + 0.055 * smoothstep(0.35, 0.54, p.y);
    amount = smoothstep(uFalloff.x, uFalloff.y, edge);
    float top = smoothstep(0.01, 0.22, p.y + ripple);
    amount *= mix(1.0, 0.08 + 0.92 * top, smoothstep(0.6, 0.82, p.x));
  }

  // Leave pale silver at the corners under the two locked footer labels.
  float corners = smoothstep(0.76, 0.965, p.x) + 1.0 - smoothstep(0.10, 0.33, p.x);
  float cover = amount * (1.0 - 0.84 * corners * smoothstep(0.8, 0.955, p.y));
  return mix(cover, 1.0, uFlight) * uArrival;
}
