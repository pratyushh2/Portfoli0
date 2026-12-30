uniform vec3 uCyan;
uniform vec3 uGraphite;
uniform vec3 uIce;
uniform vec3 uShape;
uniform float uOpacity;
varying vec3 vSurface;
varying vec3 vNormal;
varying vec3 vEye;
varying vec3 vLocal;

// One outline and a few rules identify an interface layer even at small sizes.
float interfaceLines(vec2 p) {
  vec2 edge = abs(p);
  float header = abs(p.y - 0.66);
  float split = max(abs(p.x + 0.54), p.y - 0.66);
  vec2 row = abs(p - vec2(0.13, 0.28));
  float title = max(row.x - 0.46, row.y - 0.022);
  float body = max(abs(p.x - 0.21) - 0.54, abs(p.y + 0.01));
  float width = max(0.009, 0.8 * fwidth(p.y));
  return (1.0 - smoothstep(0.0, width * 1.5, min(min(header, split), min(title, body))))
    * (1.0 - smoothstep(0.90, 0.94, max(edge.x, edge.y)));
}

void main() {
  vec3 normal = normalize(vNormal);
  vec3 eye = normalize(vEye);
  float grazing = 1.0 - clamp(dot(normal, eye), 0.0, 1.0);
  float rim = grazing * grazing;
  float key = max(dot(normal, vec3(-0.48, 0.73, 0.48)), 0.0);
  vec3 ray = reflect(-eye, normal);
  float strip = 1.0 - smoothstep(0.05, 0.37, abs(ray.y - 0.68 + 0.19 * ray.x));
  float glass = vSurface.x;
  float energy = min(1.0, vSurface.y * 0.68 + vSurface.z * 0.95);
  float edge = rim;
  vec3 graphite = uGraphite * (0.68 + 3.65 * key) + uIce * (0.07 * rim + 0.095 * strip);
  vec3 frost = uIce * (0.46 + 0.35 * key + 0.14 * strip + 0.12 * rim);
  vec3 color = mix(graphite, frost, glass);
  float alpha = mix(1.0, 0.58 + 0.33 * rim, glass);

  if (uShape.x > 0.0) {
    float panel = uShape.x * smoothstep(0.28, 0.46, glass);
    float line = interfaceLines(vLocal.xy) * panel;
    float border = smoothstep(0.94, 0.99, max(abs(vLocal.x), abs(vLocal.y))) * panel;
    color = mix(color, uGraphite, 0.55 * line + 0.38 * border);
    alpha += 0.30 * line + 0.31 * border;
    edge = max(edge, border);
  }
  if (uShape.y > 0.0) {
    float lip = smoothstep(0.9, 0.98, length(vLocal.xz)) * smoothstep(0.78, 0.96, abs(vLocal.y));
    edge = max(edge, lip * uShape.y);
    color += uIce * uShape.y * (0.14 * lip + 0.045 * (vLocal.y + 1.0));
  }
  color = mix(color, uCyan, energy * (0.19 + 0.69 * edge));
  gl_FragColor = vec4(color, min(1.0, alpha + 0.18 * energy) * uOpacity);
  #include <colorspace_fragment>
}
