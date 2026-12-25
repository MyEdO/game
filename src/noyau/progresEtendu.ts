/**
 * PROGRÈS d'un Test ÉTENDU après son jet (LDB 12 l.170-185 ; CRB 076 l.111-113) : UNE fonction par flux, lue par le
 * geste qui l'applique ET par la fenêtre qui l'annonce. Le pas est `extendedTestStep`.
 */
import type {
  PendingExtendedTest,
  ExtendedTestRound,
  CascadeStep,
} from './pendings';
import type { PendingActivity } from './interludeFlow';
import {
  cibleDe,
  cibleDuTest,
  extendedTestStep,
  extendedTestSteps,
  isDoubleRoll,
  issueModulee,
  type Cible,
  type ModulationDuJet,
  estJete,
} from '../engine/tests';
import { garanti } from '../lib/garanti';
import { modulationDeLaFiche } from '../engine/apportsDeLaFiche';
import { capaciteSurLaCompetence, reloadDRBonus } from '../engine/combatFeatures/dispatch';
import {
  auDomaineDeFocalisation,
  critiqueEtMaladresseDeFocalisation,
  dispelOwnSpellDR,
  focalisationPour,
  focalisationTestee,
  focalisationValue,
  focusCriticalDR,
  focusDROf,
  niSansFocalisation,
  type CastTestModsContext,
  type FocusResult,
  type SpellLike,
} from '../engine/magic';
import { auDomaineDuLancement } from '../engine/grimoire';
import { cibleSoutenue } from '../engine/skills';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { getTestPolicy } from '../engine/testPolicy';
import { politiqueDIncantation } from '../engine/politiqueDIncantation';
import { sommeDesModificateursDR, type Combatant, type Weapon } from '../engine/types';
import { drDesEffets } from '../engine/conditions';

/** Les rangées du Round `n` d'un Test étendu : le meneur, puis chacun de ses aidants. CRB 076 l.115 */
export function rangeesDuRound(p: Pick<PendingExtendedTest, 'aidants'>, n: number): ExtendedTestRound[] {
  return [{ id: `round-${n}`, interactive: true, result: null },
    ...(p.aidants ?? []).map((a) => ({ id: `round-${n}-${a.id}`, interactive: true, result: null, aidant: a.id }))];
}

/** Le nombre de Rounds ouverts d'un Test étendu (une rangée du meneur chacun). */
export const roundsOuverts = (p: Pick<PendingExtendedTest, 'rounds'>): number => p.rounds.filter((r) => !r.aidant).length;

/** Les rangées du Round courant d'un Test étendu : depuis la dernière rangée du meneur. */
export function rangeesDuRoundCourant(p: Pick<PendingExtendedTest, 'rounds'>): ExtendedTestRound[] {
  const debut = p.rounds.map((r) => !r.aidant).lastIndexOf(true);
  return debut < 0 ? [] : p.rounds.slice(debut);
}

/** Le porteur de la rangée `r` : son aidant, sinon le meneur. */
export const porteurDeLaRangee = (p: Pick<PendingExtendedTest, 'actorId'>, r: ExtendedTestRound): string => r.aidant ?? p.actorId;

/** La cible de la rangée `r` : celle de son aidant, sinon celle du meneur. */
export function cibleDeLaRangee(p: Pick<PendingExtendedTest, 'aidants' | 'actorId'> & Parameters<typeof cibleDe>[0], r: ExtendedTestRound): Cible {
  return cibleDe(r.aidant ? garanti(p.aidants?.find((a) => a.id === r.aidant), r.aidant, 'aidant du Test étendu') : p);
}

/** Le progrès du Round courant d'un Test étendu, `null` tant qu'une de ses rangées n'est pas jetée : les DR du meneur et
 *  de ses aidants s'ajoutent au total partagé ; une cible nulle est un Test simple, qu'une réussite clôt. LDB 12 l.170-185 ;
 *  CRB 076 l.111-115 ; CRB 021 l.608 ; DSLF 095 l.7 */
export function progresDuRound(
  p: PendingExtendedTest, porteur: (id: string) => Combatant | undefined, cat: Catalogue = catalogueDuProcessus(),
): ReturnType<typeof extendedTestSteps> | null {
  const rangees = rangeesDuRoundCourant(p);
  const jets = rangees.flatMap((r) => {
    if (r.result == null) return [];
    const c = porteur(porteurDeLaRangee(p, r));
    return [{ ...r.result, isDouble: isDoubleRoll(r.result.roll), drDouble: !!c && !!capaciteSurLaCompetence(c, 'doubleLeProgresEtendu', p.skill, cat) }];
  });
  if (!jets.length || jets.length < rangees.length) return null;
  if (!p.drCible) {
    const cloture = jets.findIndex((r) => r.success);
    return { total: p.total, done: cloture >= 0, echoue: false, ...(cloture < 0 ? {} : { cloture }) };
  }
  return extendedTestSteps(p.total, jets, p.drCible, getTestPolicy(cat));
}

