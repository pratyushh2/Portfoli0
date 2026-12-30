// Shared fragment coordinates. The canvas stays transparent outside the flow.
uniform vec2 uResolution;
uniform float uFocalLength;
uniform float uOpacity;
uniform float uFlight;
uniform float uLight;
uniform vec3 uOpening;
uniform vec3 uIce;
uniform vec3 uSilver;
uniform vec3 uMidtone;
uniform vec3 uDeep;
uniform vec3 uGraphite;

vec2 heroUV() {
  return vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uResolution;
}
