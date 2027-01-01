/**
 * LES MARQUES D'UN ÉTABLISSEMENT (`EtatDeLEtablissement.marques`) : l'état durable et les gens (`MarqueDeSorte.poste`) que
 * l'op `marquer` y pose, que sa sorte déclare (`lieux-services.json`, `marques`), et que l'établissement emporte en
 * disparaissant. DSLF 060 ; ADE3 06 l.42
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import type { FormuleLiee } from '../engine/ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { etablissementDe } from '../engine/factions';
import { conscienceDe } from '../engine/gages';
import { compteDeLaMarque, effectifsEnPlace, estALOeuvre, marqueDeLaSorte, marquesActives, tenuALOeuvre, type MarquePosee } from '../engine/croissances';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { MarqueDeSorte } from '../data/schemas/grammaire/etablissement';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { ActivityDef } from '../engine/equipageDEtape';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { carteAvecLeNoeud, ecrireLaCarte, type PlaceService } from './worldMap';
import { bienDuHeros, type EtatDesConditions } from './bourseFlow';
import { subirUnConge } from './conscience';
import { biensDesHeros } from './developpement';
import { etablissementsDEntreprise } from './entreprises';
import type { BorneDeLaPeriode } from './entreprises';
import { t } from '../i18n';

type EtatDesMarques = Jeu & Partial<CatalogueDeLaPartie>;

/** Écrit l'établissement `ref` par `f`. */
export function ecrireLEtablissement(get: Get, set: Set, ref: RefDeLieu, f: (service: PlaceService) => PlaceService): void {
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => f(noeud as PlaceService) as typeof noeud));
}

/** Les marques `marques`, celles que seul leur compte distingue réunies en une. PUR. */
const sansSonCompte = ({ compte: _, ...m }: MarquePosee): Omit<MarquePosee, 'compte'> => m;
function reunies(marques: readonly MarquePosee[]): MarquePosee[] {
  const sorties: MarquePosee[] = [];
  for (const m of marques) {
    const i = sorties.findIndex((x) => memeJsonCanonique(sansSonCompte(x), sansSonCompte(m)));
    if (i < 0) sorties.push(m);
    else sorties[i] = { ...sorties[i], compte: (sorties[i].compte ?? 1) + (m.compte ?? 1) };
  }
  return sorties;
}

/** Écrit les marques de l'établissement `ref` par `f`, réunies (`reunies`), sans les gens que leur Conscience professionnelle
 *  fait absents et qu'aucun poste ne tient (`tenuALOeuvre`), ni celles qui n'ont plus une des marques de leur `tantQue` ; une
 *  liste vide ne s'écrit pas. SEUL écrivain des marques. AA 74 l.201 ; Salzenmund 65 l.77 */
export function ecrireLesMarques(get: Get, set: Set, ref: RefDeLieu, f: (marques: readonly MarquePosee[]) => MarquePosee[]): void {
  const s = get();
  const cat = catalogueDu(s);
  ecrireLEtablissement(get, set, ref, ({ marques, ...sans }) => {
    const ecrites = reunies(f(marques ?? []));
    const presentes = ecrites.filter((m) => !conscienceDe(m.conscience, cat)?.absent || tenuALOeuvre({ kind: sans.kind, marques: ecrites }, m.id, cat));
    const neuves = presentes.filter((m) => declaree(s, sans, m).tantQue?.some((id) => presentes.some((x) => x.id === id)) !== false);
    return neuves.length ? { ...sans, marques: neuves } : sans;
  });
}

/** Les entrées du journal des unités que l'établissement `ref` a perdues depuis l'état `avant`, une par marque. */
export function pertesDepuis(get: Get, ref: RefDeLieu, avant: PlaceService): EntreeDuJournal[] {
  const restent = etablissementDe(get().worldMap, ref)?.marques ?? [];
  return [...new Set((avant.marques ?? []).map((m) => m.id))].flatMap((id) => {
    const reste = compteDeLaMarque(restent, id);
    const perdus = compteDeLaMarque(avant.marques ?? [], id) - reste;
    return perdus > 0 ? [entreeDeDonnee({ category: 'lieuxServices', id: avant.kind.id }, { nature: 'marqueLevee', marque: dataLabel(declaree(get(), avant, { id }).label), ...(reste ? { perdus, reste } : {}) })] : [];
  });
}

