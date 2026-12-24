/**
 * L'ATTÉNUATION des Dégâts subis (op passive `mitigateIncoming`), par les Traits du porteur, ses objets portés et les effets qui agissent sur lui :
 * SEULE lecture, partagée par le coup d'arme (`woundsFromHit`), le Projectile magique (`evaluateMissile`), l'op `wounds`,
 * l'attaque annulée (`incomingDamageNullified`) et l'absorption d'une touche (`hitModifiers`). Module FEUILLE : aucune
 * dépendance vers `ops`/`combat`. LDB 85 l.134 ; ADE II 04 l.468, l.481, l.483
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { talentDamageReduction } from './combatFeatures/dispatch';
import { groupesDe, groupMatch } from './groups';
import type { OpPassive } from './ops';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { effetsAgissants } from './suspension';
import type { ActiveEffect, Combatant, ItemInstance } from './types';

type OpDAttenuation = Extract<OpPassive, { op: 'mitigateIncoming' }>;
type Mode = OpDAttenuation['mode'];

/** Une atténuation de mode `M`, et l'objet porté ou l'effet qui la donne (absents : un Trait). */
export interface Attenuation<M extends Mode> {
  op: Extract<OpDAttenuation, { mode: M }>;
  objet?: ItemInstance;
  effet?: ActiveEffect;
}

/** Les atténuations de mode `mode` que portent les Traits, les objets portés ou tenus et les effets agissants de `c`. */
export function attenuationsSubies<M extends Mode>(c: Combatant, mode: M, cat: Catalogue = catalogueDuProcessus()): Attenuation<M>[] {
  const estDuMode = (op: OpPassive): op is Extract<OpDAttenuation, { mode: M }> => op.op === 'mitigateIncoming' && op.mode === mode;
  return [
    ...(c.traits ?? []).flatMap((t) => (entreeDe('traits', t.id, cat)?.passive ?? []).filter(estDuMode).map((op) => ({ op }))),
    ...passifsDesObjetsPortes(c, cat).flatMap(({ objet, ops }) => ops.filter(estDuMode).map((op) => ({ op, objet }))),
    ...effetsAgissants(c).flatMap((effet) => (effet.passive ?? []).filter(estDuMode).map((op) => ({ op, effet }))),
  ];
}

/** Les Dégâts de Types `types` que `c` subit, venus de magie ou non, sont-ils annulés par une atténuation bornée à l'un d'eux ?
 *  LDB 48 l.262 ; CRB 071 l.147 */
export const typeAnnule = (c: Combatant, types: readonly string[], magique: boolean, cat: Catalogue = catalogueDuProcessus()): boolean =>
  attenuationsSubies(c, 'nullify', cat).some(({ op }) => !!op.types?.some((t) => types.includes(t)) && !(op.unlessKeyword === 'magic' && magique));

/** Ce que `c` retranche des Dégâts de toute attaque subie : Robuste et ses atténuations de mode `degats`. LDB 10 l.1043 ;
 *  ADE II 04 l.483 */
export const reductionDesDegats = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): number =>
  attenuationsSubies(c, 'degats', cat).reduce((s, { op }) => s + op.amount, talentDamageReduction(c, cat));

/** Les `blessures` que `auteur` inflige à `c`, divisées par la plus forte de ses atténuations qui visent un Groupe de
 *  l'auteur, arrondies au supérieur. ADE II 04 l.468 */
export function blessuresInfligeesPar(auteur: Combatant | undefined, c: Combatant, blessures: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (!auteur || auteur.id === c.id) return blessures;
  const par = attenuationsSubies(c, 'diviser', cat)
    .reduce((max, { op }) => (op.par > max && groupMatch(op.groupe.id, groupesDe(auteur, cat), cat) ? op.par : max), 1);
  return Math.ceil(blessures / par);
}
