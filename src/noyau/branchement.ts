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
  finDEffet,
  removeActiveEffects,
  setWoundsLostHook,
} from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { prochainTestDOffice } from '../engine/issueDeSeance';
import type { ActiveEffect, Combatant } from '../engine/types';
import { poserLeNommeur } from '../engine/nom';
import { poserLeNommeurDeLieu } from '../engine/nomDeLieu';
import { nomDuSujetDeCarte } from './worldMap';
import { poserLeLecteurDeFaction } from '../engine/groups';
import { poserLeLecteurDElanEnSelle, poserLeLecteurDElanGarde } from '../engine/elan';
import { avantagesGardes } from '../engine/combatFeatures/dispatch';
import { campOf } from '../engine/relations';
import { alliesAuContactParmi } from './combat/surnombre';
import { elanEnSelle } from './mount';
import {
  avecSource,
  deModifie,
  poserLaLectureDuPorteur,
  poserLObservateurDesJets,
  poserLeModulateurDesJets,
  type JetDeTest,
  type Cible,
  type ModulateurDesJets,
  isDoubleRoll,
  type OrigineDuJet,
} from '../engine/tests';
import { avantageDuTest } from '../engine/reverseToken';
import {
  ecrireActeur,
  inBattleId,
  porteurParId,
} from './monde/combatants';
import { bus, EVT } from './bus';
import { chargeDuJet } from './jetsEnVue';
import { batailleEntreJoueurs } from './sieges';
import { nomEnVue, nomObserve } from './visionDuGroupe';
import { factionDuMembre } from './compagnies';
import { marquerLeChefDeGuerre, setClotureDeCascade } from './cascade';
import { dispatchCascadeDone } from './combatSlice';
import {
  handleConditionGained,
  jouerLEtatPsychologique,
  handleWoundsLost,
} from './combat/triggeredTest';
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

/** Les Avantages que `c` garde de ceux que `auteur`, un ennemi, lui fait perdre au contact d'un allié actif du même rang
 *  (`avantagesGardes`). LDB 10 l.279 */
function avantagesGardesAuRang({ battle, scene, catalogue: cat }: ReturnType<Get>, c: Combatant, auteur: string): number {
  const ennemi = inBattleId(battle, auteur);
  if (!battle || !ennemi || campOf(ennemi) === campOf(c)) return 0;
  const gardes = avantagesGardes(c, cat);
  return gardes && alliesAuContactParmi(scene, battle.combatants, c, cat).some((a) => avantagesGardes(a, cat)) ? gardes : 0;
}

/** Branche le jeu sur son propriétaire `b`, avec ses `tables`. Chaque nom se dit tel que le groupe le connaît (`nomEnVue`) ; dans la
 *  bataille de plusieurs joueurs, tel qu'il est, que chaque siège reçoit par ses yeux (`partieVueDuSiege`, MyEdO/game#6358). */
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
  poserLeNommeur((id) => {
    const s = get();
    const c = s.net.mode === 'hote' && batailleEntreJoueurs(s) ? inBattleId(s.battle, id) : undefined;
    return c ? nomObserve(c) : nomEnVue(s, id);
  });
  poserLeNommeurDeLieu((id) => nomDuSujetDeCarte(get().worldMap, id));
  poserLeLecteurDeFaction((c) => factionDuMembre(get(), c));
  poserLeLecteurDElanGarde((c, auteur) => avantagesGardesAuRang(get(), c, auteur));
  poserLeLecteurDElanEnSelle((c) => (c.mountId || c.riderId ? elanEnSelle(get().battle, c, get().catalogue) : undefined));
  poserLObservateurDesJets((jet, r, origine) => {
    if (estUneDefense(jet)) gacherLaVisee(get().battle, porteurDuJet(get(), jet), 'autre', get().catalogue); // CRB 036 l.175
    if (jet.porteur !== null && r.success && !('puissance' in jet.teste)) marquerLeChefDeGuerre(get, set, jet.porteur, jet.teste);
    bus.emit(EVT.TEST_JETE, chargeDuJet(jet, r, origine));
  });
  poserLaLectureDuPorteur((jet, cible) => lireLePorteur(get(), jet, cible));
  poserLeModulateurDesJets((jet, roll, cible, origine) => modulerLeJet(get, set, jet, roll, cible, origine));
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
 *  ne tient y engage ses usages de séance (`usageDeLIA`). Un Test forcé sans dé (`forcee`) ne prend que ses effets d'un seul
 *  Test. CRB 024 l.50-54 ; CRB 021 l.514, l.652 */
function modulerLeJet(get: Get, set: Set, jet: JetDeTest, lance: number, cible: Cible, { relance, forcee }: OrigineDuJet): ReturnType<ModulateurDesJets> {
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
  const acquise = c && prochainTestDOffice(c, { skill: teste.skill, contexte: jet.contexte }, s.catalogue);
  if (acquise) {
    consommerLesEffets(get, set, c.id, c.activeEffects, acquise.effets);
    return { roll: lance, dr: 0, solde: 0, reussite: acquise.dr };
  }
  const usage = c && usageDeLIA(s, c, jet, cible);
  if (usage) engagerLUsage(get, set, c.id, 'reussite' in usage ? usage.reussite.de : { category: 'talents', id: usage.id });
  const { cible: cibleM, q, dr, echec, prochains, de } = apportsDuPorteur(s, { ...jet, teste }, c, usage && 'levee' in usage ? avecSource(cible, usage.levee) : cible, !!relance);
  if (c && !relance) entamer(get, set, c, prochains);
  if (usage && 'reussite' in usage) return { roll: lance, dr: 0, solde: 0, reussite: usage.reussite.sl };
  const roll = deModifie(lance, de);
  const changee = cibleM === cible ? {} : { cible: cibleM };
  if (echec || (c && isDoubleRoll(roll) && rateSurDouble(c, jet, s.catalogue))) return { roll, dr: 0, solde: 0, echec: true, ...changee };
  const m = avantageDuTest(c, q, roll, cibleM, s.catalogue, dr);
  if (!m) return cibleM === cible && roll === lance ? undefined : { roll, dr: 0, solde: 0, ...changee };
  for (const { id, activeEffects } of new Set(m.consommes.map(({ porteur }) => porteur)))
    consommerLesEffets(get, set, id, activeEffects, m.consommes.filter(({ porteur }) => porteur.id === id).map(({ effet }) => effet));
  return { roll: m.roll, dr: m.dr, solde: m.solde, ...changee };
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
  poserLeLecteurDElanGarde(undefined);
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