/** Pose sur l'établissement `ref` la marque de l'op `o`, ou celle du premier poste de sa sorte, à neuf quand elle y est déjà
 *  sans abréger ce qui en reste, son compte accru de celui de l'op (`dr` : `sl` ; une formule : `valeurDe`), les engagés d'un
 *  poste comptés sans Conscience professionnelle jusqu'à son tirage, attendus à l'interlude suivant sous `attente` et recrues sous `recrue`, dans la limite des places de l'établissement
 *  (`effectifsEnPlace`) ; un compte nul ne pose rien. Rend l'entrée du journal qui le dit. DSLF 060 ; Salzenmund 65 l.72 ;
 *  ADE3 09 l.75 */
export function marquer(get: Get, set: Set, ref: RefDeLieu, o: Pick<Extract<GameOp, { op: 'marquer' }>, 'marque' | 'compte' | 'reste'> & Pick<MarquePosee, 'attente' | 'recrue'>, valeurDe: (f: FormuleLiee) => number, sl: number | undefined): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  if (!service) return [];
  const cat = catalogueDu(get());
  const marque = o.marque === undefined ? entreeDe('lieuxServices', service.kind.id, cat)?.marques?.find((m) => m.poste) : garanti(marqueDeLaSorte(service.kind.id, o.marque, cat), o.marque, 'marque de la sorte');
  if (!marque) return [];
  const voulu = o.compte === undefined ? undefined : o.compte === 'dr' ? Math.abs(garanti(sl, 'marquer', 'DR du Test')) : Math.max(0, valeurDe(o.compte));
  const libres = marque.occupe ? effectifsEnPlace(service, cat).libres : undefined;
  const ajout = libres === undefined ? voulu : Math.min(voulu ?? 1, libres);
  if (ajout === 0) return [];
  if (marque.poste) ecrireLesMarques(get, set, ref, (marques) => [...marques, { id: marque.id, ...(ajout === undefined ? {} : { compte: ajout }), ...(o.attente ? { attente: true } : {}), ...(o.recrue ? { recrue: true } : {}) }]);
  else {
    const posee = service.marques?.find((m) => m.id === marque.id);
    const compte = ajout === undefined ? undefined : (posee ? posee.compte ?? 1 : 0) + ajout;
    const reste = marque.duration && Math.max(posee?.reste ?? 0, o.reste === undefined ? marque.duration.n : valeurDe(o.reste));
    const neuve: MarquePosee = { id: marque.id, ...(compte === undefined ? {} : { compte }), ...(reste ? { reste } : {}), ...(marque.desLInterludeSuivant ? { attente: true } : {}) };
    ecrireLesMarques(get, set, ref, (marques) => [...marques.filter((m) => m.id !== marque.id), neuve]);
  }
  const portees = (etablissementDe(get().worldMap, ref)?.marques ?? []).filter((m) => m.id === marque.id);
  const seule = portees.length === 1 && portees[0].compte === undefined;
  return [entreeDeDonnee({ category: 'lieuxServices', id: service.kind.id }, { nature: 'marquePosee', marque: dataLabel(marque.label), ...(seule ? {} : { compte: compteDeLaMarque(portees, marque.id) }) })];
}

/** Le refus de l'op `o` du héros `heroId` : son établissement n'a pas toutes les places que prendrait le compte écrit de la
 *  marque (`occupe`) ; `null` sans établissement, ou pour un compte qui se tire. PUR. Salzenmund 65 l.57-72 */
export function refusDeMarquer(s: EtatDesConditions & Partial<CatalogueDeLaPartie>, o: Extract<GameOp, { op: 'marquer' }>, heroId: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (!o.sorte || o.marque === undefined) return null;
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
  const avant = etablissementDe(get().worldMap, ref);
  if (!avant?.marques?.some((m) => ids.includes(m.id))) return [];
  ecrireLesMarques(get, set, ref, (marques) => marques.filter((m) => !ids.includes(m.id)));
  return pertesDepuis(get, ref, avant);
}