/** Progrès d'une recharge après le jet `jet` de `tireur` : son DR et son `reloadDRBonus` sur `arme`, depuis le cumul
 *  `avant`, vers l'Indice `indice`. Lu par l'applier de la recharge. LDB 62 l.335 ; LDB 12 l.170-185 ; MDG 12 l.462 */
export function progresDeRecharge(
  jet: { success: boolean; sl: number; isDouble: boolean }, avant: number, indice: number, tireur: Combatant, arme: Weapon, cat: Catalogue = catalogueDuProcessus(),
): ReturnType<typeof extendedTestStep> {
  const talent = jet.success ? reloadDRBonus(tireur, arme, cat) : 0;
  return extendedTestStep(avant, { success: jet.success, sl: jet.sl + talent, isDouble: jet.isDouble }, indice, getTestPolicy(cat));
}

/** Progrès d'une dissipation du Sort `sort` après le jet `jet` de l'équipe `participants` (son jeteur en tête) : son DR,
 *  et +1 au jeteur qui dissipe son propre Sort, ajouté au plus haut cumul de ses participants sur ce Sort (maison :
 *  LDB 46 l.162, VDM 02 l.184). Lu par l'applier de la dissipation. LDB 46 l.160 ; VDM 02 l.182-186 ; LDB 12 l.170-185 */
export function progresDeDissipation(
  sort: { spellId: string; spellCasterId: string; ni: number }, participants: readonly Combatant[], jet: { success: boolean; sl: number; isDouble: boolean },
  cat: Catalogue = catalogueDuProcessus(),
): ReturnType<typeof extendedTestStep> {
  const cumuls = participants.map((c) => (c.dispel?.spellId === sort.spellId && c.dispel.spellCasterId === sort.spellCasterId ? c.dispel.total : 0));
  const sl = jet.sl + dispelOwnSpellDR(sort.spellCasterId === participants[0]?.id, cat);
  return extendedTestStep(Math.max(0, ...cumuls), { success: jet.success, sl, isDouble: jet.isDouble }, sort.ni, getTestPolicy(cat));
}

/** Progrès du Test étendu d'une étape de cascade après son jet `jet`, depuis le cumul `avant`, vers `cible`.
 *  LDB 12 l.170-185 ; CRB 076 l.111-113 */
export function progresDeLEtape(jet: NonNullable<CascadeStep['result']>, avant: number, cible: number, cat: Catalogue): ReturnType<typeof extendedTestStep> {
  return extendedTestStep(avant, { ...jet, isDouble: estJete(jet) && isDoubleRoll(jet.roll) }, cible, getTestPolicy(cat));
}

/** Progrès d'un ouvrage après les Tests `jets` d'une même séance, agrégés en `jet` : un double ne compte que d'un Test au DR
 *  retenu. LDB 12 l.170-185 ; CRB 076 l.111-113 ; ADE II 04 l.98 */
export function progresDeLaSeance(
  jet: { success: boolean; sl: number }, jets: readonly CascadeStep['result'][], avant: number, cible: number, cat: Catalogue,
): ReturnType<typeof extendedTestStep> {
  const isDouble = jets.some((r) => r?.sl === jet.sl && r.roll !== undefined && isDoubleRoll(r.roll));
  return extendedTestStep(avant, { ...jet, isDouble }, cible, getTestPolicy(cat));
}

/** Progrès d'une Activité à Test étendu (Artisanat) après son jet, `null` sans cible. Lu par le
 *  résolveur (`interludeFlow`), la narration et la fenêtre. LDB 23 l.78, l.102 ; LDB 12 l.170-185 */
export function progresDActivite(pa: PendingActivity, cat: Catalogue = catalogueDuProcessus()): (ReturnType<typeof extendedTestStep> & { cible: number }) | null {
  if (pa.drTarget == null) return null;
  return { ...extendedTestStep(pa.drBefore ?? 0, { success: !!pa.success, sl: pa.sl, isDouble: pa.roll != null && isDoubleRoll(pa.roll) }, pa.drTarget, getTestPolicy(cat)), cible: pa.drTarget };
}

/** Progrès d'une Focalisation de `sort` par `lanceur` après son jet `res`, depuis la réserve du lanceur qui sert CE Sort
 *  (`focalisationPour`), vers son NI `ni` : une réussite cumule son `dr`, un échec son DR brut ; une réserve ajoutée au DR
 *  du Test (`parVentAuDr`) n'est pas un Test étendu, l'échec la laisse. Lu par l'applier de la Focalisation (`combatFlow.ts`).
 *  LDB 46 l.130 ; VDM 02 l.131 ; LDB 12 l.170-185 ; CRB 070 l.59, l.63 */
