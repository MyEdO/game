/**
 * LES MARQUES D'UN ÉTABLISSEMENT (`EtatDeLEtablissement.marques`) : l'état durable qu'un Événement y pose par l'op `marquer`, que
 * sa sorte déclare (`lieux-services.json`, `marques`), et que l'établissement emporte en disparaissant. DSLF 060
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeDonnee, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import type { GameOp } from '../engine/ops';
import { etablissementDe } from '../engine/factions';
import { marqueDeLaSorte, marquesActives, type MarquePosee } from '../engine/croissances';
import type { MarqueDeSorte } from '../data/schemas/grammaire/etablissement';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { ActivityDef } from '../engine/activities';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { carteAvecLeNoeud, ecrireLaCarte, type PlaceService } from './worldMap';
import { bienDuHeros } from './bourseFlow';
import { biensDesHeros } from './developpement';
import type { BorneDeLaPeriode } from './entreprises';

type EtatDesMarques = Jeu & Partial<CatalogueDeLaPartie>;

/** Écrit les marques de l'établissement `ref` par `f` ; une liste vide ne s'écrit pas. SEUL écrivain des marques. */
function ecrireLesMarques(get: Get, set: Set, ref: RefDeLieu, f: (marques: readonly MarquePosee[]) => MarquePosee[]): void {
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => {
    const { marques, ...sans } = noeud as PlaceService;
    const neuves = f(marques ?? []);
    return (neuves.length ? { ...sans, marques: neuves } : sans) as typeof noeud;
  }));
}

/** Pose sur l'établissement `ref` la marque de l'op `o`, à neuf quand elle y est déjà, son compte accru de celui de l'op
 *  (`dr` : `sl`) ; un compte nul ne pose rien. Rend l'entrée du journal qui le dit. DSLF 060 */
export function marquer(get: Get, set: Set, ref: RefDeLieu, o: Extract<GameOp, { op: 'marquer' }>, sl: number | undefined): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  if (!service) return [];
  const marque = garanti(marqueDeLaSorte(service.kind.id, o.marque, catalogueDu(get())), o.marque, 'marque de la sorte');
  const ajout = o.compte === 'dr' ? Math.abs(garanti(sl, o.op, 'DR du Test')) : o.compte;
  if (ajout === 0) return [];
  const compte = ajout === undefined ? undefined : ((service.marques ?? []).find((m) => m.id === marque.id)?.compte ?? 0) + ajout;
  const posee: MarquePosee = {
    id: marque.id, ...(compte === undefined ? {} : { compte }), ...(marque.duree ? { reste: marque.duree.n } : {}), ...(marque.desLInterludeSuivant ? { attente: true } : {}),
  };
  ecrireLesMarques(get, set, ref, (marques) => [...marques.filter((m) => m.id !== marque.id), posee]);
  return [entreeDeDonnee({ category: 'lieuxServices', id: service.kind.id }, { nature: 'marquePosee', marque: dataLabel(marque.label), ...(compte === undefined ? {} : { compte }) })];
}

/** Lève de l'établissement `ref` celles des marques `ids` qu'il porte ; rend les entrées du journal qui le disent. DSLF 060 */
export function demarquer(get: Get, set: Set, ref: RefDeLieu, ids: readonly string[]): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  const levees = (service?.marques ?? []).filter((m) => ids.includes(m.id));
  if (!service || !levees.length) return [];
  ecrireLesMarques(get, set, ref, (marques) => marques.filter((m) => !ids.includes(m.id)));
  return levees.map((m) => entreeDeDonnee({ category: 'lieuxServices', id: service.kind.id }, { nature: 'marqueLevee', marque: dataLabel(declaree(get(), service, m).label) }));
}

/** La déclaration de la marque `m` que porte `service`. */
const declaree = (s: EtatDesMarques, service: Pick<PlaceService, 'kind'>, m: Pick<MarquePosee, 'id'>): MarqueDeSorte =>
  garanti(marqueDeLaSorte(service.kind.id, m.id, catalogueDu(s)), m.id, 'marque de la sorte');

/** Use d'une unité, à la borne `borne`, les marques agissantes des biens des héros de cet interlude (`biensDesHeros`) : à
 *  zéro, la marque meurt ; à l'ouverture d'un interlude (`aventure`), celles qui attendaient agissent. SEULE purge des
 *  marques. DSLF 060 */
export function userLesMarques(get: Get, set: Set, borne: BorneDeLaPeriode): void {
  for (const { ref, service } of biensDesHeros(get())) {
    if (!service.marques) continue;
    ecrireLesMarques(get, set, ref, (marques) => marques.flatMap((m): MarquePosee[] => {
      const { attente, ...agissante } = m;
      if (attente) return [borne === 'aventure' ? agissante : m];
      if (m.reste === undefined || declaree(get(), service, m).duree?.borne !== borne) return [m];
      return m.reste > 1 ? [{ ...m, reste: m.reste - 1 }] : [];
    }));
  }
}

/** Les biens que le héros `heroId` tient dans la ville du groupe, un par sorte à marques, et leurs marques agissantes. */
const marquesEnVille = (s: EtatDesMarques, heroId: string): { ref: RefDeLieu; marque: MarqueDeSorte }[] =>
  biensDesHeros(s).filter((b) => b.heroId === heroId).flatMap(({ ref, service }) => {
    const bien = service.marques && bienDuHeros(s, heroId, service.kind.id);
    return bien?.lieu === ref.lieu && bien.etablissement === ref.etablissement ? marquesActives(service).map((m) => ({ ref, marque: declaree(s, service, m) })) : [];
  });

/** Le refus de l'Activité `activite` au héros `heroId` par une marque de son bien dans la ville du groupe (`interdit`) ;
 *  `null` : aucune ne l'interdit. PUR. DSLF 060 */
export function refusDeLaMarque(s: EtatDesMarques, heroId: string, activite: ActivityDef['id']): RaisonDuRefus | null {
  const interdite = marquesEnVille(s, heroId).find(({ marque }) => marque.interdit?.some((a) => a === activite));
  return interdite ? { motif: 'marqueQuiInterdit', marque: dataLabel(interdite.marque.label) } : null;
}

/** Lève les marques des biens du héros `heroId` dans la ville du groupe que lève l'Activité `activite` qu'il prend
 *  (`leveePar`). DSLF 060 l.7 */
export function leverLesMarques(get: Get, set: Set, heroId: string, activite: ActivityDef['id']): void {
  for (const { ref, marque } of marquesEnVille(get(), heroId)) {
    if (marque.leveePar?.some((a) => a === activite)) for (const e of demarquer(get, set, ref, [marque.id])) get().ecrireAuJournal(e);
  }
}
