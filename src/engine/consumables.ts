/**
 * Objets consommables — drogues (LDB 71), herbes et potions (LDB 72), outils (LDB 67). L'effet est un
 * **Flow** (`TrappingData.consumable`, résolu par `consommableDe`) : MÊME structure
 * authorée que les sorts/triggers — feuilles `effet` d'EffectOp, branches `si`, et nœuds `test` pour les
 * Tests au boire (LDB 71 ; LDB 72 ; CRB 031 l.87-98), résolus CADENCE-AWARE par le runner state (`noyau/consumableFlow.runConsumable`) — jamais un jet
 * silencieux de héros. Ce module ne porte que le PUR : prédicat, durée, bake.
 */
import { Combatant, ItemInstance, type EffectSource } from './types';
import { avecLArgument, type Flow, type EffectOp, walkFlow } from './flowCore';
import { resolveFormula, type Formula, type GameOp } from './ops';
import { RNG } from './dice';
import { ficheDObjetPorte, type TrappingResolver } from './items';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { TrappingData } from '../data/schemas/trappings.types';
import { sujetDeLObjet } from './remedesDuCommerce';
import { refKey } from './careerSlots';

/** Durée d'HORLOGE des effets durables d'un consommable (LDB 71/72 « Durée : … ») — UNE durée par objet
 *  (une drogue a UNE durée, pas une par op). Résolue AU BOIRE (`consumableUntilTime`), avec dés
 *  (« 2d10 minutes », « 1d10+5 heures ») ou facteur (« 1d10 × 10 minutes » via Formula `times`). */
export interface ConsumableDuration {
  minutes?: Formula;
  hours?: Formula;
  days?: Formula;
}

/** Période d'une Dose (`TrappingData.dose`). LDB 72 l.22-30 ; #4839 */
export type PeriodeDeDose = 'rencontre' | 'jour' | 'blessureCritique';

type PorteurDeDoses = Pick<Combatant, 'dosesDeRencontre' | 'marquesDeDose' | 'critEntriesSuffered'>;

/** Marque de la période en cours d'une Dose datée : le jour de jeu, ou le compte des Blessures Critiques subies. */
function marqueDeDose(periode: Exclude<PeriodeDeDose, 'rencontre'>, c: PorteurDeDoses, jour: number): number {
  return periode === 'jour' ? jour : (c.critEntriesSuffered ?? []).length;
}

/** La clé de Dose de l'objet `item` : son objet du catalogue et sa spécialisation (`refKey`), une Dose par remède de
 *  symptôme. LDB 72 l.22-30 ; CRB 097 l.37 */
export const cleDeDose = (item: Pick<ItemInstance, 'trappingId' | 'spec'> & { trappingId: string }): string => refKey(item.trappingId, item.spec);

/** `c` a-t-il déjà pris sa dose de clé `cle` (`cleDeDose`) dans la période en cours ? LDB 72 l.22-30 */
export function doseDejaPrise(c: PorteurDeDoses, cle: string, periode: PeriodeDeDose, jour: number): boolean {
  return periode === 'rencontre'
    ? (c.dosesDeRencontre ?? []).includes(cle)
    : c.marquesDeDose?.[cle] === marqueDeDose(periode, c, jour);
}

/** Consigne sur `c` la dose de clé `cle` (`cleDeDose`) prise dans la période en cours. LDB 72 l.22-30 */
export function prendreLaDose(c: PorteurDeDoses, cle: string, periode: PeriodeDeDose, jour: number): void {
  if (periode === 'rencontre') c.dosesDeRencontre = [...(c.dosesDeRencontre ?? []), cle];
  else c.marquesDeDose = { ...c.marquesDeDose, [cle]: marqueDeDose(periode, c, jour) };
}

/** La ration d'un jour que rend chaque jour de nourriture d'un gibier dépecé. DSLF 124 l.7-22 */
export const VIANDE_DE_GIBIER = 'viande-de-gibier';

/** Le dépeçage d'un gibier : sa viande, une ration par jour de nourriture, et sa dépouille. DSLF 124 l.7-24 */
const depecageDe = ({ jours, depouille }: NonNullable<TrappingData['gibier']>): Flow => ({
  kind: 'effet',
  effet: { type: 'ops', ops: [
    { op: 'giveTrapping', objet: { id: VIANDE_DE_GIBIER }, count: jours },
    ...(depouille ? [{ op: 'giveTrapping' as const, objet: depouille }] : []),
  ] },
});

/** Flow de consommation jouable, issu de la fiche courante de l'objet, le dépeçage d'un gibier (`depecageDe`) compris, et
 *  paramétré par sa spécialisation (`avecLArgument`) : son sujet en argument, la Difficulté que ce sujet lui fixe (`sujetDeLObjet`). #2967 ; CRB 097 l.37 ;
 *  CRB 039 l.207-215 */
export function consommableDe(
  item: Pick<ItemInstance, 'trappingId' | 'spec'>, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(),
): Flow | undefined {
  const fiche = ficheDObjetPorte(item, resolveTrapping);
  const flow = fiche?.gibier ? depecageDe(fiche.gibier) : fiche?.consumable;
  if (!flow || (flow.kind === 'sequence' && flow.etapes.length === 0)) return undefined;
  const difficulte = sujetDeLObjet(fiche, item.spec, cat)?.difficulte;
  return avecLArgument(flow, { arg: item.spec, ...(difficulte ? { difficulte } : {}) });
}

/** La menace (`FlowTest.menace`) d'un Test de poison. CRB 040 l.11 ; LDB 10 l.1016 */
const MENACE_POISON = 'poison';