export function progresDeFocalisation(sort: SpellLike, res: Pick<FocusResult, 'success' | 'dr' | 'sl' | 'roll'>, lanceur: Combatant, ni: number, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof extendedTestStep> {
  const prev = lanceur.focus && focalisationPour(lanceur, sort, cat) ? lanceur.focus.dr : 0;
  if (politiqueDIncantation('reserve', cat) === 'parVentAuDr') {
    const sl = res.success ? res.dr : 0;
    return { total: prev + sl, done: prev + sl >= ni, repart: false, echoue: false, sl };
  }
  return extendedTestStep(prev, { success: res.success, sl: res.success ? res.dr : res.sl ?? 0, isDouble: isDoubleRoll(res.roll) }, ni, getTestPolicy(cat));
}

/** Le nombre MOYEN de Rounds de Focalisation qui portent la réserve de `lanceur` au NI de `spell`, sous le contexte `ctx` du
 *  jet, son Soutien (`soutien`) compris : les cent dés de chaque Round (`issueModulee`, `focusDROf`), depuis chaque réserve atteinte, au pas que le jeu joue
 *  (`progresDeFocalisation`, puis `focusCriticalDR` sur un Critique). `null` sans Compétence Focalisation, ou quand une
 *  réserve atteinte ne mène jamais au NI. `modulation` : comme `castLandProbability`. LDB 46 l.128-136 ; LDB 12 l.174 ; VDM 02 l.131, l.145 */
export function roundsDeFocalisationAttendus(
  lanceur: Combatant, spell: SpellLike & { id: string }, ctx: Omit<CastTestModsContext, 'spell'>, cat: Catalogue = catalogueDuProcessus(),
  modulation?: ModulationDuJet | null,
): number | null {
  const sort = auDomaineDeFocalisation(lanceur, spell, cat);
  const skill = focalisationTestee(lanceur, sort, cat);
  if (!skill) return null;
  const policy = getTestPolicy(cat);
  const cible = cibleSoutenue(cibleDuTest(focalisationValue(lanceur, skill, cat), ctx.difficulty, (ctx.extraMod ?? 0) + (ctx.soutien?.bonus ?? 0), policy, sommeDesModificateursDR(drDesEffets(lanceur, { skill: skill.id }, cat))), ctx.soutien);
  const recue = modulation === undefined ? modulationDeLaFiche(lanceur, { teste: { skill }, composeSonDR: true }, cible, cat) : modulation;
  if (!recue) return null;
  const ni = niSansFocalisation(sort, lanceur, ctx.env, cat, ctx.niMods);
  const atSea = !!ctx.sea?.atSea;
  const auDomaine = auDomaineDuLancement(lanceur, sort, cat);
  // Les cent dés, groupés par ce que le pas en lit.
  const issues = new Map<string, { res: Parameters<typeof progresDeFocalisation>[1]; critique: boolean; poids: number }>();
  for (let roll = 1; roll <= 100; roll++) {
    const { adj, dr } = focusDROf(lanceur, sort, issueModulee(roll, cible, recue, undefined, policy, cat), atSea, ctx.wind ?? {}, ctx.env, cat);
    const { isCritical } = critiqueEtMaladresseDeFocalisation(adj, auDomaine, atSea, cat);
    const cle = [adj.success, dr, adj.sl, adj.isDouble, isCritical].join();
    const issue = issues.get(cle) ?? { res: { success: adj.success, dr, sl: adj.sl, roll }, critique: isCritical, poids: 0 };
    issue.poids += 1 / 100;
    issues.set(cle, issue);
  }
  // La chaîne des réserves atteintes : `versReserve[i]` = la chance de passer de la réserve `i` à chaque autre sous le NI.
  const porteurs: Combatant[] = [lanceur];
  const rangs = new Map<number, number>();
  const versReserve: number[][] = [];
  for (let i = 0; i < porteurs.length; i++) {
    const chances: number[] = [];
    for (const { res, critique, poids } of issues.values()) {
      const { total } = progresDeFocalisation(sort, res, porteurs[i], ni, cat);
      const dr = critique ? focusCriticalDR(lanceur, total, ni, cat) : total;
      if (dr >= ni) continue;
      const rang = rangs.get(dr) ?? porteurs.push({ ...lanceur, focus: { spell: sort.id, ...(sort.domainId ? { domaine: sort.domainId.id } : {}), dr } }) - 1;
      rangs.set(dr, rang);
      chances[rang] = (chances[rang] ?? 0) + poids;
    }
    versReserve.push(chances);
  }
  // Durée moyenne d'absorption : chaque réserve éliminée reporte ses Rounds et ses chances sur celles qui y mènent.
  const rounds = porteurs.map(() => 1);
  for (let k = porteurs.length - 1; k >= 0; k--) {
    const sortie = 1 - (versReserve[k][k] ?? 0);
    if (sortie < 1e-9) return null;
    rounds[k] /= sortie;
    for (let i = 0; i < k; i++) {
      const passage = versReserve[i][k] ?? 0;
      if (!passage) continue;
      rounds[i] += passage * rounds[k];
      for (let j = 0; j < k; j++) versReserve[i][j] = (versReserve[i][j] ?? 0) + passage * (versReserve[k][j] ?? 0) / sortie;
    }
  }
  return rounds[0];
}
