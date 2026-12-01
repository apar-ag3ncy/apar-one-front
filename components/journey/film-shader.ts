export const clientsPortal = `
vec2 portalRect(vec2 p, float landing, float depart) {
  float settle = smoothstep(.30, .95, landing);
  float travel = smoothstep(.12, .55, depart);
  float width = mix(.055, aspect, settle);
  vec2 size = vec2(width, width * 2.24);
  vec2 center = vec2(.5 * aspect * settle, .035);
  if (aspect < .85) {
    float height = mix(.11, .85, settle);
    size = mix(vec2(height * .44, height), vec2(aspect * 2., height), smoothstep(.45, 1., settle));
    center = vec2(0., -.575 * settle);
  }
  center *= 1. - travel;
  size = mix(size, vec2(aspect * 2.9, 3.7), travel);
  return abs(p - center) - size * .5;
}
float portalMask(vec2 rect) {
  float aa = 1.25 / pixelHeight;
  return 1. - smoothstep(-aa, aa, max(rect.x, rect.y));
}
float roomArrival() { return smoothstep(4., 4.38, journey); }
`;
