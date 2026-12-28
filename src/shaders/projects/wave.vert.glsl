attribute vec3 aTarget;
attribute vec3 aSeed;
uniform vec3 uScreen, uTouch, uPulse;
uniform float uAmplitude, uShift, uRatio, uTime, uOpacity;
uniform bool uReduced;
varying vec4 vColor;

void main() {
  float t = aSeed.x;
  float layer = aSeed.y;
  float seed = aSeed.z;
  vec3 wave = aTarget;
  float crest = sin(12. * t + layer * 1.9 + uTime * .83);
  float phase = 24. * t + layer * 2.4 - uTime * 1.48;
  vec2 pixels = wave.xy * uScreen.xy;
  if (!uReduced) {
    vec2 offset = pixels - uTouch.xy * uScreen.xy;
    float proximity = length(offset) / uAmplitude;
    float push = uTouch.z * exp(-54. * proximity * proximity);
    pixels += offset * push * 1.9;
    pixels.y += uAmplitude * (.055 * crest + .029 * sin(phase) + .04 * cos(phase) * push);
    wave.z += .24 * cos(phase * .5) - .7 * push;
  }
  float distanceToPulse = distance(pixels, uPulse.xy * uScreen.xy) / uAmplitude;
  float ring = distanceToPulse - (uReduced ? .18 : .91 * uPulse.z);
  float strength = exp(-140. * ring * ring) * (1. - smoothstep(.26, 1.06, uPulse.z));
  if (!uReduced) pixels.y += strength * sin(ring * 32.) * uAmplitude * .092;
  wave.xy = pixels / uScreen.xy;
  float delay = .16 * seed + .13 * (1. - position.y);
  float travel = smoothstep(delay, .94 + .06 * seed, uShift);
  vec3 p = mix(position, wave, travel);
  float fade = smoothstep(0., .09, t) * (1. - smoothstep(.91, 1., t));
  float alpha;
  #ifdef STRAND
    p = wave;
    alpha = .24 * smoothstep(.57, .95, uShift);
  #else
    float shed = sin(travel * 3.14159);
    p.xy += vec2(cos(seed * 72.), sin(seed * 42.)) * uAmplitude / uScreen.xy * (.052 * shed);
    p.z -= 1.3 * shed * seed;
    gl_PointSize = clamp((1.18 + 1.57 * seed * seed) * 5. / p.z * uRatio, 1., 5.);
    alpha = (.65 + .34 * seed) * smoothstep(.0, .28, uShift);
    fade = mix(1., fade, travel);
  #endif
  float light = clamp(.5 + .27 * layer + .23 * crest + .13 * cos(phase), .0, 1.);
  vec3 metal = mix(vec3(.028, .055, .087), vec3(.69, .79, .88), light);
  float signal = t - fract(.37 + uTime * .154) + .042 * layer;
  float cyan = min(1., strength + exp(-680. * signal * signal) * (.68 - .29 * layer));
  #ifdef STRAND
    metal *= .51;
  #endif
  vColor = vec4(mix(metal, vec3(.005, .604, .858), cyan), uOpacity * fade * alpha);
  vec2 screen = (p.xy - .5) * vec2(1., -1.) * uScreen.xy;
  vec3 local = vec3(screen * p.z / uScreen.z, -p.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(local, 1.);
}
