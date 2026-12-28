uniform sampler2D uInk;
uniform float uOpacity, uLight, uIndex, uDissolve;
varying vec2 vPage;
varying vec3 vNormalView;
varying vec3 vEye;

float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  float front = 1. - step(.5, uIndex);
  vec3 n = normalize(vNormalView);
  vec3 reflected = reflect(-normalize(vEye), n);
  vec2 margin = min(vPage, 1. - vPage) * vec2(.67, 1.);
  float edge = min(margin.x, margin.y);
  float bevel = 1. - smoothstep(.006, .011, edge);
  float highlight = .5 + .5 * cos(reflected.x * 11. + reflected.y * 4.);

  vec3 paper = vec3(.864, .895, .958) + .06 * vPage.y;
  vec3 frost = mix(vec3(.28, .38, .49), vec3(.74, .828, .89), vPage.x);
  frost += .12 * smoothstep(.5, 1., vPage.y) + .079 * highlight;
  vec3 sheet = mix(frost, paper, front);
  float band = step(.075, vPage.x) * step(vPage.x, .925)
             * step(.402, vPage.y) * step(vPage.y, .499);
  vec3 cyan = vec3(.036, .694, .887);
  sheet = mix(sheet, cyan, band * front * (.35 + .32 * uLight));

  // A mip bias softens the lines seen through the more distant layers.
  float ink = texture2D(uInk, vPage, (1. - front) * (2.9 - uLight)).a;
  sheet = mix(sheet, vec3(.004, .006, .01), ink * (.52 + .48 * front));
  vec3 rim = vec3(.15, .20, .255) + .91 * pow(highlight, 2.);
  rim += .42 * smoothstep(.2, .9, abs(reflected.y));
  vec3 color = mix(sheet, rim, bevel);
  color = mix(color, cyan * .6, uLight * (1. - smoothstep(.006, .014, edge)));
  float alpha = mix(.71 + .13 * uLight, .99, max(front, bevel));
  float grainOrder = grain(floor(vPage * vec2(201., 300.)) + uIndex);
  float order = .36 * grainOrder + .42 * vPage.y + .22 * (1. - vPage.x);
  float dissolve = smoothstep(order, order + .15, 1.15 * uDissolve);
  gl_FragColor = vec4(color, alpha * uOpacity * (1. - dissolve));
  #include <colorspace_fragment>
}
