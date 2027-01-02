/** La réparation d'un bateau pendant ses Étapes : qui s'y met d'office, et l'Étape que coûte une avarie qui l'arrête. Lustria 83 l.96, l.139 ;
 *  MyEdO/game#6516 */
import type { ActivityDef } from '../engine/equipageDEtape';
import { activitesDeVoyage, cibleAtteinte, meilleureActivite } from '../engine/postesDEtape';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { bateauArrete, bateauDeLaCompagnie, bricolerLeBateau } from './bateauDuVoyage';
import type { VoyageursDuTrajet } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { changerLesEtapes, trajetDEtape } from './voyageursDuTrajet';
import { profilDeVoyageDeLaRoute } from './worldMap';

/** Qui, des `heros`, répare d'office le bateau de leur compagnie à cette Étape, et par quelle Activité offerte (`ActivityDef.repare`) : ses avaries, ou
 *  sa coque à la moitié de ses Blessures ou moins, chacune par celui qui la réussit le mieux (`meilleureActivite`). Valeur maison MyEdO/game#6516.
 *  PUR. Lustria 83 l.68, l.96 */
export function reparateurs(s: Jeu, voyageurs: VoyageursDuTrajet, heros: readonly Combatant[], activites: readonly ActivityDef[], cat: Catalogue): Map<string, string> {
  const bateau = bateauDeLaCompagnie(s, voyageurs === 'groupe' ? s.compagnieDuGroupe : voyageurs.compagnie);
  const pris = new Map<string, string>();
  for (const def of activites.filter((a) => a.repare === 'avaries' || (a.repare === 'coque' && bateau?.wounds && bateau.wounds.current * 2 <= bateau.wounds.max))) {
    const [meilleur] = heros.flatMap((h) => {
      const m = pris.has(h.id) ? null : meilleureActivite(h, [def], cat);
      return m ? [{ id: h.id, cible: cibleAtteinte(h, def, cat) }] : [];
    }).filter(({ cible }) => cible > 0).sort((a, b) => b.cible - a.cible);
    if (meilleur) pris.set(meilleur.id, def.id);
  }
  return pris;
}

/** À l'ouverture d'une Étape, le bateau de la compagnie qu'une avarie arrête (`bateauArrete`) la lui fait perdre : une Étape de plus, que l'un des siens
 *  passe à réparer (`reparateurs`) ; sans personne qui le sache, ou l'Étape d'avant passée à le réparer en vain, ils le bricolent (`bricolerLeBateau`),
 *  valeur maison. Lustria 83 l.139 */
export function perdreLEtapeDuBateauArrete(get: Get, set: Set, voyageurs: Exclude<VoyageursDuTrajet, 'groupe'>, heros: readonly Combatant[]): void {
  const { catalogue: cat } = get();
  const bateau = bateauDeLaCompagnie(get(), voyageurs.compagnie);
  if (!bateau || !bateauArrete(bateau, cat)) return;
  changerLesEtapes(set, voyageurs, 1);
  const plan = garanti(trajetDEtape(get(), voyageurs), voyageurs.compagnie, 'trajet de la compagnie');
  const offertes = activitesDeVoyage([profilDeVoyageDeLaRoute(get().worldMap, plan.routeId, cat)], cat, undefined, ['avaries']);
  const enVain = plan.stage?.results.some(({ activityId }) => offertes.some((a) => a.id === activityId && a.repare === 'avaries'));
  if (enVain || !reparateurs(get(), voyageurs, heros, offertes, cat).size) bricolerLeBateau(set, bateau.uid, cat);
}
