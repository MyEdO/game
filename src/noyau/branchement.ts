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
import { sousEffort } from './combat/effort';
import type { Get, Set } from './flowTypes';
import {
  poserLaReactionPsychologique,
  setConditionGainedHook,
  setWoundsLostHook,
  finDEffet,
  prochainesAttaquesConsommees,
  removeActiveEffects,
} from '../engine/conditions';
import { consommerLesProchains, prochainsConsommes } from '../engine/prochainsModificateurs';
import { bonusAuChoixDuJet } from '../engine/lecture';
import { entreeDeFait, type Applique } from '../engine/faits';
import { prochainTestDOffice } from '../engine/issueDeSeance';
import type {
  ActiveEffect,
  Combatant,
  LigneDeSource,
} from '../engine/types';
import { retirerLesUnites } from '../engine/items/inventaire';
import { detruireLObjetVise } from '../engine/items/usure';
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
  poserLaLectureDuPorteur,
  poserLObservateurDesJets,
  poserLaRelanceAuDe,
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
import { relanceAuDe } from './fluxDeJet/depenses';
import { marquerLeChefDeGuerre, setClotureDeCascade } from './cascade';
import { dispatchCascadeDone } from './combat/clotureDeLaCascade';
import {
  handleConditionGained,
  jouerLEtatPsychologique,
  handleWoundsLost,
} from './combat/triggeredTest';
import { interrompreParUnePerte } from './combat/focalisation';
import { rateSurDouble } from '../engine/magic';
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
  poserLaRelanceAuDe((jet, rendu) => relanceAuDe(get, set, jet, rendu));
  setClotureDeCascade((done) => dispatchCascadeDone(get, set, done));
}

/** L'Avantage et le Désavantage du porteur d'un jet neuf (`avantageDuTest`), et les sources qu'il y apporte (`apportsDuPorteur`),
 *  lus sur l'état sous son catalogue ; les jetons à usage unique qui ont servi lui sont retirés (`removeActiveEffects`),
 *  leur fin dite au journal ; un Test dont la réussite lui est acquise la prend, sans rien d'autre (`prochainTestDOffice`,
 *  HEPG 47 l.175). Les sources du porteur restent sur le jet, même à solde nul. Un porteur qu'aucun siège humain
 *  ne tient y engage ses usages de séance (`usageDeLIA`). Un Test forcé sans dé (`forcee`) n'en prend rien. CRB 024 l.50-54 ; CRB 021 l.514, l.652 */
