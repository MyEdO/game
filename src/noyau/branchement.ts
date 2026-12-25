/**
 * LE BRANCHEMENT DU JEU (#2889, D7, #4862) — ce qui ferme sur le propriétaire de l'état branché (la partie, le
 * banc) : les hooks `onGainCondition` et `onEtatPsychologique` du moteur, le nommeur du texte du moteur (#4017), le lecteur de faction des Groupes
 * (#5474), le lecteur de l'élan en selle (#6388), l'observateur des jets (#4848), la lecture de leur porteur, la clôture de cascade et les tables du jeu. Un seul propriétaire branché par contexte JS : une seconde pose sans
 * retrait LÈVE. D'autres propriétaires peuvent être ouverts, suspendus : `suspendreLeJeuBranche` débranche celui qui
 * l'est, après qu'il a gardé ce qu'il pose (`Branchement.suspendre`).
 *
 * Le moteur garde son contrat (`engine/conditions.ts`, « Absent ⇒ aucune réaction ») : c'est le noyau
 * qui garantit la pose, ici.
 */
import type { Get, Set } from './flowTypes';
import {
  poserLaReactionPsychologique,
  setConditionGainedHook,
  setWoundsLostHook,
  finDEffet,
  modificateurAuChoix,
  prochainesAttaquesConsommees,
  prochainsConsommes,
  removeActiveEffects,
} from '../engine/conditions';
import type { Applique } from '../engine/faits';
import type { ActiveEffect, Combatant, LigneDeSource } from '../engine/types';
import { poserLeNommeur } from '../engine/nom';
import { poserLeNommeurDeLieu } from '../engine/nomDeLieu';
import { nomDuSujetDeCarte } from './worldMap';
import { poserLeLecteurDeFaction } from '../engine/groups';
import { poserLeLecteurDElanEnSelle } from '../engine/elan';
import { elanEnSelle } from './mount';
import {
  avecSource,
  deModifie,
  poserLaLectureDuPorteur,
  poserLObservateurDesJets,
  poserLaRelanceDUnTiers,
  poserLeModulateurDesJets,
  type JetDeTest,
  type Cible,
  type ModulateurDesJets,
  type OrigineDuJet,
} from '../engine/tests';
import { avantageDuTest } from '../engine/reverseToken';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { bus, EVT } from './bus';
import { chargeDuJet } from './jetsEnVue';
import { nomEnVue } from './visionDuGroupe';
import { factionDuMembre } from './compagnies';
import { relanceDeLIA } from './rollFlowFactory';
import { marquerLeChefDeGuerre, setClotureDeCascade } from './cascade';
import { dispatchCascadeDone } from './combatSlice';
import {
  handleConditionGained,
  jouerLEtatPsychologique,
  handleWoundsLost,
} from './combat/triggeredTest';
import { interrompreParUnePerte } from './combatFlow';
import { apportsDuPorteur, lireLePorteur, porteurDuJet } from './soldeDuJet';
import { engagerLUsage, usageDeLIA } from './usagesDeSeanceDuJet';
import { tenuParUnHumain } from './sieges';
import { estUneDefense, gacherLaVisee } from './visee';
import { poserLesTables, retirerLesTables, type TablesDuJeu } from './tablesPosees';

/** Un propriétaire branché : son état, et ce qui garde et retire les singletons qu'il a posés hors du branchement. */
export interface Branchement {
  get: Get;
  set: Set;
  suspendre: () => void;
}

let branche: Branchement | null = null;

/** Branche le jeu sur son propriétaire `b`, avec ses `tables`. */
export function brancherLeJeu(b: Branchement, tables: TablesDuJeu): void {
  if (branche) throw new Error('[noyau] jeu déjà branché : `debrancherLeJeu` avant une seconde pose');
  branche = b;
  const { get, set } = b;
  poserLesTables(tables);
  setConditionGainedHook((c, name, faits) => handleConditionGained(get, set, c, name, faits));
  poserLaReactionPsychologique((c, type) => jouerLEtatPsychologique(get, set, c, type));
  setWoundsLostHook((c, perdues, types) => {
    interrompreParUnePerte(get, set, c);
    handleWoundsLost(get, set, c, perdues, types);
  });
  poserLeNommeur((id) => nomEnVue(get(), id));
  poserLeNommeurDeLieu((id) => nomDuSujetDeCarte(get().worldMap, id));
  poserLeLecteurDeFaction((c) => factionDuMembre(get(), c));
  poserLeLecteurDElanEnSelle((c) => (c.mountId || c.riderId ? elanEnSelle(get().battle, c, get().catalogue) : undefined));
  poserLObservateurDesJets((jet, r, origine) => {
    if (estUneDefense(jet)) gacherLaVisee(get().battle, porteurDuJet(get(), jet), 'autre', get().catalogue); // CRB 036 l.175
    if (jet.porteur !== null && r.success && !('puissance' in jet.teste)) marquerLeChefDeGuerre(get, set, jet.porteur, jet.teste);
    bus.emit(EVT.TEST_JETE, chargeDuJet(jet, r, origine));
  });
  poserLaLectureDuPorteur((jet, cible) => lireLePorteur(get(), jet, cible));
  poserLeModulateurDesJets((jet, roll, cible, origine) => modulerLeJet(get, set, jet, roll, cible, origine));
  poserLaRelanceDUnTiers((jet) => relanceDeLIA(get, set, jet));
  setClotureDeCascade((done) => dispatchCascadeDone(get, set, done));
}

