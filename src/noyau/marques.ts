/**
 * LES MARQUES D'UN ÉTABLISSEMENT (`EtatDeLEtablissement.marques`) : l'état durable qu'un Événement y pose par l'op `marquer`, que
 * sa sorte déclare (`lieux-services.json`, `marques`), et que l'établissement emporte en disparaissant. DSLF 060
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeDonnee, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { cleDeDe, type DemandeDe, type FormuleLiee, type GameOp } from '../engine/ops';
import { etablissementDe } from '../engine/factions';
import { conscienceDe } from '../engine/gages';
import { effectifsEnPlace, marqueDeLaSorte, marqueSansConscience, marquesActives, type MarquePosee } from '../engine/croissances';
import type { MarqueDeSorte } from '../data/schemas/grammaire/etablissement';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { ActivityDef } from '../engine/activities';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { carteAvecLeNoeud, ecrireLaCarte, type PlaceService } from './worldMap';
import { bienDuHeros, type EtatDesConditions } from './bourseFlow';
import { biensDesHeros } from './developpement';
import type { BorneDeLaPeriode } from './entreprises';
import { t } from '../i18n';

type EtatDesMarques = Jeu & Partial<CatalogueDeLaPartie>;

/** Écrit l'établissement `ref` par `f`. */
export function ecrireLEtablissement(get: Get, set: Set, ref: RefDeLieu, f: (service: PlaceService) => PlaceService): void {
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => f(noeud as PlaceService) as typeof noeud));
}

/** Écrit les marques de l'établissement `ref` par `f`, sans celles qui n'ont plus une des marques de leur `tantQue` ; une liste
 *  vide ne s'écrit pas. SEUL écrivain des marques. */
function ecrireLesMarques(get: Get, set: Set, ref: RefDeLieu, f: (marques: readonly MarquePosee[]) => MarquePosee[]): void {
  const s = get();
  ecrireLEtablissement(get, set, ref, ({ marques, ...sans }) => {
    const ecrites = f(marques ?? []);
    const neuves = ecrites.filter((m) => declaree(s, sans, m).tantQue?.some((id) => ecrites.some((x) => x.id === id)) !== false);
    return neuves.length ? { ...sans, marques: neuves } : sans;
  });
}

/** Pose sur l'établissement `ref` la marque de l'op `o`, à neuf quand elle y est déjà sans abréger ce qui en reste, son
 *  compte accru de celui de l'op (`dr` : `sl` ; une formule : `valeurDe`), dans la limite des places de l'établissement
 *  (`effectifsEnPlace`) ; un compte nul ne pose rien. Rend l'entrée du journal qui le dit. DSLF 060 ; Salzenmund 65 l.72 */
export function marquer(get: Get, set: Set, ref: RefDeLieu, o: Extract<GameOp, { op: 'marquer' }>, valeurDe: (f: FormuleLiee) => number, sl: number | undefined): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  if (!service) return [];
  const cat = catalogueDu(get());
  const marque = garanti(marqueDeLaSorte(service.kind.id, o.marque, cat), o.marque, 'marque de la sorte');
  const voulu = o.compte === undefined ? undefined : o.compte === 'dr' ? Math.abs(garanti(sl, o.op, 'DR du Test')) : Math.max(0, valeurDe(o.compte));
  const libres = marque.occupe ? effectifsEnPlace(service, cat).libres : undefined;
  const ajout = libres === undefined ? voulu : Math.min(voulu ?? 1, libres);
  if (ajout === 0) return [];
  const posee = service.marques?.find((m) => m.id === marque.id);
  const compte = ajout === undefined ? undefined : (posee ? posee.compte ?? 1 : 0) + ajout;
  const reste = marque.duree && Math.max(posee?.reste ?? 0, o.reste === undefined ? marque.duree.n : valeurDe(o.reste));
  const neuve: MarquePosee = { id: marque.id, ...(compte === undefined ? {} : { compte }), ...(reste ? { reste } : {}), ...(marque.desLInterludeSuivant ? { attente: true } : {}) };
  ecrireLesMarques(get, set, ref, (marques) => [...marques.filter((m) => m.id !== marque.id), neuve]);
  return [entreeDeDonnee({ category: 'lieuxServices', id: service.kind.id }, { nature: 'marquePosee', marque: dataLabel(affichee(get(), service, marque).label), ...(compte === undefined ? {} : { compte: comptesAffiches(get(), ref).get(affichee(get(), service, marque).id) }) })];
}

