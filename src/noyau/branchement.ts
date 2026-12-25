/**
 * LE BRANCHEMENT DU JEU (#2889, D7, #4862) — ce qui ferme sur le propriétaire de l'état branché (la partie, le
 * banc) : le hook `onGainCondition` du moteur, le nommeur du texte du moteur (#4017), le lecteur de faction des Groupes
 * (#5474), le lecteur de l'élan en selle (#6388), l'observateur des jets (#4848), la lecture de leur porteur, la clôture de cascade et les tables du jeu. Un seul propriétaire branché par contexte JS : une seconde pose sans
 * retrait LÈVE. D'autres propriétaires peuvent être ouverts, suspendus : `suspendreLeJeuBranche` débranche celui qui
 * l'est, après qu'il a gardé ce qu'il pose (`Branchement.suspendre`).
 *
 * Le moteur garde son contrat (`engine/conditions.ts`, « Absent ⇒ aucune réaction ») : c'est le noyau
 * qui garantit la pose, ici.
 */
import type { Get, Set } from './flowTypes';
import { setConditionGainedHook, setWoundsLostHook, finDEffet, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { prochainTestDOffice } from '../engine/issueDeSeance';
import type { ActiveEffect } from '../engine/types';
import { poserLeNommeur } from '../engine/nom';
import { poserLeNommeurDeLieu } from '../engine/nomDeLieu';
import { nomDuSujetDeCarte } from './worldMap';
import { poserLeLecteurDeFaction } from '../engine/groups';
import { poserLeLecteurDElanEnSelle } from '../engine/elan';
import { elanEnSelle } from './mount';
import {
  avecSource,
  poserLaLectureDuPorteur,
  poserLObservateurDesJets,
  poserLeModulateurDesJets,
  type JetDeTest,
  type Cible,
  type ModulateurDesJets,
  isDoubleRoll,
} from '../engine/tests';
import { avantageDuTest } from '../engine/reverseToken';
import { ecrireActeur } from './monde/combatants';
import { bus, EVT } from './bus';
import { chargeDuJet } from './jetsEnVue';
import { nomEnVue } from './visionDuGroupe';
import { factionDuMembre } from './compagnies';
import { marquerLeChefDeGuerre, setClotureDeCascade } from './cascade';
import { dispatchCascadeDone } from './combatSlice';
import { handleConditionGained, handleWoundsLost } from './combat/triggeredTest';
import { interrompreParUnePerte } from './combatFlow';
import { rateSurDouble } from '../engine/magic';
import { apportsDuPorteur, lireLePorteur, porteurDuJet } from './soldeDuJet';
import { engagerLUsage, usageDeLIA } from './usagesDeSeanceDuJet';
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
  setWoundsLostHook((c, perdues) => {
    interrompreParUnePerte(get, set, c);
    handleWoundsLost(get, set, c, perdues);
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
  poserLeModulateurDesJets((jet, roll, cible) => modulerLeJet(get, set, jet, roll, cible));
  setClotureDeCascade((done) => dispatchCascadeDone(get, set, done));
}

/** Retire à l'acteur `id` ceux de ses effets `pris` qu'un jet vient de consommer, leur fin dite au journal. CRB 024 l.50-54 ; HEPG 47 l.175 */
function consommerLesEffets(get: Get, set: Set, id: string, effets: readonly ActiveEffect[] | undefined, pris: readonly ActiveEffect[]): void {
  const rangs = new Set(pris.map((e) => (effets ?? []).indexOf(e)));
  if (!rangs.size) return;
  let dit: Applique = [];
  set(ecrireActeur(get(), id, (x) => {
    const porteur = structuredClone(x);
    const siens = porteur.activeEffects ?? [];
    const portes: Applique = [];
    const echus = removeActiveEffects(porteur, (e) => rangs.has(siens.indexOf(e)), portes, get().catalogue);
    dit = [...echus.map((e) => finDEffet(porteur, e)), ...portes];
    return porteur;
  }));
  get().ecrireAuJournal(dit);
}

/** L'Avantage et le Désavantage du porteur d'un jet neuf (`avantageDuTest`), et les sources qu'il y apporte (`apportsDuPorteur`),
 *  lus sur l'état sous son catalogue ; les jetons à usage unique qui ont servi lui sont retirés (`removeActiveEffects`),
 *  leur fin dite au journal (`consommerLesEffets`) ; un Test dont la réussite lui est acquise la prend, sans rien d'autre
 *  (`prochainTestDOffice`, HEPG 47 l.175). Les sources du porteur restent sur le jet, même à solde nul. Un porteur qu'aucun siège humain
 *  ne tient y engage ses usages de séance (`usageDeLIA`). CRB 024 l.50-54 ; CRB 021 l.514, l.652 */
function modulerLeJet(get: Get, set: Set, jet: JetDeTest, roll: number, cible: Cible): ReturnType<ModulateurDesJets> {
  const { teste } = jet;
  if ('puissance' in teste) return undefined;
  const s = get();
  const c = porteurDuJet(s, jet);
  if (!c && !cible.sources.length) return undefined;
  const acquise = c && prochainTestDOffice(c, { skill: teste.skill, contexte: jet.contexte }, s.catalogue);
  if (acquise) {
    consommerLesEffets(get, set, c.id, c.activeEffects, acquise.effets);
    return { roll, dr: 0, solde: 0, reussite: acquise.dr };
  }
  const usage = c && usageDeLIA(s, c, jet, cible);
  if (usage) engagerLUsage(get, set, c.id, 'reussite' in usage ? usage.reussite.de : { category: 'talents', id: usage.id });
  if (usage && 'reussite' in usage) return { roll, dr: 0, solde: 0, reussite: usage.reussite.sl };
  const { cible: cibleM, q, echec } = apportsDuPorteur(s, { ...jet, teste }, c, usage ? avecSource(cible, usage.levee) : cible);
  const changee = cibleM === cible ? {} : { cible: cibleM };
  if (echec || (c && isDoubleRoll(roll) && rateSurDouble(c, jet, s.catalogue))) return { roll, dr: 0, solde: 0, echec: true, ...changee };
  const m = avantageDuTest(c, q, roll, cibleM, s.catalogue);
  if (!m) return cibleM === cible ? undefined : { roll, dr: 0, solde: 0, ...changee };
  if (c) consommerLesEffets(get, set, c.id, c.activeEffects, m.consommes);
  return { roll: m.roll, dr: m.dr, solde: m.solde, ...changee };
}

/** Retire ce que `brancherLeJeu` a posé. */
export function debrancherLeJeu(): void {
  branche = null;
  retirerLesTables();
  setConditionGainedHook(undefined);
  setWoundsLostHook(undefined);
  poserLeNommeur(undefined);
  poserLeNommeurDeLieu(undefined);
  poserLeLecteurDeFaction(undefined);
  poserLeLecteurDElanEnSelle(undefined);
  poserLObservateurDesJets(undefined);
  poserLaLectureDuPorteur(undefined);
  poserLeModulateurDesJets(undefined);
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
