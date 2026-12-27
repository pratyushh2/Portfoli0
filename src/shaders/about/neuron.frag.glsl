uniform vec3 uCyan;
uniform float uOpacity;
varying vec3 vSurface;
varying vec3 vNormal;
varying vec3 vEye;

// Window, overhead softbox and a narrow edge light in a cool grey studio.
vec3 studio(vec3 r) {
  float sky = r.y + 0.16 * r.x;
  vec3 env = mix(vec3(0.009, 0.014, 0.021), vec3(0.32, 0.46, 0.58),
                 smoothstep(0.03, 1.0, sky));
  env += vec3(0.13, 0.16, 0.19) * smoothstep(0.11, 0.96, -sky);
  float box = length((r.xy - vec2(-0.23, 0.89)) * vec2(1.5, 3.2));
  float window = length((r.xy - vec2(0.69, 0.49)) * vec2(2.6, 1.35));
  float strip = abs(r.x + 0.42 * r.z + 0.76 + 0.13 * r.y);
  env += vec3(0.8, 0.94, 1.0) * (2.5 * exp(-10.0 * box * box)
    + 1.8 * exp(-16.0 * window * window) + 1.35 * exp(-132.0 * strip * strip));
  return env;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(vEye);
  float facing = clamp(dot(n, eye), 0.0, 1.0);
  float rim = pow(1.0 - facing, 2.1);
  float glass = vSurface.x;
  float pulse = vSurface.y;
  float hover = vSurface.z;
  vec3 shine = studio(reflect(-eye, n));
  vec3 metal = shine * vec3(0.7, 0.78, 0.85) + vec3(0.022, 0.024, 0.03);
  vec3 frost = studio(refract(-eye, n, 0.69));
  vec3 ice = vec3(0.26, 0.36, 0.44) + 0.32 * frost + 0.67 * shine;
  ice += vec3(0.54, 0.67, 0.74) * smoothstep(0.27, 0.91, -n.y);
  ice += 0.42 * smoothstep(0.18, 0.35, rim);
  vec3 color = mix(metal, ice, glass) + rim * (0.44 + 0.69 * glass);
  float light = pulse * (0.4 + 0.66 * rim) + hover * (0.12 + 1.42 * rim);
  color += uCyan * light + vec3(0.74, 0.91, 1.0) * pulse * pow(facing, 8.0);
  color = mix(color, vec3(0.56, 0.68, 0.79), 0.24 * smoothstep(5.5, 12.0, vEye.z));
  float alpha = mix(1.0, min(1.0, 0.32 + 0.3 * shine.b + 1.5 * rim + 0.33 * pulse), glass);
  gl_FragColor = vec4(color, uOpacity * alpha);
  #include <colorspace_fragment>
}

