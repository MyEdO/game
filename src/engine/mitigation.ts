/**
 * L'ATTÉNUATION des Dégâts subis (op passive `mitigateIncoming`), par les Traits du porteur comme par ses objets portés :
 * SEULE lecture, partagée par le coup d'arme (`woundsFromHit`), le Projectile magique (`evaluateMissile`), l'op `wounds`,
 * l'attaque annulée (`incomingDamageNullified`) et l'absorption d'une touche (`hitModifiers`). Module FEUILLE : aucune
 * dépendance vers `ops`/`combat`. LDB 85 l.134 ; ADE II 04 l.468, l.481, l.483
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { featuresOf, talentDamageReduction } from './combatFeatures/dispatch';
import { groupesDe, groupMatch } from './groups';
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

/** L'attaque du porteur compte-t-elle comme `keyword` (op passive `attackKeyword`, par id) ? Magique/
 *  Démoniaque/Fabriqué → 'magic'. (La qualité d'arme 'magic' est vérifiée à part par `estMagique`.) */
export function attackHasKeyword(c: Combatant, keyword: 'magic', cat: Catalogue = catalogueDuProcessus()): boolean {
  for (const t of c.traits ?? []) for (const op of entreeDe('traits', t.id, cat)?.passive ?? []) if (op.op === 'attackKeyword' && op.keyword === keyword) return true;
  return false;
}

/** Les Dégâts entrants sur `defender` sont-ils NULLIFIÉS (`attenuationsSubies` de mode `nullify`) ?
 *  `unlessKeyword:'magic'` laisse passer ceux d'une source magique : l'`attacker` porte le mot-clé, ou `magique` (son
 *  arme, son Sort). LDB 85 l.134 */
export function incomingDamageNullified(defender: Combatant, attacker: Combatant | undefined, magique: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return attenuationsSubies(defender, 'nullify', cat)
    .some(({ op }) => !(op.unlessKeyword === 'magic' && (magique || (!!attacker && attackHasKeyword(attacker, 'magic', cat)))));
}

/** Ce que `c` retranche des Dégâts de toute attaque subie : Robuste et ses atténuations de mode `degats`. LDB 10 l.1043 ;
 *  ADE II 04 l.483 */
export const reductionDesDegats = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): number =>
  attenuationsSubies(c, 'degats', cat).reduce((s, { op }) => s + op.amount, talentDamageReduction(c, cat));

/** Les `blessures` que `auteur` inflige à `c`, divisées par la plus forte de ses atténuations qui visent un Groupe de
 *  l'auteur, arrondies au supérieur ; un Miracle `sort` qui blesse en inflige `blessuresDeMiracle` de plus.
 *  ADE II 04 l.468 ; CRB 021 l.316 */
export function blessuresInfligeesPar(auteur: Combatant | undefined, c: Combatant, nues: number, cat: Catalogue = catalogueDuProcessus(), sort?: string): number {
  if (!auteur || auteur.id === c.id) return nues;
  const deMiracle = nues > 0 && entreeDe('spells', sort, cat)?.family === 'invocation';
  const blessures = deMiracle ? featuresOf(auteur, cat).reduce((n, { def, ctx }) => n + (def.blessuresDeMiracle ?? 0) * ctx.level, nues) : nues;
  const par = attenuationsSubies(c, 'diviser', cat)
    .reduce((max, { op }) => (op.par > max && groupMatch(op.groupe.id, groupesDe(auteur, cat), cat) ? op.par : max), 1);
  return Math.ceil(blessures / par);
}
