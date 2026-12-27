varying vec3 vNormalVS;
varying vec3 vPositionVS;
varying vec3 vLocal;
uniform float uGlass;
uniform float uHighlight;
uniform float uOpacity;

// Analytic studio lighting: cold sky, charcoal horizon, soft boxes and strip lights.
vec3 studio(vec3 r) {
  float height = r.y + 0.14 * r.x - 0.18 * r.z;
  vec3 sky = mix(vec3(0.015, 0.038, 0.065), vec3(0.55, 0.72, 0.9),
                 smoothstep(-0.16, 0.48, height));
  sky += vec3(0.46, 0.54, 0.63) * smoothstep(0.58, 0.98, -height);
  float strip = abs(r.x + 0.38 * r.z - 0.18 * r.y);
  float box = abs(height - 0.52) + 0.16 * abs(r.x + 0.3);
  sky += 1.35 * (1.0 - smoothstep(0.095, 0.17, box));
  sky += 1.15 * (1.0 - smoothstep(0.025, 0.11, strip));
  sky += 0.8 * (1.0 - smoothstep(0.016, 0.055, abs(height + 0.39)));
  return sky;
}

void main() {
  vec3 eye = normalize(-vPositionVS);
  vec3 n = normalize(vNormalVS) * (gl_FrontFacing ? 1.0 : -1.0);
  float rim = pow(1.0 - clamp(dot(eye, n), 0.0, 1.0), 3.0);
  vec3 reflection = studio(reflect(-eye, n));
  float fill = smoothstep(0.8, 1.0, n.z) * (0.18 + 0.09 * sin(5.0 * vLocal.y));
  vec3 color = reflection + 0.18 * rim + fill * vec3(0.74, 0.86, 1.0);
  float alpha = 1.0;
  if (uGlass > 0.0) {
    vec3 refracted = studio(refract(-eye, n, 0.69));
    float edge = rim;
    if (uGlass < 1.5) {
      vec3 a = abs(vLocal);
      float second = max(min(a.x, a.y), min(max(a.x, a.y), a.z));
      edge += 0.75 * smoothstep(0.30, 0.341, second);
    }
    color = mix(refracted * vec3(0.64, 0.8, 1.0), reflection, 0.36 + rim * 0.58);
    color += vec3(0.32, 0.42, 0.55) * edge;
    alpha = clamp(0.16 + 0.23 * reflection.b + edge * 0.67, 0.16, 0.98);
  }
  gl_FragColor = vec4(color * (1.0 + 0.23 * uHighlight), alpha * uOpacity);
  #include <colorspace_fragment>
}
