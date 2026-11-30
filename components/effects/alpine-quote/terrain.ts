import { Float32BufferAttribute, PlaneGeometry } from 'three';

// Elevation sets the ridgeline. The blue channel stores light exposure for the tiles.
export function createTerrain({ data, width, height }: ImageData) {
  const columns = 224, rows = 80;
  const geometry = new PlaneGeometry(19.32, 6.44, columns, rows + 1);
  const positions = geometry.getAttribute('position');
  const horizon = new Float32Array(positions.count);
  for (let row = 0; row <= rows + 1; row++) {
    const v = Math.min(row, rows) / rows;
    const y = Math.round((1 - v) * (height - 1));
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const x = Math.round((1 - u) * (width - 1));
      const pixel = 4 * (y * width + x);
      const altitude = (data[pixel] * 256 + data[pixel + 1]) / 1000;
      const index = row * (columns + 1) + col;
      positions.setXYZ(index, (u - .5) * 19.32, row > rows ? -2 : altitude, (v - 1) * 6.44);
      horizon[index] = data[pixel + 2] / 255;
    }
  }
  geometry.setAttribute('horizon', new Float32BufferAttribute(horizon, 1));
  geometry.computeVertexNormals();
  return geometry;
}
