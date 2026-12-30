import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import type { IdDeCompagnie } from '../designations';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { FaitDuTour } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import { bourseBrass } from '../../engine/bourse';
import { nomDe } from '../../engine/nom';
import { compagnieParId, designeLaCompagnie, effectifDeLaCompagnie, estDUnJoueur, membreParId } from '../compagnies';
import type { EtatDesCompagnies } from '../compagnies';
import { designeLaRoute, designeLeLieu } from '../worldMap';
import { partagerLeGain } from '../bourseFlow';
import { objetsAuMonde } from '../../engine/capabilities';
import { unitesDeLObjet } from '../../engine/items/inventaire';
import { garanti } from '../../lib/garanti';
import type { Cloture } from '../pendings/cloture';
import { catalogueDu } from '../../engine/catalogueDu';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { OuDeLaRencontre, TourDeCampagne, OrdreDeCampagne } from './etat';
import { jouerAuMonde } from './departs';
import { faitMarcher, estUneApproche } from './ordres';

/** Où se tient la rencontre `r`, sans ses camps ni rien d'autre : la rencontre du tour, son rapport (`RapportDeRencontre`). */
export const ouDeLaRencontre = (r: OuDeLaRencontre): OuDeLaRencontre => ('lieu' in r ? { lieu: r.lieu } : { route: r.route });

/** Écrit le fait du tour `fait` au journal du noyau, en entrée de sorte `tour`, et rend son rang (`EtatDeJeu.faitsDuTour`). */
export const journaliser = (get: Get, fait: FaitDuTour): number => get().ecrireAuJournal({ sorte: 'tour', fait });

/** Dit au monde de `get` les objectifs révélés (`objectif-revele`) des faits `faits` d'une partie dérivée, sauf ceux que ses faits du tour portent : la
 *  révélation est à tous, où qu'elle se joue. MyEdO/game#5278 */
export function direLesRevelations(get: Get, faits: readonly FaitDuTour[]): void {
  for (const fait of faits) {
    if (fait.genre === 'objectif-revele' && !get().faitsDuTour.some(({ fait: dit }) => dit.genre === fait.genre && dit.numero === fait.numero && dit.objectif.id === fait.objectif.id && dit.porteur?.id === fait.porteur?.id)) journaliser(get, fait);
  }
}

/** Les ids des membres morts de l'effectif des compagnies de `s` (`effectifDeLaCompagnie`). */
export const mortsDesCompagnies = (s: EtatDesCompagnies): ReadonlySet<string> =>
  new Set(s.compagnies.flatMap((c) => effectifDeLaCompagnie(s, c.id).flatMap((h) => (h.dead ? [h.id] : []))));

/** Un fait `mort` au journal pour chaque membre de l'effectif d'une compagnie mort depuis `avant` (`mortsDesCompagnies`), à
 *  la cause de sa mort (`Combatant.deces`), dans l'ordre des compagnies et de leurs membres : à la rencontre
 *  (`rendreLaRencontre`) comme au temps du tour (`reprendreLeTour`). MyEdO/game#5959 ; MyEdO/game#7129 */
export function journaliserLesMorts(get: Get, avant: ReadonlySet<string>): void {
  const s = get();
  for (const c of s.compagnies) {
    for (const heros of effectifDeLaCompagnie(s, c.id)) {
      if (heros.dead && !avant.has(heros.id)) journaliser(get, { genre: 'mort', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, c.id), heros: { id: heros.id, nom: nomDe(heros) }, ...(heros.deces && { cause: heros.deces.genre }) });
    }
  }
}

/** Joue l'op du monde `deplacerCompagnie` de la compagnie `id` vers `vers` (`null` : sur la route). */
export function deplacer(get: Get, set: Set, id: IdDeCompagnie, vers: RefDeLieu | null): void {
  const ecrite = vers && { lieu: { id: vers.lieu }, ...(vers.etablissement ? { etablissement: { id: vers.etablissement } } : {}) };
  jouerAuMonde(get, set, [{ op: 'deplacerCompagnie', compagnie: { id }, vers: ecrite }]);
}

export const avecLeTour = (set: Set, changer: (tour: TourDeCampagne) => TourDeCampagne): void =>
  set((s: Jeu) => ({ tourDeCampagne: s.tourDeCampagne && changer(s.tourDeCampagne) }));

/** Le fait de l'ordre `ordre` de la compagnie `id` au journal, avec le motif gardé de sa compagnie
 *  (`Compagnie.pilotage.motif`), dont il rend le rang. */
export function journaliserLOrdre(get: Get, id: IdDeCompagnie, ordre: OrdreDeCampagne): number {
  const s = get();
  const motif = compagnieParId(s, id)?.pilotage?.motif;
  return journaliser(get, {
    genre: 'ordre', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), vers: faitMarcher(ordre) ? designeLeLieu(s.worldMap, ordre.verbe === 'deplacer' ? ordre.vers.lieu : ordre.lieu) : null,
    ...(ordre.verbe === 'camper' ? { camp: true as const } : {}),
    ...(ordre.verbe === 'travailler' ? { travail: true as const } : {}),
    ...(ordre.verbe === 'assaillir' ? { assaut: true as const } : {}),
    ...(ordre.verbe === 'embusquer' ? { guet: 'lieu' in ordre ? designeLeLieu(s.worldMap, ordre.lieu) : designeLaRoute(s, ordre.route) } : {}),
    ...(estUneApproche(ordre) && estDUnJoueur(garanti(compagnieParId(s, id), id, 'compagnie qui reçoit l’ordre')) ? { approche: { verbe: ordre.verbe, lieu: designeLeLieu(s.worldMap, ordre.lieu) } } : {}),
    ...(motif ? { but: motif.but, cible: designeLeLieu(s.worldMap, motif.cible.lieu) } : {}),
  });
}

/** Les unités de chaque objet du catalogue que porte le héros `h` (`unitesDeLObjet`), par id de trapping. PUR. */
export const comptesDesObjets = (h: Combatant): Record<string, number> =>
  objetsAuMonde(h).reduce<Record<string, number>>((n, it) => (it.trappingId === undefined ? n : { ...n, [it.trappingId]: (n[it.trappingId] ?? 0) + unitesDeLObjet(it) }), {});

/** Ce que le lieu a rapporté (`rapporterLeLieu`) : fait `rapport` au journal, l'argent et les objets que son porteur a de plus qu'`avant`, puis le partage de l'argent
 *  (`partagerLeGain`). MyEdO/game#7431 */
export function direLeRapport(get: Get, set: Set, { lieu, compagnie, porteur, avant }: Extract<Cloture, { verbe: 'direLeRapport' }>): void {
  const s = get();
  const h = membreParId(s, porteur);
  if (!h) return;
  const objets = Object.entries(comptesDesObjets(h)).flatMap(([id, n]) => {
    const recus = n - (avant.objets[id] ?? 0);
    return recus > 0 ? [{ id, nom: garanti(entreeDe('trappings', id, catalogueDu(s)), id, 'objet rapporté').label, n: recus }] : [];
  });
  journaliser(get, { genre: 'rapport', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), compagnie: designeLaCompagnie(s, compagnie), argent: Math.max(0, bourseBrass(h) - avant.argent), objets });
  get().ecrireAuJournal(partagerLeGain(get, set, porteur, avant.argent), compagnie);
}
