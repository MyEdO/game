/**
 * L'ATTÉNUATION des Dégâts subis (op passive `mitigateIncoming`), par les Traits du porteur comme par ses objets portés :
 * SEULE lecture, partagée par le coup d'arme (`woundsFromHit`), le Projectile magique (`evaluateMissile`), l'attaque
 * annulée (`incomingDamageNullified`) et l'absorption d'une touche (`hitModifiers`). Module FEUILLE : aucune dépendance
 * vers `ops`/`combat`. LDB 85 l.134 ; ADE II 04 l.481, l.483
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { talentDamageReduction } from './combatFeatures/dispatch';
import type { OpPassive } from './ops';
import { passifsDesObjetsPortes } from './passifsDObjet';
import type { Combatant, ItemInstance } from './types';

type OpDAttenuation = Extract<OpPassive, { op: 'mitigateIncoming' }>;
type Mode = OpDAttenuation['mode'];

/** Une atténuation de mode `M`, et l'objet porté qui la donne (absent : un Trait). */
export interface Attenuation<M extends Mode> {
  op: Extract<OpDAttenuation, { mode: M }>;
  objet?: ItemInstance;
}

/** Les atténuations de mode `mode` que portent les Traits et les objets portés ou tenus de `c`. */
export function attenuationsSubies<M extends Mode>(c: Combatant, mode: M, cat: Catalogue = catalogueDuProcessus()): Attenuation<M>[] {
  const estDuMode = (op: OpPassive): op is Extract<OpDAttenuation, { mode: M }> => op.op === 'mitigateIncoming' && op.mode === mode;
  return [
    ...(c.traits ?? []).flatMap((t) => (entreeDe('traits', t.id, cat)?.passive ?? []).filter(estDuMode).map((op) => ({ op }))),
    ...passifsDesObjetsPortes(c, cat).flatMap(({ objet, ops }) => ops.filter(estDuMode).map((op) => ({ op, objet }))),
  ];
}

/** Ce que `c` retranche des Dégâts de toute attaque subie : Robuste et ses atténuations de mode `degats`. LDB 10 l.1043 ;
 *  ADE II 04 l.483 */
export const reductionDesDegats = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): number =>
  attenuationsSubies(c, 'degats', cat).reduce((s, { op }) => s + op.amount, talentDamageReduction(c, cat));
