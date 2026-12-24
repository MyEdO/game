/**
 * LE BRANCHEMENT DU JEU (#2889, D7, #4862) — ce qui ferme sur le propriétaire de l'état branché (la partie, le
 * banc) : le hook `onGainCondition` du moteur, le nommeur du texte du moteur (#4017), le lecteur de faction des Groupes
 * (#5474), l'observateur des jets (#4848), la clôture de cascade et les tables du jeu. Un seul propriétaire branché par contexte JS : une seconde pose sans
 * retrait LÈVE. D'autres propriétaires peuvent être ouverts, suspendus : `suspendreLeJeuBranche` débranche celui qui
 * l'est, après qu'il a gardé ce qu'il pose (`Branchement.suspendre`).
 *
 * Le moteur garde son contrat (`engine/conditions.ts`, « Absent ⇒ aucune réaction ») : c'est le noyau
 * qui garantit la pose, ici.
 */
import type { Get, Set } from './flowTypes';
import {
  setConditionGainedHook,
  finDEffet,
  removeActiveEffects,
} from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { poserLeNommeur } from '../engine/nom';
import { poserLeNommeurDeLieu } from '../engine/nomDeLieu';
import { nomDuSujetDeCarte } from './worldMap';
import { poserLeLecteurDeFaction } from '../engine/groups';
import {
  avecSource,
  poserLObservateurDesJets,
  poserLeModulateurDesJets,
  type JetDeTest,
  type Cible,
  type ModulateurDesJets,
  type OrigineDuJet,
} from '../engine/tests';
import type { ActiveEffect } from '../engine/types';
import { avantageDuTest } from '../engine/reverseToken';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { bus, EVT } from './bus';
import { chargeDuJet } from './jetsEnVue';
import { nomEnVue } from './visionDuGroupe';
import { factionDuMembre } from './compagnies';
import { setClotureDeCascade } from './cascade';
import { dispatchCascadeDone } from './combatSlice';
import { handleConditionGained } from './combat/triggeredTest';
import { apportsDuPorteur, porteurDuJet } from './soldeDuJet';
import { engagerLUsage, usageDeLIA } from './usagesDeSeanceDuJet';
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
  poserLeNommeur((id) => nomEnVue(get(), id));
  poserLeNommeurDeLieu((id) => nomDuSujetDeCarte(get().worldMap, id));
  poserLeLecteurDeFaction((c) => factionDuMembre(get(), c));
  poserLObservateurDesJets((jet, r, origine) => bus.emit(EVT.TEST_JETE, chargeDuJet(jet, r, origine)));
  poserLeModulateurDesJets((jet, roll, cible, origine) => modulerLeJet(get, set, jet, roll, cible, origine));
  setClotureDeCascade((done) => dispatchCascadeDone(get, set, done));
}

/** L'Avantage et le Désavantage du porteur d'un jet neuf (`avantageDuTest`), et ce qu'il y apporte (`apportsDuPorteur`),
 *  lus sur l'état sous son catalogue ; les jetons à usage unique qui ont servi lui sont retirés (`removeActiveEffects`),
 *  leur fin dite au journal. Les sources du porteur restent sur le jet, même à solde nul. Un porteur qu'aucun siège humain
 *  ne tient y engage ses usages de séance (`usageDeLIA`). CRB 024 l.50-54 ; CRB 021 l.514, l.652 */
function modulerLeJet(get: Get, set: Set, jet: JetDeTest, lance: number, cible: Cible, { relance }: OrigineDuJet): ReturnType<ModulateurDesJets> {
  const { teste } = jet;
  if ('puissance' in teste) return undefined;
  const s = get();
  const c = porteurDuJet(s, jet);
  if (!c && !cible.sources.length) return undefined;
  const usage = c && usageDeLIA(s, c, jet, cible);
  if (usage) engagerLUsage(get, set, c.id, 'reussite' in usage ? usage.reussite.usage : { id: usage.id });
  if (usage && 'reussite' in usage) return { roll: lance, dr: 0, solde: 0, reussite: usage.reussite.sl };
  const { cible: cibleM, q, dr, echec, prochains, de } = apportsDuPorteur(s, { ...jet, teste }, c, usage ? avecSource(cible, usage.levee) : cible, !!relance);
  const roll = Math.min(100, Math.max(1, lance + de));
  const changee = cibleM === cible ? {} : { cible: cibleM };
  if (echec) return { roll, dr: 0, solde: 0, echec: true, ...changee };
  const m = avantageDuTest(c, q, roll, cibleM, s.catalogue);
  if (c && !relance) entamer(get, set, c.id, prochains);
  if (!m) return cibleM === cible && !dr && roll === lance ? undefined : { roll, dr: 0, sequelles: dr, solde: 0, ...changee };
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
  return { roll: m.roll, dr: m.dr, sequelles: dr, solde: m.solde, ...changee };
}

/** Au Test neuf du porteur `id`, les effets qu'un Test d'avant a entamés le quittent, et ceux que ce Test prend, `pris`, s'entament :
 *  ses relances les gardent. VDM 05 l.435, l.486 */
function entamer(get: Get, set: Set, id: string, pris: readonly ActiveEffect[]): void {
  const effets = porteurParId(get(), id)?.activeEffects ?? [];
  const rangs = new Set(pris.map((e) => effets.indexOf(e)));
  if (!pris.length && !effets.some((e) => e.reverseToken?.entame)) return;
  set(ecrireActeur(get(), id, (x) => {
    const porteur = structuredClone(x);
    porteur.activeEffects = (porteur.activeEffects ?? []).flatMap((e, i) => (e.reverseToken?.entame ? [] : [rangs.has(i) && e.reverseToken ? { ...e, reverseToken: { ...e.reverseToken, entame: true as const } } : e]));
    return porteur;
  }));
}

/** Retire ce que `brancherLeJeu` a posé. */
export function debrancherLeJeu(): void {
  branche = null;
  retirerLesTables();
  setConditionGainedHook(undefined);
  poserLeNommeur(undefined);
  poserLeNommeurDeLieu(undefined);
  poserLeLecteurDeFaction(undefined);
  poserLObservateurDesJets(undefined);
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