/** Retire de l'établissement `ref` les unités `pertes` de ses marques, une marque sans compte en valant une : à zéro, elle est
 *  levée, et avec elle celles qui n'en dépendent que d'elle (`tantQue`) ; congédiés par les héros `renvoyesPar`, chacun leur
 *  vaut ce que sa Conscience professionnelle y attache (`subirUnConge`) ; `absents`, ils restent, en attente de l'interlude
 *  suivant. Rend les entrées du journal qui le disent. AA 74 l.198 ; ADE3 09 l.27 */
function retirerDesUnites(get: Get, set: Set, ref: RefDeLieu, pertes: ReadonlyMap<MarquePosee, number>, { renvoyesPar = [], absents }: { renvoyesPar?: readonly string[]; absents?: true } = {}): EntreeDuJournal[] {
  const avant = etablissementDe(get().worldMap, ref);
  if (!avant || !pertes.size) return [];
  ecrireLesMarques(get, set, ref, (marques) => marques.flatMap((m) => {
    const perdues = Math.min(m.compte ?? 1, pertes.get(m) ?? 0);
    const reste = (m.compte ?? 1) - perdues;
    return perdues === 0 ? [m] : [...(reste ? [{ ...m, compte: reste }] : []), ...(absents ? [{ ...m, compte: perdues, attente: true as const }] : [])];
  }));
  if (absents) return [...pertes].map(([m, n]) => entreeDeDonnee({ category: 'lieuxServices', id: avant.kind.id }, { nature: 'gensAbsents', marque: dataLabel(declaree(get(), avant, m).label), n }));
  const lignes = pertesDepuis(get, ref, avant);
  for (const heros of renvoyesPar) for (const [m, n] of pertes) for (let i = 0; i < n; i++) subirUnConge(get, set, heros, m.conscience, dataLabel(declaree(get(), avant, m).label));
  return lignes;
}

/** Les héros `par` congédient de l'établissement `ref` les `n` derniers engagés du poste `poste` ; rend les entrées du journal
 *  qui le disent. ADE3 09 l.11 */
export function congedier(get: Get, set: Set, ref: RefDeLieu, poste: string, n: number, par: readonly string[]): EntreeDuJournal[] {
  const pertes = new Map<MarquePosee, number>();
  let reste = n;
  for (const m of [...etablissementDe(get().worldMap, ref)?.marques ?? []].reverse()) {
    if (m.id !== poste || reste <= 0) continue;
    pertes.set(m, Math.min(reste, m.compte ?? 1));
    reste -= m.compte ?? 1;
  }
  return retirerDesUnites(get, set, ref, pertes, { renvoyesPar: par });
}

/** Un des gens `m` de l'établissement `ref` s'absente jusqu'à l'interlude suivant ; rend les entrées du journal qui le
 *  disent. ADE3 09 l.27 */
export const eloignerUnHomme = (get: Get, set: Set, ref: RefDeLieu, m: MarquePosee): EntreeDuJournal[] => retirerDesUnites(get, set, ref, new Map([[m, 1]]), { absents: true });

/** Un homme du poste `poste` de l'établissement `ref` est mort ; rend les entrées du journal qui le disent. DSLF 060 l.49 */
export function perdreUnHomme(get: Get, set: Set, ref: RefDeLieu, poste: string): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  const homme = service && marquesActives(service).find((m) => m.id === poste);
  return homme ? retirerDesUnites(get, set, ref, new Map([[homme, 1]])) : [];
}

/** Les recrues du poste `poste` de l'établissement `ref`, l'appel passé, répondront au suivant. DSLF 060 l.49 */
export function aguerrirLesRecrues(get: Get, set: Set, ref: RefDeLieu, poste: string): void {
  if (etablissementDe(get().worldMap, ref)?.marques?.some((m) => m.id === poste && m.recrue)) {
    ecrireLesMarques(get, set, ref, (marques) => marques.map(({ recrue, ...m }) => (recrue && m.id !== poste ? { ...m, recrue } : m)));
  }
}

/** Joue l'op `o` du héros `heroId` sur l'établissement `ref` : lève ses marques, ou les gens de tous ses postes, `n` de leurs
 *  unités, ou une seule tirée au dé du monde (`auHasard`), chacune hors celles que sauve son d100 sous `chance` ; ou rend la
 *  demande du premier dé manquant de `des`. DSLF 060 ; Salzenmund 65 l.101, l.105, l.113, l.119-123 ; ADE3 09 l.27, l.59 */
