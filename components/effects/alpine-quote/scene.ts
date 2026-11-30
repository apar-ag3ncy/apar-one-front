import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, ImageLoader, LinearFilter, Mesh,
  NearestFilter, OrthographicCamera, PlaneGeometry, Points, Scene, ShaderMaterial,
  Vector2, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import {
  cloudFragment, cloudVertex, mountainFragment, mountainVertex, snowFragment, snowVertex, tileFragment,
} from './shaders';
import { createTerrain } from './terrain';

const MAX_FLAKES = 52;

function snowSeeds() {
  const positions = new Float32Array(MAX_FLAKES * 3);
  let seed = 1931;
  for (let i = 0; i < positions.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    positions[i] = seed / 4294967296;
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
}

export async function createAlpineScene(canvas: HTMLCanvasElement) {
  const elevation = await new ImageLoader().loadAsync('/textures/quote-shuksan.png');
  const pixels = document.createElement('canvas');
  pixels.width = elevation.width;
  pixels.height = elevation.height;
  const context = pixels.getContext('2d');
  if (!context) throw new Error('Unable to read alpine elevation data');
  context.drawImage(elevation, 0, 0);
  const heights = context.getImageData(0, 0, pixels.width, pixels.height);
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const terrainScene = new Scene(), cloudScene = new Scene(), output = new Scene();
  const relief = new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter });
  const clouds = new WebGLRenderTarget(1, 1, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const uniforms = {
    aspect: { value: 1 }, progress: { value: .5 }, time: { value: 0 }, gust: { value: 0 },
    viewport: { value: new Vector2() }, resolution: { value: new Vector2() }, pixelRatio: { value: 1 },
    cell: { value: new Vector2() }, grid: { value: new Vector2() }, viewportFraction: { value: new Vector2() },
    seam: { value: 1 }, radius: { value: 1 }, relief: { value: relief.texture }, clouds: { value: clouds.texture },
  };
  const ridge = new Mesh(createTerrain(heights), new ShaderMaterial({
    uniforms, vertexShader: mountainVertex, fragmentShader: mountainFragment, side: DoubleSide,
  }));
  const quad = new PlaneGeometry(2, 2);
  const mist = new Mesh(quad, new ShaderMaterial({
    uniforms, vertexShader: cloudVertex, fragmentShader: cloudFragment, depthTest: false, depthWrite: false,
  }));
  const tiles = new Mesh(quad, new ShaderMaterial({
    uniforms, vertexShader: cloudVertex, fragmentShader: tileFragment,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  const snow = new Points(snowSeeds(), new ShaderMaterial({
    uniforms, vertexShader: snowVertex, fragmentShader: snowFragment,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  ridge.frustumCulled = mist.frustumCulled = tiles.frustumCulled = snow.frustumCulled = false;
  snow.renderOrder = 1;
  terrainScene.add(ridge);
  cloudScene.add(mist);
  output.add(tiles, snow);
  let lastTerrainProgress = NaN;

  return {
    resize(w: number, h: number) {
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio, 3, Math.sqrt(8_000_000 / (w * h)));
      renderer.setDrawingBufferSize(w, h, dpr);
      renderer.getDrawingBufferSize(uniforms.resolution.value);
      const { x: width, y: height } = uniforms.resolution.value;
      // Smaller versions of the beam's 3:2 tiles, snapped to device pixels.
      const cellX = Math.max(1, Math.round(6 * dpr)), cellY = Math.max(1, Math.round(4 * dpr));
      const cols = Math.ceil(width / cellX), rows = Math.ceil(height / cellY);
      uniforms.aspect.value = w / h;
      uniforms.viewport.value.set(w, h);
      uniforms.pixelRatio.value = dpr;
      uniforms.cell.value.set(cellX, cellY);
      uniforms.seam.value = Math.max(1, Math.round(cellY / 16));
      uniforms.radius.value = Math.max(1, Math.round((cellY - uniforms.seam.value) * .22));
      uniforms.grid.value.set(cols, rows);
      uniforms.viewportFraction.value.set(width / (cols * cellX), height / (rows * cellY));
      relief.setSize(cols, rows);
      const mistScale = Math.min(.65, Math.sqrt(420_000 / (w * h)));
      clouds.setSize(Math.max(1, Math.ceil(w * mistScale)), Math.max(1, Math.ceil(h * mistScale)));
      snow.geometry.setDrawRange(0, Math.min(MAX_FLAKES, Math.max(8, Math.round(w * h / 30_000))));
      lastTerrainProgress = NaN;
    },
    draw(time: number, progress: number, gust: number) {
      uniforms.time.value = time;
      uniforms.progress.value = progress;
      uniforms.gust.value = gust;
      if (!Number.isFinite(lastTerrainProgress) || Math.abs(progress - lastTerrainProgress) > .0003) {
        renderer.setRenderTarget(relief);
        renderer.render(terrainScene, camera);
        lastTerrainProgress = progress;
      }
      renderer.setRenderTarget(clouds);
      renderer.render(cloudScene, camera);
      renderer.setRenderTarget(null);
      renderer.render(output, camera);
    },
    dispose() {
      relief.dispose(); clouds.dispose();
      ridge.geometry.dispose(); snow.geometry.dispose(); quad.dispose();
      ridge.material.dispose(); mist.material.dispose(); tiles.material.dispose(); snow.material.dispose();
      renderer.dispose();
    },
  };
}
