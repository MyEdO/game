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
} from '../engine/tests';
import { avantageDuTest } from '../engine/reverseToken';
import { ecrireActeur, inBattleId } from './monde/combatants';
import { bus, EVT } from './bus';
import { chargeDuJet } from './jetsEnVue';
import { joueursDeLaRencontre } from './sieges';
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
    const c = s.battle && s.net.mode === 'hote' && joueursDeLaRencontre(s).length > 1 ? inBattleId(s.battle, id) : undefined;
    return c ? nomObserve(c) : nomEnVue(s, id);
  });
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

/** L'Avantage et le Désavantage du porteur d'un jet neuf (`avantageDuTest`), et les sources qu'il y apporte (`apportsDuPorteur`),
 *  lus sur l'état sous son catalogue ; les jetons à usage unique qui ont servi lui sont retirés (`removeActiveEffects`),
 *  leur fin dite au journal. Les sources du porteur restent sur le jet, même à solde nul. Un porteur qu'aucun siège humain
 *  ne tient y engage ses usages de séance (`usageDeLIA`). CRB 024 l.50-54 ; CRB 021 l.514, l.652 */
function modulerLeJet(get: Get, set: Set, jet: JetDeTest, roll: number, cible: Cible): ReturnType<ModulateurDesJets> {
  const { teste } = jet;
  if ('puissance' in teste) return undefined;
  const s = get();
  const c = porteurDuJet(s, jet);
  if (!c && !cible.sources.length) return undefined;
  const usage = c && usageDeLIA(s, c, jet, cible);
  if (usage) engagerLUsage(get, set, c.id, 'reussite' in usage ? usage.reussite.de : { category: 'talents', id: usage.id });
  if (usage && 'reussite' in usage) return { roll, dr: 0, solde: 0, reussite: usage.reussite.sl };
  const { cible: cibleM, q, echec } = apportsDuPorteur(s, { ...jet, teste }, c, usage ? avecSource(cible, usage.levee) : cible);
  const changee = cibleM === cible ? {} : { cible: cibleM };
  if (echec) return { roll, dr: 0, solde: 0, echec: true, ...changee };
  const m = avantageDuTest(c, q, roll, cibleM, s.catalogue);
  if (!m) return cibleM === cible ? undefined : { roll, dr: 0, solde: 0, ...changee };
  const consommes = new Set(m.consommes.map((e) => (c?.activeEffects ?? []).indexOf(e)));
  if (c && consommes.size) {
    let dit: Applique = [];
    set(ecrireActeur(get(), c.id, (x) => {
      const porteur = structuredClone(x);
      const effets = porteur.activeEffects ?? [];
      const portes: Applique = [];
      const echus = removeActiveEffects(porteur, (e) => consommes.has(effets.indexOf(e)), portes, s.catalogue);
      dit = [...echus.map((e) => finDEffet(porteur, e)), ...portes];
      return porteur;
    }));
    get().ecrireAuJournal(dit);
  }
  return { roll: m.roll, dr: m.dr, solde: m.solde, ...changee };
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
