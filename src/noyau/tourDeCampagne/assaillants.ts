/**
 * LES ASSAILLANTS D'UNE ROUTE au tour de campagne : la bande qu'un événement de voyage y lance contre une compagnie en
 * marche (`TrajetDuTour.assaillants`, op `embuscadeDeRoute`), sur pied le temps de leur rencontre. DSLF 113
 */
import { avecLesHommes, type HommeDuLieu } from '../../engine/effectifs';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { EffectifDuLieu } from '../../data/schemas/grammaire/effectif';
import { listeEt } from '../../i18n';
import { flowALaSuite } from '../../engine/flowCore';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Bande } from '../bandeDeRencontre';
import type { IdDeCompagnie } from '../designations';
import type { Get, Set as SetFn } from '../flowTypes';
import { engagerEnFiche } from '../garde';
import { poserLesRencontres } from './deroule';
import type { RencontreDuTour } from './etat';
import { estAssaillante, membresDe } from './rencontre';
import { avecLeTour } from './journal';

/** La compagnie `id` en marche au tour est attaquée par la `bande`, que le pas du temps met sur pied (`poserLesAssaillants`). DSLF 113 */
export const lancerLesAssaillants = (set: SetFn, id: IdDeCompagnie, bande: Bande): void =>
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { ...tour.trajets[id]!, assaillants: [...tour.trajets[id]!.assaillants ?? [], ...bande] } } }));

/** La compagnie `id` en marche joue `flow` une fois ses assaillants battus : vrai s'ils l'attendent. DSLF 114 l.6-75 */
export function garderPourLaVictoireDuTour(get: Get, set: SetFn, id: IdDeCompagnie, flow: Flow): boolean {
  const trajet = get().tourDeCampagne?.trajets[id];
  if (!trajet?.assaillants) return false;
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { ...trajet, victoire: flowALaSuite(trajet.victoire, flow) } } }));
  return true;
}

/** Met sur pied les assaillants de chaque trajet du tour, une compagnie sans lieu ni faction (`Compagnie.garde`), ses hommes en nombre,
 *  ou en fiches sous leurs gabarits (`engagerEnFiche`), et révèle leur rencontre sur sa route, à la minute du tour (`poserLesRencontres`) ; rend vrai s'il y en a. DSLF 113 */
export function poserLesAssaillants(get: Get, set: SetFn): boolean {
  const attaques = Object.entries(get().tourDeCampagne!.trajets).flatMap(([id, tr]) => (tr?.assaillants ? [{ id, route: tr.route, bande: tr.assaillants, victoire: tr.victoire }] : []));
  for (const { id, route, bande, victoire } of attaques) {
    const { catalogue, gameTime } = get();
    const assaillants = get().forgerUnId('compagnie');
    const effectif = bande.filter((b) => !b.gabarits).reduce<EffectifDuLieu>((e, b) => avecLesHommes(e, { poste: 'garnison', id: b.profil as HommeDuLieu['id'] }, b.effectif), {});
    const label = listeEt([...new Set(bande.map((b) => refLabel('creatures', { id: b.profil }, undefined, catalogue)))]);
    set((s) => ({ compagnies: [...s.compagnies, { id: assaillants, label, reserve: [], position: null, richesseVersee: true, garde: true, effectif }] }));
    for (const { profil, effectif: nombre, gabarits } of bande) if (gabarits) for (let i = 0; i < nombre; i++) engagerEnFiche(get, set, assaillants, profil as HommeDuLieu['id'], { gabarits });
    avecLeTour(set, (tour) => {
      const { assaillants: _poses, victoire: _gardee, ...trajet } = tour.trajets[id]!;
      return { ...tour, trajets: { ...tour.trajets, [id]: trajet } };
    });
    poserLesRencontres(get, set, [{ route, minute: gameTime, camps: [[id], [assaillants]], ...(victoire ? { victoire: { compagnie: id, flow: victoire } } : {}) }]);
  }
  return attaques.length > 0;
}

/** Les assaillants de la rencontre `r`, finie, quittent la partie avec leurs possessions. DSLF 113 */
export function retirerLesAssaillants(get: Get, set: SetFn, r: Extract<RencontreDuTour, { camps: unknown }>): void {
  const partis = new Set(get().compagnies.flatMap((c) => (estAssaillante(c) && r.camps.some((camp) => camp.includes(c.id)) ? [c.id] : [])));
  if (!partis.size) return;
  const membres = membresDe(get(), [...partis]);
  set((s) => ({ compagnies: s.compagnies.filter((c) => !partis.has(c.id)), possessions: s.possessions.filter((p) => !membres.has(p.ownerId)) }));
}
