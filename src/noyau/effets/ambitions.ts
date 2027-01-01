import type { OpDeFamille } from '../../engine/famillesDOps';
import { garanti } from '../../lib/garanti';
import type { Get, Set as SetFn } from '../flowTypes';
import { ambitionsDeLaPartie } from '../monde/resolveursDuNarratif';
import { sorteDe, ambitionsDuPorteur } from '../partyFlow';
import { solderLesObjectifs } from './effets';
import { porteurDeLaSorte, placeAAccorder } from './objectifs';
import { memeCleDObjectif, type PorteurDObjectif } from '../etatDeBataille';

/** Solde en échec les étapes en cours de l'Ambition `ambitionId`, au porteur qu'en fait sa sorte pour le héros `heroId`
 *  (`porteurDeLaSorte`) ; `false` s'il n'en a aucune en cours. ADE II 33 l.7 */
export function perdreLAmbition(get: Get, set: SetFn, ambitionId: string, heroId: string): boolean {
  const s = get();
  const ambition = garanti(ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).get(ambitionId), ambitionId, 'Ambition de la partie');
  const porteur = porteurDeLaSorte(s, sorteDe(ambition, s), heroId);
  const enCours = s.objectives.filter((o) => ambition.etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur })));
  solderLesObjectifs(get, set, enCours, true);
  return enCours.length > 0;
}

/** Joue l'op d'Ambition `o` sur les héros `heros` : une place par porteur distinct, la plus ancienne accomplie de chacun, ou celles d'une sorte perdues. */
export function jouerLOpDesAmbitions(get: Get, set: SetFn, o: OpDeFamille<'ambitions'>, heros: readonly string[]): [] {
  if (o.op === 'accomplirUneAmbition') heros.forEach((id) => accomplirLaPlusAncienne(get, set, o.sortes, id, !!o.partout));
  else if (o.op === 'abandonnerLAmbition') heros.forEach((id) => abandonnerLaSorte(get, set, o.sorte.id, id));
  else {
    const places = heros.flatMap((id) => placeAAccorder(get(), o.sortes, id) ?? []);
    const memePorteur = (a: PorteurDObjectif | undefined, b: PorteurDObjectif | undefined) => memeCleDObjectif({ id: '', porteur: a }, { id: '', porteur: b });
    set((s) => ({ placesDAmbition: [...s.placesDAmbition, ...places.filter((x, i) => places.findIndex((y) => memePorteur(x.porteur, y.porteur)) === i)] }));
  }
  return [];
}

/** Perd chaque Ambition en cours du héros `heroId` qu'il porte sous la sorte `sorteId` (Effet `ambitionLost`). HEPG 17 l.46 */
function abandonnerLaSorte(get: Get, set: SetFn, sorteId: string, heroId: string): void {
  for (const { ambition } of ambitionsDuPorteur(get(), { heros: heroId }).filter(({ sorte, enPile }) => sorte.id === sorteId && enPile.length > 0)) perdreLAmbition(get, set, ambition.id, heroId);
}

/** Accomplit la plus ancienne Ambition en cours du héros `heroId` parmi les sortes `sortes` : ses étapes en cours se soldent,
 *  atteintes ; `partout`, chez tous ceux qui la portent. LSS 41 l.105, l.133 */
function accomplirLaPlusAncienne(get: Get, set: SetFn, sortes: readonly string[], heroId: string, partout: boolean): void {
  const s = get();
  const siennes = [...ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).values()].map((ambition) => ({ ambition, porteur: porteurDeLaSorte(s, sorteDe(ambition, s), heroId) }))
    .filter(({ ambition, porteur }) => sortes.includes(sorteDe(ambition, s, porteur).id));
  const ancienne = s.objectives.flatMap((o) => siennes.find(({ ambition, porteur }) => ambition.etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur }))) ?? [])[0];
  if (!ancienne) return;
  solderLesObjectifs(get, set, s.objectives.filter((o) => ancienne.ambition.etapes.some((e) => (partout ? o.id === e.id : memeCleDObjectif(o, { id: e.id, porteur: ancienne.porteur })))));
}
