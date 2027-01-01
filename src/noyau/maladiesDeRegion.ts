/**
 * LES MALADIES D'UNE RÉGION (`Region.maladiesALArrivee`, MyEdO/game#7441) : ce que la compagnie qui y arrive éprouve, ce que son
 * départ lève, et la fin sans Test de celle que son porteur n'y subit plus. Lustria 79 l.111, l.126
 */
import { perdreLAccoutumance } from '../engine/disease';
import { exposerALaMaladie } from '../engine/expositionDeMaladie';
import type { Combatant } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { garanti } from '../lib/garanti';
import { ouvrirLesContagions } from './combat/contagionsDeFin';
import { avecLaCompagnie, compagnieDeLaPlace, compagnieParId, estDetention, placeDuPorteur, reserveDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { maladiesALArrivee, ouSeTient, regionDe, type OuSurLaCarte } from './worldMap';

type EtatDuReleve = Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne' | 'travelPlan' | 'worldMap'>;

/** Les maladies éprouvées à l'arrivée où se tient la compagnie `compagnie` (`ouSeTient`) ; `undefined` : on ne sait où elle est, ou
 *  aucune région de la carte n'en fait éprouver. */
function maladiesOuSeTient(s: EtatDuReleve, compagnie: IdDeCompagnie): Id<'maladie'>[] | undefined {
  if (!s.worldMap?.regions?.some((r) => r.maladiesALArrivee?.length)) return undefined;
  const ou = ouSeTient(s, compagnie);
  return ou && maladiesALArrivee(s.worldMap, regionDe(s.worldMap, ou));
}

/** Les compagnies de `s` où celle du groupe garde sa première région vue (`Compagnie.maladiesDeLaRegion`), sans rien éprouver. */
export function retenirLaRegion(s: EtatDuReleve): Compagnie[] {
  const ici = maladiesOuSeTient(s, s.compagnieDuGroupe);
  return ici ? avecLaCompagnie(s.compagnies, s.compagnieDuGroupe, (c) => (c.maladiesDeLaRegion ? c : { ...c, maladiesDeLaRegion: ici })) : s.compagnies;
}

/** Les membres vivants de `c` là où elle se tient : le groupe engagé, et la réserve sans logement ou logée à ce lieu. MyEdO/game#5302 */
const presents = (s: Jeu, c: Compagnie): Combatant[] => [
  ...(c.id === s.compagnieDuGroupe ? s.party : []),
  ...c.reserve.filter((m) => !m.lieu || m.lieu.noeud.lieu === c.position?.lieu).map((m) => m.heros),
].filter((h) => !h.dead);

/** Compare la région où se tient la compagnie `compagnie` à la dernière qu'elle a vue (`Compagnie.maladiesDeLaRegion`) et la retient :
 *  ses présents éprouvent chaque maladie que la nouvelle ajoute (`ouvrirLesContagions`) et perdent l'accoutumance à celles qu'elle n'a
 *  plus ; la première région vue n'éprouve personne. Rien sous une bataille. Lustria 79 l.111, l.126 */
export function eprouverLaRegion(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const s = get();
  const ici = maladiesOuSeTient(s, compagnie);
  if (!ici || s.battle) return;
  const c = garanti(compagnieParId(s, compagnie), compagnie, 'compagnie au monde');
  const avant = c.maladiesDeLaRegion;
  const neuves = avant ? ici.filter((id) => !avant.includes(id)) : [];
  const quittees = avant?.filter((id) => !ici.includes(id)) ?? [];
  if (avant && !neuves.length && !quittees.length) return;
  const ids = presents(s, c).map((h) => h.id);
  const ecrits = neuves.length || quittees.length ? ecrireActeur(s, ids, (h) => {
    const porteur = { ...h };
    perdreLAccoutumance(porteur, quittees, s.catalogue);
    for (const id of neuves) porteur.diseaseExposure = exposerALaMaladie(porteur.diseaseExposure, { op: 'exposeDisease', disease: { id } });
    return porteur;
  }) : s;
  set({ party: ecrits.party, compagnies: avecLaCompagnie(ecrits.compagnies, compagnie, (x) => ({ ...x, maladiesDeLaRegion: ici })) });
  if (neuves.length) ouvrirLesContagions(get, set, ids);
}

/** Où se tient le porteur `id` : sa geôle, son logement, sinon sa compagnie (`ouSeTient`). */
function ouSeTientLePorteur(s: Jeu, id: string): OuSurLaCarte | undefined {
  const place = placeDuPorteur(s, id);
  if (!place) return undefined;
  if (place.ou === 'geole') return s.detenus.filter(estDetention).find((d) => d.heros.id === place.heros.id)?.lieu;
  return reserveDuHeros(s, place.heros.id)?.membre.lieu?.noeud ?? ouSeTient(s, compagnieDeLaPlace(s, place));
}

/** La maladie `maladieId`, qu'une région de la carte fait éprouver, finit-elle sans Test pour le porteur `id` : il se tient hors de
 *  ces régions. Lustria 79 l.126 */
export function finitHorsDeSaRegion(s: Jeu, id: string, maladieId: string): boolean {
  const eprouvee = (maladies: readonly string[] | undefined): boolean => !!maladies?.includes(maladieId);
  if (!s.worldMap?.regions?.some((r) => eprouvee(r.maladiesALArrivee))) return false;
  const ou = ouSeTientLePorteur(s, id);
  return !!ou && !eprouvee(maladiesALArrivee(s.worldMap, regionDe(s.worldMap, ou)));
}