/** L'Avantage et le Désavantage du porteur d'un jet neuf (`avantageDuTest`), et les sources qu'il y apporte (`apportsDuPorteur`),
 *  lus sur l'état sous son catalogue ; les jetons à usage unique qui ont servi lui sont retirés (`removeActiveEffects`),
 *  leur fin dite au journal. Les sources du porteur restent sur le jet, même à solde nul. Un porteur qu'aucun siège humain
 *  ne tient y engage ses usages de séance (`usageDeLIA`). Un Test forcé sans dé (`forcee`) ne prend que ses effets d'un seul
 *  Test. CRB 024 l.50-54 ; CRB 021 l.514, l.652 */
function avantageDuPorteur(get: Get, set: Set, jet: JetDeTest, lance: number, cible: Cible, { relance, forcee }: OrigineDuJet): ReturnType<ModulateurDesJets> {
  const { teste } = jet;
  if ('puissance' in teste) return undefined;
  if (!relance && jet.porteur !== null) quitterLesEntames(get, set, jet.porteur);
  const s = get();
  const c = porteurDuJet(s, jet);
  if (!c && !cible.sources.length) return undefined;
  if (forcee) {
    if (c) entamer(get, set, c, apportsDuPorteur(s, { ...jet, teste }, c, cible).prochains);
    return undefined;
  }
  const usage = c && usageDeLIA(s, c, jet, cible);
  if (usage) engagerLUsage(get, set, c.id, 'reussite' in usage ? usage.reussite.de : { category: 'talents', id: usage.id });
  const { cible: cibleM, q, dr, echec, prochains, de } = apportsDuPorteur(s, { ...jet, teste }, c, usage && 'levee' in usage ? avecSource(cible, usage.levee) : cible, !!relance);
  if (c && !relance) entamer(get, set, c, prochains);
  if (usage && 'reussite' in usage) return { roll: lance, dr: 0, solde: 0, reussite: usage.reussite.sl };
  const roll = deModifie(lance, de);
  const changee = cibleM === cible ? {} : { cible: cibleM };
  if (echec) return { roll, dr: 0, solde: 0, echec: true, ...changee };
  const m = avantageDuTest(c, q, roll, cibleM, s.catalogue, dr);
  if (!m) return cibleM === cible && roll === lance ? undefined : { roll, dr: 0, solde: 0, ...changee };
  for (const { id, activeEffects } of new Set(m.consommes.map(({ porteur }) => porteur))) {
    const siens = new Set(m.consommes.filter(({ porteur }) => porteur.id === id).map(({ effet }) => (activeEffects ?? []).indexOf(effet)));
    eteindreLesEffets(get, set, id, (porteur) => (porteur.activeEffects ?? []).filter((_, i) => siens.has(i)));
  }
  return { roll: m.roll, dr: m.dr, solde: m.solde, ...changee };
}

/** Retire à `id` les effets que `choisir` désigne parmi les siens, leur fin dite au journal. */
function eteindreLesEffets(get: Get, set: Set, id: string, choisir: (porteur: Combatant) => readonly ActiveEffect[]): void {
  const { catalogue } = get();
  let dit: Applique = [];
  set(ecrireActeur(get(), id, (x) => {
    const porteur = structuredClone(x);
    const retires = new Set(choisir(porteur));
    const portes: Applique = [];
    const echus = removeActiveEffects(porteur, (e) => retires.has(e), portes, catalogue);
    dit = [...echus.map((e) => finDEffet(porteur, e)), ...portes];
    return porteur;
  }));
  get().ecrireAuJournal(dit);
}

/** Le bonus laissé au choix de son porteur (`modificateurAuChoix`) qu'un porteur qu'aucun siège humain ne tient joue au
 *  premier jet de sa portée, son effet éteint. Politique maison. PDTC 27 l.363 */
