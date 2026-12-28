/** Un guichet de vente : l'abattant du bas fait comptoir sur la rue, celui du haut fait auvent sur ses deux bras de fer ; au repère d'un côté, la rue en +z. MyEdO/game#7264 */
import type { Emprise } from '../scene';
import { couleur } from './lot';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';

export type Guichet = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'guichet' }>;
const FER = 0x3f4040, PLANCHE_M = 0.19;
/** L'avancée (m) du comptoir et celle de l'auvent, puis ce dont l'auvent se relève. */
const COMPTOIR_M = 0.52, AUVENT_M = 0.78, LEVEE_M = 0.2, NU_M = 0.17;

export function poserGuichet({ box, rod }: AtelierDeBati, { x, y, largeurM: largeur, hauteurM: hauteur, teinte }: Guichet) {
  const bois = couleur(teinte), chene = patine(bois, 0.78), haut = y + hauteur, n = Math.round(largeur / PLANCHE_M), planche = largeur / n;
  const auvent = (t: number, dessous = 0): [number, number] => [haut + LEVEE_M * t - dessous, NU_M + AUVENT_M * t];
  for (const s of [-1, 1]) {
    const u = x + s * (largeur / 2 + 0.07), bord = x + s * (largeur / 2 - 0.12);
    box(u, y + hauteur / 2, NU_M, 0.14, hauteur + 0.28, 0.14, 'oak', chene);
    const [bras, avance] = auvent(0.86, 0.06);
    rod([bord, y + hauteur * 0.58, NU_M + 0.05], [bord, bras, avance], 0.028, 0.028, FER, 'iron');
    rod([bord, y - 0.5, NU_M - 0.06], [bord, y - 0.07, NU_M + COMPTOIR_M * 0.82], 0.08, 0.08, chene, 'oak');
    for (const [h, p] of [[y - 0.01, NU_M + 0.12], [haut + 0.02, NU_M + 0.1]]) box(bord, h, p, 0.05, 0.05, 0.24, 'iron', FER);
  }
  box(x, haut + 0.07, NU_M, largeur + 0.28, 0.14, 0.14, 'oak', chene);
  box(x, y - 0.07, 0.02, largeur + 0.28, 0.14, 0.44, 'oak', chene);
  for (let i = 0; i < n; i++) {
    const u = x - largeur / 2 + planche * (i + 0.5), ton = patine(bois, 0.9 + 0.05 * (i % 3));
    const toit = [auvent(0.02), auvent(1)].map(([h, p]): PointDeBati => [u, h + 0.03, p]);
    rod(toit[0], toit[1], planche - 0.01, 0.04, ton, 'worn');
    box(u, y - 0.03, NU_M + 0.06 + COMPTOIR_M / 2, planche - 0.01, 0.05, COMPTOIR_M, 'worn', ton);
  }
  for (const t of [0.22, 0.84]) {
    const [h, p] = auvent(t, 0.02);
    box(x, h, p, largeur - 0.06, 0.05, 0.09, 'oak', chene);
  }
}