/** Le refus de l'op `o` du héros `heroId` : son établissement n'a pas toutes les places que prendrait le compte écrit de la
 *  marque (`occupe`) ; `null` sans établissement, ou pour un compte qui se tire. PUR. Salzenmund 65 l.57-72 */
export function refusDeMarquer(s: EtatDesConditions & Partial<CatalogueDeLaPartie>, o: Extract<GameOp, { op: 'marquer' }>, heroId: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const marque = marqueDeLaSorte(o.sorte.id, o.marque, cat);
  const compte = o.compte ?? 1;
  if (!marque?.occupe || typeof compte !== 'number') return null;
  const ref = bienDuHeros(s, heroId, o.sorte.id);
  const service = ref && etablissementDe(s.worldMap ?? null, ref);
  const libres = service && effectifsEnPlace(service, cat).libres;
  return libres !== undefined && libres < compte ? { motif: 'sansPlace', qui: dataLabel(marque.label) } : null;
}

/** Lève de l'établissement `ref` celles des marques `ids` qu'il porte ; rend les entrées du journal qui le disent. DSLF 060 */
export function leverDeLEtablissement(get: Get, set: Set, ref: RefDeLieu, ids: readonly string[]): EntreeDuJournal[] {
  return retirerDesUnites(get, set, ref, new Map(ids.map((id) => [id, Infinity])));
}

/** Le compte de chaque marque de l'établissement `ref` aux yeux de tous (`affichee`), une marque sans compte en valant une. */
function comptesAffiches(s: EtatDesMarques, ref: RefDeLieu): Map<string, number> {
  const service = etablissementDe(s.worldMap, ref);
  const comptes = new Map<string, number>();
  for (const m of service?.marques ?? []) {
    const { id } = affichee(s, service!, m);
    comptes.set(id, (comptes.get(id) ?? 0) + (m.compte ?? 1));
  }
  return comptes;
}

/** Retire de l'établissement `ref` les unités `pertes` de ses marques, une marque sans compte en valant une : à zéro, la
 *  marque est levée, et avec elle celles qui n'en dépendent que d'elle (`tantQue`) ; rend les entrées du
 *  journal qui le disent aux yeux de tous (`comptesAffiches`). */
function retirerDesUnites(get: Get, set: Set, ref: RefDeLieu, pertes: ReadonlyMap<string, number>): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  if (!service?.marques?.some((m) => (pertes.get(m.id) ?? 0) > 0)) return [];
  const avant = comptesAffiches(get(), ref);
  const resteDe = (m: MarquePosee) => Math.max(0, (m.compte ?? 1) - (pertes.get(m.id) ?? 0));
  ecrireLesMarques(get, set, ref, (marques) => marques.flatMap((m) => (pertes.has(m.id) ? (resteDe(m) ? [{ ...m, compte: resteDe(m) }] : []) : [m])));
  const restent = comptesAffiches(get(), ref);
  return [...avant].flatMap(([id, compte]) => {
    const reste = restent.get(id) ?? 0;
    const perdus = compte - reste;
    return perdus ? [entreeDeDonnee({ category: 'lieuxServices', id: service.kind.id }, { nature: 'marqueLevee', marque: dataLabel(declaree(get(), service, { id }).label), ...(reste ? { perdus, reste } : {}) })] : [];
  });
}

/** Joue l'op `o` sur l'établissement `ref` : lève ses marques, `n` de leurs unités, ou une seule tirée au dé du monde
 *  (`auHasard`), chacune hors celles que sauve son d100 sous `chance` ; ou rend la demande du premier dé manquant de `des`.
 *  DSLF 060 ; Salzenmund 65 l.101, l.105, l.113, l.119-123 */
export function demarquer(
  get: Get, set: Set, ref: RefDeLieu, o: Extract<GameOp, { op: 'demarquer' }>, valeurDe: (f: FormuleLiee) => number, des: ReadonlyMap<string, number> | undefined,
): EntreeDuJournal[] | DemandeDe {
  const service = etablissementDe(get().worldMap, ref);
  if (!service) return [];
  const portees = o.marques.flatMap((id) => (service.marques ?? []).filter((m) => m.id === id));
  if (o.n === undefined && o.chance === undefined && !o.auHasard) return leverDeLEtablissement(get, set, ref, portees.map((m) => m.id));
  const unites = portees.flatMap((m) => Array.from({ length: m.compte ?? 1 }, () => m));
  let visees = o.n === undefined ? unites : unites.slice(0, Math.max(0, valeurDe(o.n)));
  if (o.auHasard && unites.length) {
    const cle = cleDeDe(0, 'unite');
    const tiree = unites.length === 1 ? 1 : des?.get(cle);
    if (tiree === undefined) return { cle, spec: { n: 1, sides: unites.length }, libelle: t('op.demarquer.auHasard.de') };
    visees = [garanti(unites[tiree - 1], String(tiree), 'unité tirée')];
  }
  const pertes = new Map<string, number>();
  for (const [i, m] of visees.entries()) {
    const cle = cleDeDe(i, 'chance');
    const jet = o.chance === undefined ? undefined : des?.get(cle);
    if (o.chance !== undefined && jet === undefined) return { cle, spec: { n: 1, sides: 100 }, libelle: t('op.demarquer.chance.de', { marque: dataLabel(affichee(get(), service, m).label), chance: o.chance }) };
    if (jet === undefined || jet > (o.chance ?? 0)) pertes.set(m.id, (pertes.get(m.id) ?? 0) + 1);
  }
  return retirerDesUnites(get, set, ref, pertes);
}

