uniform vec3 uCyan;
uniform float uOpacity;
varying vec3 vSurface;
varying vec3 vNormal;
varying vec3 vEye;

void main() {
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(vEye);
  float facing = clamp(dot(n, eye), 0.0, 1.0);
  float rim = (1.0 - facing) * (1.0 - facing);
  float glass = vSurface.x;
  float pulse = vSurface.y;
  float hover = vSurface.z;

  // One soft light and a brushed reflection. Frost diffuses the light without
  // a second refracted environment or a bright ring around every sphere.
  float sky = clamp(0.5 + dot(n, vec3(-0.22, 0.4, 0.18)), 0.0, 1.0);
  vec3 reflection = reflect(-eye, n);
  float strip = smoothstep(0.77, 0.98, dot(reflection, vec3(-0.41, 0.79, 0.44)));
  vec3 metal = mix(vec3(0.009, 0.016, 0.025), vec3(0.11, 0.16, 0.21), sky * sky);
  metal += vec3(0.38, 0.45, 0.51) * strip * strip + 0.11 * rim;
  vec3 ice = mix(vec3(0.19, 0.28, 0.37), vec3(0.65, 0.78, 0.86), sky);
  ice += 0.16 * strip - 0.1 * rim;
  vec3 color = mix(metal, ice, glass);
  float light = pulse * (0.25 + 0.36 * rim) + hover * (0.1 + 0.78 * rim);
  color = mix(color, uCyan, min(light, 0.88));
  color += vec3(0.16, 0.27, 0.3) * pulse * facing * facing;
  color = mix(color, vec3(0.44, 0.55, 0.64), 0.25 * smoothstep(5.5, 12.0, vEye.z));
  float alpha = mix(1.0, min(1.0, 0.65 + 0.22 * rim + 0.09 * pulse), glass);
  gl_FragColor = vec4(color, uOpacity * alpha);
  #include <colorspace_fragment>
}
