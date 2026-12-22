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
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { sequellesDuTest } from '../engine/sequellesDuTest';
import { effectiveSkillCharKey } from '../engine/skills';
import { setConditionGainedHook, drDesTestsBruts, activeDRDuBras, drDesEtats, drPassifs, finDEffet, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { poserLeNommeur } from '../engine/nom';
import { poserLeNommeurDeLieu } from '../engine/nomDeLieu';
import { nomDuSujetDeCarte } from './worldMap';
import { poserLeLecteurDeFaction } from '../engine/groups';
import { avecSource, poserLObservateurDesJets, poserLeModulateurDesJets, type JetDeTest, type Cible, type ModulateurDesJets } from '../engine/tests';
import { avantageDuTest } from '../engine/reverseToken';
import { sommeDesModificateursDR, type ReverseQuery } from '../engine/types';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { bus, EVT } from './bus';
import { chargeDuJet } from './jetsEnVue';
import { nomEnVue } from './visionDuGroupe';
import { factionDuMembre } from './compagnies';
import { setClotureDeCascade } from './cascade';
import { dispatchCascadeDone } from './combatSlice';
import { handleConditionGained } from './combat/triggeredTest';
import { poserLesTables, retirerLesTables, type TablesDuJeu } from './tablesPosees';
import { sourcesDeMonture } from './mount';
import { effetsAgissants } from '../engine/suspension';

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
  poserLeModulateurDesJets((jet, roll, cible) => modulerLeJet(get, set, jet, roll, cible));
  setClotureDeCascade((done) => dispatchCascadeDone(get, set, done));
}

/** L'Activité d'interlude que le héros `heroId` jette : celle du porteur de son jet d'Activité ou du Flow qu'il porte. */
const activiteJetee = (s: Jeu, heroId: string): string | undefined =>
  [{ heroId: s.pendingActivity?.heroId, activite: s.pendingActivity?.activityId }, s.pendingTest?.porteur].find((p) => p?.heroId === heroId)?.activite;

/** L'Avantage et le Désavantage du porteur d'un jet neuf (`avantageDuTest`), lus sur l'état sous son catalogue : entre
 *  deux aventures tant qu'un intermède est ouvert, sur l'Activité que le porteur jette, et les sources que porte la
 *  cible, celles de sa monture comprises (`sourcesDeMonture`), seules comptées quand le porteur n'est pas résolu ; les
 *  jetons à usage unique qui ont servi lui sont retirés (`removeActiveEffects`), leur fin dite au journal. Les sources
 *  de la monture restent sur le jet, même à solde nul.
 *  Les DR des États et des passifs d'un Test hors attaque et parade (`drDesEtats`, `drPassifs`), que leur composition range
 *  sinon. CRB 024 l.50-54, l.140 ; CRB 037 l.13 ; CRB 032 l.55 ; CRB 042 l.13 ; CRB 087 l.85 */
function modulerLeJet(get: Get, set: Set, jet: JetDeTest, roll: number, cible: Cible): ReturnType<ModulateurDesJets> {
  if ('puissance' in jet.teste) return undefined;
  const s = get();
  const c = jet.porteur === null ? null : porteurParId(s, jet.porteur) ?? null;
  if (!c && !cible.sources.length) return undefined;
  const atteintes = c?.traumas?.some((t) => t.crb) || (c && effetsAgissants(c).some((e) => e.testModHand && e.testModDR));
  const carac = c ? effectiveSkillCharKey(c, jet.teste, undefined, s.catalogue) : undefined;
  const effets = c && atteintes ? sequellesDuTest(c, entreeDe('skills', jet.teste.skill?.id, s.catalogue), carac, cible.combat) : undefined;
  const cibleM = c ? [...sourcesDeMonture(s, c, s.catalogue), ...(effets?.sources ?? [])].reduce(avecSource, cible) : cible;
  const sources = cibleM === cible ? {} : { sources: cibleM.sources };
  const activite = c ? activiteJetee(s, c.id) : undefined;
  const q: ReverseQuery = { ...jet.teste, ...(s.interlude ? { horsAventure: true as const } : {}), ...(activite ? { activite } : {}) };
  if (effets?.echec) return { roll, dr: 0, solde: 0, echec: true, ...sources };
  const bras = effets?.prise;
  const ctxEtat = { skill: q.skill?.id, characteristic: carac, contexte: jet.contexte, psych: jet.psych };
  const dr = (c ? drDesTestsBruts(c, q) : 0) + (effets?.dr ?? 0)
    + (c && (bras?.weaponHand || bras?.deuxMains) ? activeDRDuBras(c, bras) : 0)
    + (c && !cible.combat ? sommeDesModificateursDR([...drDesEtats(c, ctxEtat, s.catalogue), ...drPassifs(c, ctxEtat, s.catalogue)]) : 0);
  const m = avantageDuTest(c, q, roll, cibleM, s.catalogue);
  if (!m) return cibleM === cible && !dr ? undefined : { roll, dr: 0, sequelles: dr, solde: 0, ...sources };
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
  return { roll: m.roll, dr: m.dr, sequelles: dr, solde: m.solde, ...sources };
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