function avantageDuPorteur(get: Get, set: Set, jet: JetDeTest, roll: number, cible: Cible, { forcee }: OrigineDuJet): ReturnType<ModulateurDesJets> {
  const { teste } = jet;
  if (forcee || 'puissance' in teste) return undefined;
  const s = get();
  const c = porteurDuJet(s, jet);
  if (!c && !cible.sources.length) return undefined;
  const acquise = c && prochainTestDOffice(c, { skill: teste.skill, contexte: jet.contexte }, s.catalogue);
  if (acquise) {
    eteindreLesEffets(get, set, c.id, (porteur) => prochainTestDOffice(porteur, { skill: teste.skill, contexte: jet.contexte }, s.catalogue)?.effets ?? []);
    return { roll, dr: 0, solde: 0, reussite: { sl: acquise.dr, emporte: true } };
  }
  const usage = c && usageDeLIA(s, c, jet, cible);
  const de = usage && ('reussite' in usage ? usage.reussite.de : { category: 'talents' as const, id: usage.id });
  if (c && de) engagerLUsage(get, set, c.id, de);
  const { cible: cibleM, q, dr, echec, office } = apportsDuPorteur(s, { ...jet, teste }, c, usage && 'levee' in usage ? avecSource(cible, usage.levee) : cible);
  if (usage && 'reussite' in usage) return { roll, dr: 0, solde: 0, reussite: { sl: usage.reussite.sl, emporte: true } };
  const changee = cibleM === cible ? {} : { cible: cibleM };
  if (echec || (c && isDoubleRoll(roll) && rateSurDouble(c, jet, s.catalogue))) return { roll, dr: 0, solde: 0, echec: true, ...changee };
  if (office !== null) return { roll, dr: 0, solde: 0, reussite: { sl: office, emporte: false }, ...changee };
  const m = avantageDuTest(c, q, roll, cibleM, s.catalogue, dr);
  if (!m) return cibleM === cible ? undefined : { roll, dr: 0, solde: 0, ...changee };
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

/** Une unité de l'objet `uid` quitte `id`, dite au journal ; habité, il se brise. VDM 12 l.743, l.746 */
function consommerLObjet(get: Get, set: Set, id: string, uid: string): void {
  const dit: Applique = [];
  set(ecrireActeur(get(), id, (x) => {
    const porteur = structuredClone(x);
    const habite = porteur.items?.some((i) => i.uid === uid && i.etat?.esprit !== undefined);
    const brise = habite ? detruireLObjetVise(porteur, uid, get().catalogue) : null; // VDM 12 l.746
    if (brise) dit.push(entreeDeFait(porteur, brise));
    else retirerLesUnites(porteur, { [uid]: 1 }, dit, undefined, get().catalogue);
    return porteur;
  }));
  get().ecrireAuJournal(dit);
}

/** Le bonus laissé au choix de son porteur (`bonusAuChoixDuJet`) que joue le jet neuf `jet`, son effet éteint ou son objet consommé (VDM 12 l.743) : celui que
 *  porte déjà sa cible (`jouerLeModificateur`), ou, d'un porteur qu'aucun siège humain ne tient, celui de tout jet de sa
 *  portée, politique maison. PDTC 27 l.363 */
function bonusAuChoix(get: Get, set: Set, jet: JetDeTest, cible: Cible, { forcee }: OrigineDuJet): LigneDeSource | null {
  const s = get();
  const c = porteurDuJet(s, jet);
  const offert = c && bonusAuChoixDuJet(c, jet, !!s.battle, s.catalogue);
  const dejaJoue = !!offert && cible.sources.some((x) => x.cause === offert.source.cause);
  if (!offert || !(dejaJoue || (!forcee && !tenuParUnHumain(s, c.id)))) return null;
  if ('objet' in offert) consommerLObjet(get, set, c.id, offert.objet);
  else eteindreLesEffets(get, set, c.id, (porteur) => { const a = bonusAuChoixDuJet(porteur, jet, !!s.battle, s.catalogue); return a && 'effet' in a ? [a.effet] : []; });
  return dejaJoue ? null : offert.source;
}

/** Ce que le jet neuf `jet` reçoit de son porteur, bonus de l'IA (`bonusAuChoix`) et sources (`avantageDuPorteur`), puis la fin des
 *  modificateurs d'un seul usage qu'il éteint : ceux de son porteur (`consommerLesProchains`), et ceux de la cible d'une attaque (`prochainesAttaquesConsommees`).
 *  VDM 05 l.448 ; VDM 07 l.452 */
function modulerLeJet(get: Get, set: Set, jet: JetDeTest, roll: number, cible: Cible, origine: OrigineDuJet): ReturnType<ModulateurDesJets> {
  if (origine.relance) return avantageDuPorteur(get, set, jet, roll, cible, origine);
  const joue = bonusAuChoix(get, set, jet, cible, origine);
  const contre = joue ? avecSource(cible, joue) : cible;
  const duPorteur = avantageDuPorteur(get, set, jet, roll, contre, origine);
  const module = joue ? { roll, dr: 0, solde: 0, cible: contre, ...duPorteur } : duPorteur;
  const s = get();
  const c = porteurDuJet(s, jet);
  if (c && prochainsConsommes(c, jet, s.catalogue).length) eteindreLesEffets(get, set, c.id, (porteur) => consommerLesProchains(porteur, jet, s.catalogue));
  if (c?.sansGainDElan === 'test' && !sousEffort(cible)) delete c.sansGainDElan;
  const { attaque } = jet;
  const visee = attaque && porteurParId(s, attaque.contre);
  const eteintes = (porteur: Combatant) => prochainesAttaquesConsommees(porteur, c, attaque!.mode, s.scene?.environment, s.catalogue);
  if (visee && eteintes(visee).length) eteindreLesEffets(get, set, visee.id, eteintes);
  return module;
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
  poserLaRelanceAuDe(undefined);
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
