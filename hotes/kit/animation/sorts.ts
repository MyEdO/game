/** Le même trait d'essai, domaine par domaine, sur les mêmes figurines de la galerie. MyEdO/game#8159 */
import { PROJECTILES, VISUELS, type NomDeProjectile, type NomDeVisuel } from '../effets';
import { CORPS, type Dessin } from '../encre';
import { mainEnScene, peindreActeur } from './acteur';
import { RECEPTIONS } from './assauts';
import type { Corps } from './corps';
import { jouer } from './postures';
import { AVANT_LE_TIR_MS, enMainAuTir, tir } from './tirs';

interface DomaineDEssai {
  id: string; libelle: string; couleur: string;
  depart: NomDeVisuel; projectile: NomDeProjectile; cloche: number; impact: NomDeVisuel;
}
export interface MagieDEssai { lanceur: string; cible: string; domaines: readonly DomaineDEssai[] }

export const CADRE_DU_SORT = { largeur: 280, hauteur: 148 };
const sol = 122, de = 82, vers = 196, echelle = 1, dureeMs = 380;
const attaque = tir('sort', AVANT_LE_TIR_MS, { x: de, sens: 1, echelle });
const place = (x: number) => ({ x, y: sol, echelle });
/** Même temps de vol sur toutes les cartes pour comparer les effets au curseur. */
export const ARRIVEE_MS = AVANT_LE_TIR_MS + dureeMs;
export function essaiDuSort(d: DomaineDEssai, lanceur: Corps, cible: Corps) {
  const lance = (ms: number) => jouer(lanceur, ms, attaque, { echelle, ...(lanceur.arme ? enMainAuTir('sort', ms - AVANT_LE_TIR_MS) : {}) });
  const a = lance(AVANT_LE_TIR_MS), main = mainEnScene(lanceur, place(a.x), a.allure, 0);
  const encre = { couleur: d.couleur, echelle, graine: 3, sens: 1, sol };
  const depart: Dessin = VISUELS[d.depart](de, sol, { ...encre, vers: main });
  const vol: Dessin = PROJECTILES[d.projectile](main, [vers, sol - CORPS], { ...encre, dureeMs, cloche: d.cloche * (vers - main[0]) });
  const impact: Dessin = VISUELS[d.impact](vers, sol, encre);
  const choc = ARRIVEE_MS + (impact.frappeMs ?? 0);
  return (ctx: CanvasRenderingContext2D, ms: number) => {
    const l = lance(ms), c = jouer(cible, ms - choc, RECEPTIONS.touche, { echelle, versLaGauche: true, objet: 'arme' });
    const jet = ms - AVANT_LE_TIR_MS, touche = ms - ARRIVEE_MS;
    if (ms <= depart.dureeMs) depart.derriere?.(ctx, ms);
    if (touche >= 0 && touche <= impact.dureeMs) impact.derriere?.(ctx, touche);
    peindreActeur(ctx, lanceur, place(l.x), l.allure);
    peindreActeur(ctx, cible, place(vers - c.x), c.allure);
    if (ms <= depart.dureeMs) depart.peindre(ctx, ms);
    if (jet >= 0 && jet < vol.dureeMs) vol.peindre(ctx, jet);
    if (touche >= 0 && touche <= impact.dureeMs) impact.peindre(ctx, touche);
  };
}
