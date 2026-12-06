// World-space layout shared by the renderer, the input resolver and the tests.
// The board is a side elevation in the x/y plane; z points at the camera.
export const COL = 0.86; // one column
export const LEV = 1.7; // one level (terrace to terrace)
export const SLAB = 0.3; // terrace thickness
export const Z_FRONT = 0.55; // front edge of terraces
export const Z_BACK = -0.6; // back edge (cliff face)
export const Z_WALL = -0.62;
export const Z_BEAM = -0.32;

export const cellX = (x) => (x + 0.5) * COL;
export const floorY = (y) => y * LEV;

// Where a pan floor sits for scale sc at position pos.
export function panFloorY(sc, side, pos) {
  const off = side < 0 ? (pos === -1 ? -1 : pos === 1 ? 1 : 0) : (pos === -1 ? 1 : pos === 1 ? -1 : 0);
  return floorY(sc.y + off);
}

export const FIG_SCALE = 1.22; // figurines are drawn a little larger than life for phone screens
export const PAN_R = 0.4;