export function demarquer(
  get: Get, set: Set, ref: RefDeLieu, o: Extract<GameOp, { op: 'demarquer' }>, heroId: string, valeurDe: (f: FormuleLiee) => number, des: ReadonlyMap<string, number> | undefined,
): EntreeDuJournal[] | DemandeDe {
  const service = etablissementDe(get().worldMap, ref);
  if (!service) return [];
  const cat = catalogueDu(get());
  const marques = service.marques ?? [];
  const portees = (o.marques ? o.marques.flatMap((id) => marques.filter((m) => m.id === id)) : marques.filter((m) => declaree(get(), service, m).poste))
    .filter((m) => !o.oisifs || !estALOeuvre(service, m, cat));
  const unites = portees.flatMap((m) => Array.from({ length: m.compte ?? 1 }, () => m));
  let visees = o.n === undefined ? unites : unites.slice(0, Math.max(0, valeurDe(o.n)));
  if (o.auHasard && unites.length) {
    const cle = cleDeDe(0, 'unite');
    const tiree = unites.length === 1 ? 1 : des?.get(cle);
    if (tiree === undefined) return { cle, spec: { n: 1, sides: unites.length }, libelle: t('op.demarquer.auHasard.de') };
    visees = [garanti(unites[tiree - 1], String(tiree), 'unité tirée')];
  }
  const pertes = new Map<MarquePosee, number>();
  for (const [i, m] of visees.entries()) {
    const cle = cleDeDe(i, 'chance');
    const jet = o.chance === undefined ? undefined : des?.get(cle);
    if (o.chance !== undefined && jet === undefined) return { cle, spec: { n: 1, sides: 100 }, libelle: t('op.demarquer.chance.de', { marque: dataLabel(declaree(get(), service, m).label), chance: o.chance }) };
    if (jet === undefined || jet > (o.chance ?? 0)) pertes.set(m, (pertes.get(m) ?? 0) + 1);
  }
  return retirerDesUnites(get, set, ref, pertes, o.renvoi ? { renvoyesPar: [heroId] } : {});
}

/** La déclaration de la marque `m` que porte `service`. */
const declaree = (s: EtatDesMarques, service: Pick<PlaceService, 'kind'>, m: Pick<MarquePosee, 'id'>): MarqueDeSorte =>
  garanti(marqueDeLaSorte(service.kind.id, m.id, catalogueDu(s)), m.id, 'marque de la sorte');

/** Use d'une unité, à la borne `borne`, les marques agissantes de l'établissement `ref` : à zéro, la marque meurt ; à
 *  l'ouverture d'un interlude (`aventure`), celles qui attendaient agissent ; à sa clôture, l'ordre donné à ses gens s'oublie.
 *  SEULE purge des marques. DSLF 060 ; ADE3 09 l.27 ; AA 74 l.203 */
export function userLesMarquesDe(get: Get, set: Set, ref: RefDeLieu, borne: NonNullable<MarqueDeSorte['duration']>['borne']): void {
  const service = etablissementDe(get().worldMap, ref);
  if (borne === 'cloture' && service?.ordre) ecrireLEtablissement(get, set, ref, ({ ordre: _, ...sans }) => sans);
  if (!service?.marques) return;
  ecrireLesMarques(get, set, ref, (marques) => marques.flatMap((m): MarquePosee[] => {
    const { attente, ...agissante } = m;
    if (attente) return [borne === 'aventure' ? agissante : m];
    if (m.reste === undefined || declaree(get(), service, m).duration?.borne !== borne) return [m];
    return m.reste > 1 ? [{ ...m, reste: m.reste - 1 }] : [];
  }));
}

/** Use les marques de tous les biens des héros de cet interlude (`biensDesHeros`) et des Entreprises à la borne `borne`.
 *  DSLF 060 ; ADE3 09 l.27 */
export function userLesMarques(get: Get, set: Set, borne: BorneDeLaPeriode): void {
  for (const ref of [...biensDesHeros(get()).map((b) => b.ref), ...etablissementsDEntreprise(get())]) userLesMarquesDe(get, set, ref, borne);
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
