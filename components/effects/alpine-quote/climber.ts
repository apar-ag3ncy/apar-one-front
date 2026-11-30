import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, Vector2,
} from 'three';

const grade = .32, swell = .39, frequency = .48;
export const STEP_LENGTH = .46;
const ground = (x: number) => grade * x + swell * Math.sin(frequency * x);
export const trailProfile = `float ground(float x){return ${grade}*x+${swell}*sin(${frequency}*x);}`;
const ease = (x: number) => x * x * (3 - 2 * x);

type Tint = readonly [number, number, number];
const jacket: Tint = [238 / 255, 57 / 255, 38 / 255], light: Tint = [1, .40, .22];
const shaded: Tint = [.62, .16, .11], boots: Tint = [.23, .12, .12], print: Tint = [.37, .49, .59];

// One small illustrated mesh for the figure and the impressions left by his boots.
// Positions are in standing heights, with +x uphill and +y up.
export function createClimber(viewport: Vector2, anchor: Vector2) {
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(new Float32Array(600 * 3), 3).setUsage(DynamicDrawUsage);
  const colours = new BufferAttribute(new Float32Array(600 * 3), 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colours);
  const uniforms = { viewport: { value: viewport }, anchor: { value: anchor }, size: { value: 1 }, opacity: { value: 1 } };
  const material = new ShaderMaterial({
    uniforms, vertexColors: true, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `uniform vec2 anchor,viewport; uniform float size; varying vec3 tint;
      void main(){tint=color; gl_Position=vec4(2.*(anchor+position.xy*size)/viewport-1.,0.,1.);}`,
    fragmentShader: `uniform float opacity; varying vec3 tint;
      void main(){gl_FragColor=vec4(tint,opacity);}`,
    side: DoubleSide,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  let count = 0;
  function vertex(x: number, y: number, t: Tint) {
    positions.setXYZ(count, x, y, 0); colours.setXYZ(count++, t[0], t[1], t[2]);
  }
  function quad(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, t: Tint) {
    vertex(ax, ay, t); vertex(bx, by, t); vertex(cx, cy, t);
    vertex(ax, ay, t); vertex(cx, cy, t); vertex(dx, dy, t);
  }
  function limb(ax: number, ay: number, bx: number, by: number, a: number, b: number, t: Tint) {
    const length = Math.hypot(bx - ax, by - ay) || 1, nx = (ay - by) / length, ny = (bx - ax) / length;
    quad(ax + nx * a, ay + ny * a, bx + nx * b, by + ny * b, bx - nx * b, by - ny * b, ax - nx * a, ay - ny * a, t);
  }
  return {
    mesh,
    pose(steps: number, size: number, cellHeight: number, alpha: number) {
      mesh.visible = alpha > .005;
      if (!mesh.visible) return;
      count = 0;
      uniforms.size.value = size;
      uniforms.opacity.value = alpha;
      const origin = steps * STEP_LENGTH, base = ground(origin);
      const contact = (x: number) => {
        const h = anchor.y + (ground(origin + x) - base) * size;
        return (viewport.y - Math.round((viewport.y - h) / cellHeight) * cellHeight - anchor.y) / size;
      };
      for (let i = 9; i >= 0; i--) {
        const x = (Math.floor(steps) - i + .50 - steps) * STEP_LENGTH;
        const y = contact(x) - .035;
        quad(x - .092, y - .02, x + .075, y + .012, x + .088, y - .011, x - .071, y - .044, print);
      }
      const hipY = .47 + .025 * Math.cos(2 * Math.PI * (steps - .2));
      const sway = Math.cos(steps * Math.PI);
      function leg(offset: number, t: Tint) {
        const age = ((steps - offset) % 2 + 2) % 2;
        const swing = Math.min(1, Math.max(0, (age - 1.12) / .88));
        const x = (.5 - age + 2 * ease(swing)) * STEP_LENGTH;
        const lift = .165 * Math.sin(swing * Math.PI);
        const y = contact(x) + .037 + lift;
        const dx = x, dy = y - hipY, length = Math.max(.01, Math.hypot(dx, dy));
        const bend = Math.sqrt(Math.max(0, .285 ** 2 - length ** 2 / 4));
        const kneeX = x / 2 - dy / length * bend, kneeY = (y + hipY) / 2 + dx / length * bend;
        limb(0, hipY, kneeX, kneeY, .073, .049, t);
        limb(kneeX, kneeY, x, y, .052, .028, t);
        quad(x - .033, y + .027, x + .04, y + .019, x + .107, y - .021, x - .037, y - .033, boots);
      }
      leg(1, shaded);
      // Back arm counterbalances the loaded knee. The forward hand rises toward the brow.
      const shoulderX = .112 + .013 * sway, shoulderY = hipY + .34;
      const rearElbowX = shoulderX - .17 + .06 * sway;
      limb(shoulderX - .05, shoulderY, rearElbowX, shoulderY - .14, .054, .033, shaded);
      limb(rearElbowX, shoulderY - .14, rearElbowX - .036, shoulderY - .28, .034, .021, shaded);
      leg(0, jacket);
      quad(-.088, hipY + .025, .004, shoulderY + .018, shoulderX + .105, shoulderY - .014, .064, hipY - .015, jacket);
      quad(.015, shoulderY + .012, shoulderX + .08, shoulderY + .015, shoulderX + .09, shoulderY - .018, .023, shoulderY - .037, light);
      limb(shoulderX + .012, shoulderY + .013, shoulderX + .032, shoulderY + .064, .041, .034, shaded);
      const headX = shoulderX + .05, headY = shoulderY + .10;
      quad(headX - .064, headY + .061, headX + .027, headY + .075, headX + .068, headY + .011, headX + .027, headY - .061, jacket);
      quad(headX - .064, headY + .061, headX + .027, headY - .061, headX - .026, headY - .081, headX - .070, headY - .012, shaded);
      const elbowX = shoulderX + .075 - .088 * sway, elbowY = shoulderY - .123;
      limb(shoulderX + .036, shoulderY - .02, elbowX, elbowY, .056, .031, shaded);
      limb(elbowX, elbowY, elbowX + .112, elbowY + .094 - .080 * sway, .035, .022, light);
      geometry.setDrawRange(0, count);
      positions.needsUpdate = colours.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
