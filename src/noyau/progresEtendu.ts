/**
 * PROGRÈS d'un Test ÉTENDU après son jet (LDB 12 l.170-185 ; CRB 076 l.111-113) : UNE fonction par flux, lue par le
 * geste qui l'applique ET par la fenêtre qui l'annonce. Le pas est `extendedTestStep`.
 */
import type { PendingFocus, BatchParticipant, PendingExtendedTest, ExtendedTestRound } from './pendings';
import type { PendingActivity } from './interludeFlow';
import { cibleDe, estJete, extendedTestStep, extendedTestSteps, type Cible } from '../engine/tests';
import { garanti } from '../lib/garanti';
import { reloadDRBonus } from '../engine/combatFeatures/dispatch';
import { pasDePeur } from '../engine/psychology';
import { dispelOwnSpellDR, focalisationPour } from '../engine/magic';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { getTestPolicy } from '../engine/testPolicy';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant, Weapon } from '../engine/types';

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
 *  de ses aidants s'ajoutent au total partagé. LDB 12 l.170-185 ; CRB 076 l.111-115 */
export function progresDuRound(p: PendingExtendedTest, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof extendedTestSteps> | null {
  const jets = rangeesDuRoundCourant(p).map((r) => r.result);
  if (!jets.length || jets.some((r) => !r)) return null;
  return extendedTestSteps(p.total, jets.filter((r) => r != null), p.drCible, coeurDeLaPartie(cat));
}

/** Progrès d'une recharge après le jet `jet` de `tireur` : son DR et son `reloadDRBonus` sur `arme`, depuis le cumul
 *  `avant`, vers l'Indice `indice`. Lu par l'applier de la recharge. LDB 62 l.335 ; LDB 12 l.170-185 ; MDG 12 l.462 */
export function progresDeRecharge(jet: { success: boolean; sl: number }, avant: number, indice: number, tireur: Combatant, arme: Weapon): ReturnType<typeof extendedTestStep> {
  const talent = jet.success ? reloadDRBonus(tireur, arme) : 0;
  return extendedTestStep(avant, { success: jet.success, sl: jet.sl + talent }, indice, getTestPolicy().coeur);
}

/** Progrès d'une dissipation du Sort `sort` après le jet `jet` de l'équipe `participants` (son jeteur en tête) : son DR,
 *  et +1 au jeteur qui dissipe son propre Sort, ajouté au plus haut cumul de ses participants sur ce Sort (maison :
 *  LDB 46 l.162, VDM 02 l.184). Lu par l'applier de la dissipation. LDB 46 l.160 ; VDM 02 l.182-186 ; LDB 12 l.170-185 */
export function progresDeDissipation(
  sort: { spellId: string; spellCasterId: string; ni: number }, participants: readonly Combatant[], jet: { success: boolean; sl: number },
  cat: Catalogue = catalogueDuProcessus(),
): ReturnType<typeof extendedTestStep> {
  const cumuls = participants.map((c) => (c.dispel?.spellId === sort.spellId && c.dispel.spellCasterId === sort.spellCasterId ? c.dispel.total : 0));
  const sl = jet.sl + dispelOwnSpellDR(sort.spellCasterId === participants[0]?.id, cat);
  return extendedTestStep(Math.max(0, ...cumuls), { success: jet.success, sl }, sort.ni, coeurDeLaPartie(cat));
}

/** Barre de DR d'une RANGÉE à Test étendu (Peur de combat, cartographie de voyage) : cumul APRÈS son
 *  jet par le pas que son résolveur applique, borné à la cible. Cumul propre : `pasDePeur` (Sans Peur de
 *  la rangée compris). Cumul COMMUN (`extendedDrPartage`) : les jets des rangées qui la précèdent dans
 *  `bande`, puis le sien, comme `etapeBilan`. LDB 12 l.170-185 ; LDB 21 l.25 ; LDB 10 l.1051 ; EDOC 8 l.161 */
export function cumulEtenduDeRangee(part: BatchParticipant, bande: readonly BatchParticipant[]): { cum: number; target: number } | undefined {
  const target = part.extendedDrTarget;
  if (target == null) return undefined;
  const avant = part.extendedDrDone ?? 0;
  if (part.extendedDrPartage) {
    const rangees = bande.slice(0, bande.indexOf(part) + 1).filter((p) => p.extendedDrPartage);
    const jets = rangees.map((p) => p.result).filter((r) => estJete(r));
    return { cum: Math.min(extendedTestSteps(avant, jets, target, getTestPolicy().coeur).total, target), target };
  }
  if (!estJete(part.result)) return { cum: avant, target };
  return { cum: Math.min(pasDePeur(avant, part.result, target, !!part.meta?.sansPeur).calmeDR, target), target };
}

/** Progrès d'une Activité à Test étendu (Artisanat, Rituel) après son jet, `null` sans cible. Lu par le
 *  résolveur (`interludeFlow`), la narration et la fenêtre. LDB 23 l.78, l.102 ; VDM 02 l.777 ; LDB 12 l.170-185 */
export function progresDActivite(pa: PendingActivity, cat: Catalogue = catalogueDuProcessus()): (ReturnType<typeof extendedTestStep> & { cible: number }) | null {
  if (pa.drTarget == null) return null;
  return { ...extendedTestStep(pa.drBefore ?? 0, { success: !!pa.success, sl: pa.sl }, pa.drTarget, coeurDeLaPartie(cat)), cible: pa.drTarget };
}

/** Progrès d'une Focalisation après son jet, depuis la réserve du lanceur qui sert CE Sort (`focalisationPour`),
 *  vers son NI : une réussite cumule son `dr`, un échec son DR brut. Lu par `jetValider('focalisation')`.
 *  LDB 46 l.130 ; VDM 02 l.131 ; LDB 12 l.170-185 */
export function progresDeFocalisation(pf: PendingFocus, lanceur: Combatant, ni: number, cat: Catalogue = catalogueDuProcessus()): { prev: number; step: ReturnType<typeof extendedTestStep> | null } {
  const sort = entreeDe('spells', pf.spellId, cat);
  const prev = lanceur.focus && sort && focalisationPour(lanceur, sort, cat) ? lanceur.focus.dr : 0;
  const r = pf.result;
  if (!r) return { prev, step: null };
  return { prev, step: extendedTestStep(prev, { success: r.success, sl: r.success ? r.dr : r.sl ?? 0 }, ni, coeurDeLaPartie(cat)) };
}