/** Un employé de la marque `marque` de l'établissement `ref`, sa Conscience professionnelle `rangee` tirée : il s'en va
 *  quand elle le fait absent et qu'aucune marque ne le tient à son poste (`tient`), ou passe sous celle que la sienne lui
 *  destine (`consciences`), sans que le journal le dise ; seul sous une marque sans compte, il la porte (`MarquePosee.conscience`).
 *  AA 09 l.450-471 ; Salzenmund 65 l.72, l.77 */
export function rangerSelonSaConscience(get: Get, set: Set, ref: RefDeLieu, marque: string, rangee: string): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  if (!service) return [];
  const cat = catalogueDu(get());
  const parti = conscienceDe(rangee, cat)?.absent && !marquesActives(service).some((m) => declaree(get(), service, m).tient?.includes(marque));
  const vers = marqueDeLaSorte(service.kind.id, marque, cat)?.consciences?.find((c) => c.rangees.includes(rangee));
  if (parti) return retirerDesUnites(get, set, ref, new Map([[marque, 1]]));
  if (vers) {
    retirerDesUnites(get, set, ref, new Map([[marque, 1]]));
    marquer(get, set, ref, { op: 'marquer', sorte: service.kind, marque: vers.marque, compte: 1 }, Number, undefined);
    return [];
  }
  ecrireLesMarques(get, set, ref, (marques) => marques.map((m) => (m.id === marque && m.compte === undefined ? { ...m, conscience: rangee } : m)));
  return [];
}

/** La déclaration de la marque `m` que porte `service`. */
const declaree = (s: EtatDesMarques, service: Pick<PlaceService, 'kind'>, m: Pick<MarquePosee, 'id'>): MarqueDeSorte =>
  garanti(marqueDeLaSorte(service.kind.id, m.id, catalogueDu(s)), m.id, 'marque de la sorte');

/** La marque `m` de `service` aux yeux de tous (`marqueSansConscience`). */
const affichee = (s: EtatDesMarques, service: Pick<PlaceService, 'kind'>, m: Pick<MarquePosee, 'id'>): MarqueDeSorte =>
  garanti(marqueSansConscience(service.kind.id, m.id, catalogueDu(s)), m.id, 'marque de la sorte');

/** Use d'une unité, à la borne `borne`, les marques agissantes de l'établissement `ref` : à zéro, la marque meurt ; à
 *  l'ouverture d'un interlude (`aventure`), celles qui attendaient agissent. SEULE purge des marques. DSLF 060 */
export function userLesMarquesDe(get: Get, set: Set, ref: RefDeLieu, borne: NonNullable<MarqueDeSorte['duree']>['borne']): void {
  const service = etablissementDe(get().worldMap, ref);
  if (!service?.marques) return;
  ecrireLesMarques(get, set, ref, (marques) => marques.flatMap((m): MarquePosee[] => {
    const { attente, ...agissante } = m;
    if (attente) return [borne === 'aventure' ? agissante : m];
    if (m.reste === undefined || declaree(get(), service, m).duree?.borne !== borne) return [m];
    return m.reste > 1 ? [{ ...m, reste: m.reste - 1 }] : [];
  }));
}

/** Use les marques de tous les biens des héros de cet interlude (`biensDesHeros`) à la borne `borne`. DSLF 060 */
export function userLesMarques(get: Get, set: Set, borne: BorneDeLaPeriode): void {
  for (const { ref } of biensDesHeros(get())) userLesMarquesDe(get, set, ref, borne);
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
    if (marque.leveePar?.some((a) => a === activite)) for (const e of leverDeLEtablissement(get, set, ref, [marque.id])) get().ecrireAuJournal(e);
  }
}
