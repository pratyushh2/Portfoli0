uniform vec3 uCyan;
uniform vec3 uIce;
uniform float uOpacity;
varying vec3 vSurface;
varying vec3 vNormal;
varying vec3 vEye;

// Analytic studio reflection, with a cool horizon and two softboxes.
vec3 studio(vec3 ray) {
  float sky = ray.y + 0.17 * ray.x;
  vec3 reflection = mix(vec3(0.028, 0.040, 0.051), vec3(0.33, 0.45, 0.56),
    smoothstep(-0.03, 0.91, sky));
  reflection += vec3(0.18, 0.23, 0.28) * smoothstep(0.01, 0.81, -sky);
  vec2 key = (ray.xy - vec2(-0.66, 0.61)) * vec2(3.0, 1.45);
  vec2 fill = (ray.xy - vec2(0.69, 0.30)) * vec2(4.0, 1.65);
  float strip = abs(ray.x + 0.38 * ray.z + 0.67 + 0.19 * ray.y);
  float boxes = 1.25 * exp(-12.0 * dot(key, key)) + 0.8 * exp(-16.0 * dot(fill, fill));
  return reflection + vec3(0.81, 0.92, 1.0) * (boxes + 0.55 * exp(-210.0 * strip * strip));
}

void main() {
  vec3 normal = normalize(vNormal);
  vec3 eye = normalize(vEye);
  float facing = clamp(dot(normal, eye), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 2.2);
  vec3 reflection = studio(reflect(-eye, normal));
  vec3 graphite = reflection * vec3(0.70, 0.76, 0.82) + 0.11 * fresnel;

  vec3 transmitted = refract(-eye, normal, 0.69);
  float glassFill = smoothstep(0.34, 0.91, -normal.y + 0.17 * normal.x);
  float glassBand = exp(-16.0 * abs(transmitted.y + 0.33)) * smoothstep(0.1, 0.63, -normal.y);
  vec3 ice = uIce * (0.38 + 0.34 * glassFill) + 0.53 * reflection + 0.23 * studio(transmitted);
  ice += vec3(0.63, 0.82, 1.0) * (0.92 * glassBand + 0.86 * glassFill * glassFill);
  ice += vec3(0.52, 0.66, 0.78) * smoothstep(0.15, 0.49, fresnel);

  float glass = vSurface.x;
  float energy = vSurface.y;
  float selected = vSurface.z;
  float edge = smoothstep(0.10, 0.46, fresnel);
  vec3 color = mix(graphite, ice, glass);
  color += uCyan * ((0.13 + 0.65 * edge) * energy + (0.15 + 0.94 * edge) * selected);
  float glassAlpha = 0.24 + 0.46 * fresnel + 0.30 * reflection.b + 0.32 * glassFill;
  float alpha = mix(1.0, clamp(glassAlpha + 0.16 * energy + 0.16 * selected * edge, 0.0, 1.0), glass);
  gl_FragColor = vec4(color, alpha * uOpacity);
  #include <colorspace_fragment>
}
