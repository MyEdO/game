/** Les fenêtres d'une maison délabrée : autant de baies que l'ossature laisse de panneaux, chacune à sa taille et à sa hauteur. MyEdO/game#7949 */
import { encombrementDHabillage, estHabillageDeMur } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { hash32, seedStream } from '../../../lib/hash';
import type { Emprise } from '../scene';
import type { MaisonMarchande } from './comble';

/** Une baie au repère d'un côté : son axe `x` depuis le milieu, sa demi-largeur, son bas et son haut au-dessus de la rue (m). */
export interface BaieDeTaudis { x: number; demi: number; bas: number; haut: number; etage: number }

/** L'écart visé (m) de deux poteaux d'une maison délabrée, et ce qu'un poteau et ses jeux prennent à une baie. */
const ENTRE_POTEAUX_M = 1.45, POTEAU_M = 0.42;
export const panneauxDeTaudis = (longueur: number) => Math.max(1, Math.round(longueur / ENTRE_POTEAUX_M));

/** Les baies du côté `cote`, long de `longueur`, de la maison de graine `graine`, hors de ce que portent ses `ajouts` ; une grille posée garde la sienne. */
export function baiesDeTaudis(maison: Pick<MaisonMarchande, 'floors' | 'story' | 'h' | 'fenetres' | 'auvents'>, longueur: number, cote: number, graine: number, ajouts: NonNullable<Emprise['ajouts']>): BaieDeTaudis[] {
  const n = panneauxDeTaudis(longueur), pas = longueur / n, large = Math.min(0.95, pas - POTEAU_M), baies: BaieDeTaudis[] = [];
  if (large < 0.5) return baies;
  const deCeCote = ajouts.filter((a) => a.cote === cote);
  const grilles = deCeCote.flatMap((a) => (a.type === 'applique' && a.modele === 'barreaux' ? [a] : []));
  const prises = deCeCote.flatMap((a) => {
    if (estHabillageDeMur(a)) { const { decalage = 0, ...e } = encombrementDHabillage(a, maison); return [{ x: a.x + decalage, ...e }]; }
    return a.type === 'applique' && a.modele !== 'barreaux' && a.modele !== 'fissure' ? [{ x: a.x, demi: a.w / 2, bas: a.y - a.h / 2, haut: a.y + a.h / 2 }] : [];
  });
  for (let etage = 0; etage < maison.floors; etage++) {
    const de = seedStream(hash32('baies', graine, cote, etage)), pied = etage * maison.story, plafond = etage === maison.floors - 1 ? maison.h : pied + maison.story;
    for (const g of grilles) if (g.y >= pied && g.y < plafond) baies.push({ x: g.x, demi: g.w / 2 - 0.15, bas: g.y - g.h / 2 + 0.06, haut: g.y + g.h / 2 - 0.25, etage });
    // Un panneau sur deux ou trois.
    for (let k = Math.floor(2 * de()); k < n; k += 2 + Math.floor(1.7 * de())) {
      const demi = (0.5 + (large - 0.5) * de()) / 2, h = 0.5 + 0.6 * de(), bas = pied + Math.min(0.95 + 0.5 * de(), plafond - pied - h - 0.5);
      const x = longueur / 2 - (k + 0.5) * pas + (large / 2 - demi) * (2 * de() - 1), baie = { x, demi, bas, haut: bas + h, etage };
      if (bas < pied + 0.6 || [...prises, ...baies].some((p) => Math.abs(p.x - x) < p.demi + demi + 0.1 && p.bas < baie.haut + 0.1 && p.haut > bas - 0.25)) continue;
      baies.push(baie);
    }
  }
  return baies;
}
