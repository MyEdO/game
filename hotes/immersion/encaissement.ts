/** Ce que les maisons autour d'un œil lui prennent de ciel : au fond d'une venelle, il n'en reste qu'une fente. */

/** Une maison : son `contour` (m) et la hauteur (m) de ses murs. */
export interface Ecran { contour: readonly { x: number; z: number }[]; hautM: number }

const { atan2, cos, hypot, max, min, PI, sin } = Math;
/** Les azimuts visés, la distance (m) au-delà de laquelle un mur ne compte plus, et le pas (m) sous lequel l'œil garde sa mesure. */
const AZIMUTS = 16, LOIN_M = 30, PAS_M = 0.5;
/** Ce que les murs renvoient du ciel qu'ils cachent. */
const RENVOI = 0.3;

/** La part de la lumière du ciel, de `RENVOI` à 1, qui parvient au point (`x`, `z`) à `hM` au-dessus de la rue. */
export function partDuCielA(ecrans: readonly Ecran[], x: number, z: number, hM: number): number {
  const montees = new Array<number>(AZIMUTS).fill(0);
  for (const { contour, hautM } of ecrans) {
    if (hautM <= hM) continue;
    for (let i = 0; i < contour.length; i++) {
      const a = contour[i], b = contour[(i + 1) % contour.length], ax = a.x - x, az = a.z - z, bx = b.x - a.x, bz = b.z - a.z;
      const pres = max(0, min(1, -(ax * bx + az * bz) / (bx * bx + bz * bz || 1)));
      if (hypot(ax + pres * bx, az + pres * bz) > LOIN_M) continue;
      for (let k = 0; k < AZIMUTS; k++) {
        const dx = cos(2 * PI * k / AZIMUTS), dz = sin(2 * PI * k / AZIMUTS), det = bx * dz - bz * dx;
        if (!det) continue;
        const loin = (bx * az - bz * ax) / det, part = (dx * az - dz * ax) / det;
        if (loin > 0 && loin < LOIN_M && part >= 0 && part <= 1) montees[k] = max(montees[k], atan2(hautM - hM, loin));
      }
    }
  }
  return RENVOI + (1 - RENVOI) * montees.reduce((s, m) => s + cos(m) ** 2, 0) / AZIMUTS;
}

/** `partDuCielA` d'un œil qui marche, reprise quand il a bougé. */
export function suivreLEncaissement(ecrans: readonly Ecran[]) {
  let de = { x: NaN, z: NaN, hM: NaN }, part = 1;
  return (x: number, z: number, hM: number) => {
    if (!(hypot(x - de.x, z - de.z, hM - de.hM) < PAS_M)) {
      de = { x, z, hM };
      part = partDuCielA(ecrans, x, z, hM);
    }
    return part;
  };
}