/** L'objet `t` est-il un poison : son usage fait-il résister au poison, sur-le-champ, en différé ou au déclenchement
 *  d'un effet, qui le boit ou qui touche l'arme qu'il enduit ? ZI 13 l.548 ; CRB 040 l.11 */
export function estUnPoison(t: Pick<TrappingData, 'consumable'> | undefined): boolean {
  const opResiste = (o: GameOp): boolean =>
    o.op === 'augmentWeapon' ? (o.onHitEffects ?? []).some((e) => resiste(e.flow))
      : o.op === 'effetsDeclenches' ? o.effects.some((e) => resiste(e.flow))
        : o.op === 'delayed' && o.ops.some(opResiste);
  const resiste = (flow: Flow): boolean => !walkFlow(flow, (n) => {
    if (n.kind === 'test') return n.test.menace === MENACE_POISON ? 'stop' : undefined;
    return n.kind === 'effet' && n.effet.ops.some(opResiste) ? 'stop' : undefined;
  });
  return !!t?.consumable && resiste(t.consumable);
}

/** L'objet `item` attend-il encore la dose qui en fait l'antidote d'un poison ? ZI 13 l.548-550 */
export function attendUnPoison(item: Pick<ItemInstance, 'trappingId' | 'spec'>, resolveTrapping: TrappingResolver): boolean {
  return item.spec === undefined && ficheDObjetPorte(item, resolveTrapping)?.specsSource === 'poisons';
}

/** L'usage de l'objet le consomme-t-il ? Un objet `reutilisable` reste à son porteur. LDB 67 l.13 ; MSR 08 l.70 */
export function usageConsommeLObjet(item: Pick<ItemInstance, 'trappingId'>, resolveTrapping: TrappingResolver): boolean {
  return !ficheDObjetPorte(item, resolveTrapping)?.reutilisable;
}

/** L'objet est-il un gibier, que son usage dépèce ? DSLF 124 l.7-24 */
export const seDepece = (item: Pick<ItemInstance, 'trappingId'>, resolveTrapping: TrappingResolver): boolean =>
  ficheDObjetPorte(item, resolveTrapping)?.gibier !== undefined;

/** L'objet offre-t-il un usage de consommable en combat comme hors combat ? Un gibier se dépèce hors combat. */
export function isConsumable(item: Pick<ItemInstance, 'trappingId'>, resolveTrapping: TrappingResolver): boolean {
  return !seDepece(item, resolveTrapping) && consommableDe(item, resolveTrapping) !== undefined;
}

/** Échéance d'horloge des effets durables du consommable : `now + durée résolue` (minutes/heures/jours,
 *  dés tirés MAINTENANT — le RAW donne UNE durée par prise). Sans `consumableDuration` → undefined
 *  (les ops durables suivent le contexte appelant — permanent pour un retrait d'État instantané). */
export function consumableUntilTime(
  item: Pick<ItemInstance, 'consumableDuration'>, now: number, target: Combatant, rng: RNG, cat: Catalogue = catalogueDuProcessus(),
): number | undefined {
  const d = item.consumableDuration;
  if (!d) return undefined;
  const duree = (f: Formula) => resolveFormula(f, target, rng, undefined, undefined, undefined, undefined, undefined, undefined, cat);
  const min = duree(d.minutes ?? 0) + duree(d.hours ?? 0) * 60 + duree(d.days ?? 0) * 24 * 60;
  return min > 0 ? now + min : undefined;
}

/** BAKE le Flow d'un consommable pour UN buveur : chaque feuille EffectOp est ciblée sur LUI
 *  (`on:'hero'`, `heroId`) et porte l'échéance, le libellé et l'entité source résolus (`untilTime`/`label`/`source`) — ainsi une
 *  branche de `test` SUSPENDUE (sérialisée dans un pending/meta) garde sa durée et sa source quel que
 *  soit l'exécuteur qui la reprend (`leafOpsCtx`). PUR — rend un NOUVEAU Flow, la donnée n'est pas mutée. */
export function bakeConsumableFlow(flow: Flow, heroId: string, untilTime: number | undefined, label: string, source?: EffectSource): Flow {
  const bake = (f: Flow): Flow => {
    switch (f.kind) {
      case 'effet': {
        const e: EffectOp = { ...f.effet, on: 'heros', heroId, label, ...(source ? { source } : {}), ...(untilTime != null ? { untilTime } : {}) };
        return { kind: 'effet', effet: e };
      }
      case 'sequence': return { kind: 'sequence', etapes: f.etapes.map(bake) };
      case 'si': return { kind: 'si', condition: f.condition, alors: bake(f.alors), ...(f.sinon ? { sinon: bake(f.sinon) } : {}) };
      case 'test': return { kind: 'test', test: structuredClone(f.test), reussite: bake(f.reussite), echec: bake(f.echec) };
      case 'choix': return { kind: 'choix', invite: f.invite, ...(f.coutEnAvantage != null ? { coutEnAvantage: f.coutEnAvantage } : {}), ...(f.prix ? { prix: f.prix } : {}), ...(f.icon ? { icon: f.icon } : {}), oui: bake(f.oui), ...(f.non ? { non: bake(f.non) } : {}) };
    }
  };
  return bake(flow);
}

/** Toutes les `GameOp` des feuilles d'un Flow de consommable (branches comprises) — pour les tests de
 *  données et les filtres (« cet objet enduit-il une arme ? » → cherche `augmentWeapon`). */
export function consumableOps(flow: Flow | undefined): GameOp[] {
  if (!flow) return [];
  const out: GameOp[] = [];
  walkFlow(flow, (n) => { if (n.kind === 'effet') out.push(...n.effet.ops); });
  return out;
}