function bonusDeLIA(get: Get, set: Set, jet: JetDeTest): LigneDeSource | null {
  const s = get();
  const c = porteurDuJet(s, jet);
  const joue = c && !tenuParUnHumain(s, c.id) ? modificateurAuChoix(c, jet, s.catalogue) : null;
  if (c && joue) eteindreLesEffets(get, set, c.id, (porteur) => { const a = modificateurAuChoix(porteur, jet, s.catalogue); return a ? [a.effet] : []; });
  return joue && joue.source;
}

/** Ce que le jet neuf `jet` reçoit de son porteur, bonus de l'IA (`bonusDeLIA`) et sources (`avantageDuPorteur`), puis la fin des
 *  modificateurs d'un seul usage qu'il éteint : ceux de son porteur (`prochainsConsommes`), et ceux de la cible d'une attaque (`prochainesAttaquesConsommees`).
 *  VDM 05 l.435 ; VDM 07 l.439 */
function modulerLeJet(get: Get, set: Set, jet: JetDeTest, roll: number, cible: Cible, origine: OrigineDuJet): ReturnType<ModulateurDesJets> {
  if (origine.relance) return avantageDuPorteur(get, set, jet, roll, cible, origine);
  const joue = origine.forcee ? null : bonusDeLIA(get, set, jet);
  const contre = joue ? avecSource(cible, joue) : cible;
  const duPorteur = avantageDuPorteur(get, set, jet, roll, contre, origine);
  const module = joue ? { roll, dr: 0, solde: 0, cible: contre, ...duPorteur } : duPorteur;
  const s = get();
  const c = porteurDuJet(s, jet);
  if (c && prochainsConsommes(c, jet, s.catalogue).length) eteindreLesEffets(get, set, c.id, (porteur) => prochainsConsommes(porteur, jet, s.catalogue));
  const { attaque } = jet;
  const visee = attaque && porteurParId(s, attaque.contre);
  const eteintes = (porteur: Combatant) => prochainesAttaquesConsommees(porteur, c, attaque!.mode, s.scene?.environment, s.catalogue);
  if (visee && eteintes(visee).length) eteindreLesEffets(get, set, visee.id, eteintes);
  return module;
}

/** Réécrit les effets actifs du porteur `id`, chacun par `f` à son rang. */
const reecrireLesEffets = (get: Get, set: Set, id: string, f: (e: ActiveEffect, i: number) => ActiveEffect[]): void =>
  set(ecrireActeur(get(), id, (x) => ({ ...x, activeEffects: (x.activeEffects ?? []).flatMap(f) })));

/** Au Test neuf du porteur `id`, les effets qu'un Test d'avant a entamés le quittent. VDM 05 l.435, l.486 */
function quitterLesEntames(get: Get, set: Set, id: string): void {
  if (porteurParId(get(), id)?.activeEffects?.some((e) => e.reverseToken?.entame)) reecrireLesEffets(get, set, id, (e) => (e.reverseToken?.entame ? [] : [e]));
}

/** Les effets que le Test du porteur `c` prend, `pris`, s'entament : son DR et ses relances les lisent (`lireLePorteur`).
 *  VDM 05 l.435, l.486 */
function entamer(get: Get, set: Set, c: Combatant, pris: readonly ActiveEffect[]): void {
  const rangs = new Set(pris.map((e) => (c.activeEffects ?? []).indexOf(e)));
  if (pris.length) reecrireLesEffets(get, set, c.id, (e, i) => [rangs.has(i) && e.reverseToken ? { ...e, reverseToken: { ...e.reverseToken, entame: true } } : e]);
}

/** Retire ce que `brancherLeJeu` a posé. */
export function debrancherLeJeu(): void {
  branche = null;
  retirerLesTables();
  setConditionGainedHook(undefined);
  poserLaReactionPsychologique(undefined);
  setWoundsLostHook(undefined);
  poserLeNommeur(undefined);
  poserLeNommeurDeLieu(undefined);
  poserLeLecteurDeFaction(undefined);
  poserLeLecteurDElanEnSelle(undefined);
  poserLObservateurDesJets(undefined);
  poserLaLectureDuPorteur(undefined);
  poserLeModulateurDesJets(undefined);
  poserLaRelanceDUnTiers(undefined);
  setClotureDeCascade(undefined);
}

/** Suspend le propriétaire branché, s'il y en a un : il garde ses singletons (`suspendre`), puis se débranche. */
export function suspendreLeJeuBranche(): void {
  if (!branche) return;
  branche.suspendre();
  debrancherLeJeu();
}

/** Le propriétaire branché, ou `null`. */
export function jeuBranche(): Branchement | null {
  return branche;
}
