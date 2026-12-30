/** Le battant d'une porte du dedans d'une maison délabrée : des planches qui n'ont ni la même largeur ni le même bout, des pentures rouillées, une planche clouée sur une fente. Vantail gauche
 *  centré, axe des gonds en −largeur/2. MyEdO/game#7949 */
import { hash32, seedStream } from '../../../lib/hash';
import { atelierDeBati, flush, patine, type PointDeBati, type UsureDuBati } from '../bati/atelier';
import { poseDesPignons } from '../bati/pignonsEnRuine';

const PLANCHE = 0x7a624a, BARRE = 0x5c4635, FER = 0x4a3a30, EPAISSEUR_M = 0.032;

/** Les lots du battant large de `largeur` et haut de `hauteur`, de l'usure `usure`. */
export function vantailEnRuine(largeur: number, hauteur: number, usure: UsureDuBati, graine: number) {
  const a = atelierDeBati(), { rod, hoop } = a, { planche } = poseDesPignons(a), de = seedStream(hash32('battant', graine)), l = largeur - 0.02, ton = (couleur: number) => patine(couleur, 0.6 + 0.5 * de());
  const manque = de() < usure.delabrement * 0.6 ? 1 + Math.floor(3 * de()) : -1;
  for (let x = -l / 2, k = 0; x < l / 2 - 0.03; k++) {
    let X = Math.min(l / 2, x + 0.1 + 0.11 * de());
    if (l / 2 - X < 0.06) X = l / 2;
    const bas = 0.015 + 0.05 * de() ** 2, haut = hauteur - 0.015 - 0.035 * de(), f = X - 0.004 - 0.008 * de(), z = EPAISSEUR_M / 2 + 0.004 * de();
    const lame = (y: number, Y: number) => planche([[x, y, z], [f, y + 0.03 * (de() - 0.5), z], [f, Y - 0.02 * de(), z], [x, Y, z]] as PointDeBati[], [0, 0, EPAISSEUR_M], [0, 1, 0], ton(PLANCHE), Math.round(1e4 * de()));
    // Une planche a cédé : il en reste le bas et le haut.
    if (k === manque) { const m = hauteur * (0.35 + 0.25 * de()); lame(bas, m); lame(m + 0.16 + 0.2 * de(), haut); } else lame(bas, haut);
    x = X;
  }
  for (const y of [0.26 + 0.08 * de(), hauteur - 0.34 - 0.08 * de()]) {
    rod([-l / 2 + 0.02, y, -0.034], [l / 2 - 0.05, y + 0.05 * (de() - 0.5), -0.034], 0.11 + 0.04 * de(), 0.03, ton(BARRE), 'worn');
    // La penture s'amincit vers son bout.
    const bout = l * (0.1 + 0.25 * de());
    rod([-l / 2, y, 0.028], [-l * 0.12, y, 0.028], 0.05, 0.01, FER, 'iron');
    rod([-l * 0.12, y, 0.028], [bout, y, 0.028], 0.03, 0.01, FER, 'iron');
    for (const u of [-l * 0.42, -l * 0.22, bout - 0.02]) a.box(u, y, 0.036, 0.022, 0.022, 0.012, 'iron', FER);
  }
  rod([-l / 2 + 0.06, 0.34, -0.036], [l / 2 - 0.08, hauteur - 0.42, -0.036], 0.1, 0.026, ton(BARRE), 'worn');
  if (de() < 0.6) { const y = 0.6 + 0.9 * de(), b = 0.12 * (de() - 0.5); rod([-l * 0.36, y - b, 0.036], [l * 0.42, y + b, 0.036], 0.12, 0.022, ton(PLANCHE), 'worn'); }
  hoop(l / 2 - 0.12, hauteur * 0.5, 0.05, 0.06, FER, 0.011);
  for (const p of a.pieces) p.usure = usure;
  return flush(a.pieces, { x: 0, z: 0 });
}
