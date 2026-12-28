/** Les vantaux d'une porte de charge, rabattus de part et d'autre de sa baie, et la barre qui la garde ; au repère d'un côté, la rue en +z. MyEdO/game#7264 */
import type { Emprise } from '../scene';
import { couleur } from './lot';
import { patine, type AtelierDeBati } from './atelier';

export type PorteDeCharge = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'porteDeCharge' }>;
const FER = 0x3f4040, PLANCHES = 3;

export function poserPorteDeCharge({ box, rod }: AtelierDeBati, { x, y, largeurM: largeur, hauteurM: hauteur, teinte }: PorteDeCharge) {
  const bois = couleur(teinte), battant = largeur / 2 - 0.03, planche = battant / PLANCHES;
  for (const sens of [-1, 1]) {
    const gond = x + sens * (largeur / 2 + 0.15), axe = gond + sens * battant / 2;
    for (let i = 0; i < PLANCHES; i++)
      box(gond + sens * planche * (i + 0.5), y + hauteur / 2, 0.19, planche - 0.012, hauteur - 0.06, 0.05, 'worn', patine(bois, 0.88 + 0.06 * ((i * 2 + (sens > 0 ? 1 : 0)) % 3)));
    for (const h of [0.2, 0.8]) {
      box(axe, y + hauteur * h, 0.235, battant - 0.04, 0.13, 0.04, 'oak', patine(bois, 0.8));
      box(gond + sens * battant * 0.36, y + hauteur * h, 0.262, battant * 0.72, 0.045, 0.014, 'iron', FER);
      box(gond, y + hauteur * h, 0.18, 0.05, 0.13, 0.13, 'iron', FER);
    }
    rod([gond + sens * 0.06, y + hauteur * 0.23, 0.235], [gond + sens * (battant - 0.06), y + hauteur * 0.77, 0.235], 0.1, 0.035, patine(bois, 0.8), 'oak');
    box(x + sens * (largeur / 2 + 0.07), y + 1, 0.2, 0.05, 0.1, 0.13, 'iron', FER);
  }
  box(x, y + 1, 0.2, largeur + 0.2, 0.06, 0.05, 'iron', FER);
  box(x, y - 0.07, 0.17, largeur + 0.3, 0.14, 0.42, 'oak', patine(bois, 0.75));
}
