/**
 * L'ATTÉNUATION des Dégâts subis (op passive `mitigateIncoming`), par les Traits du porteur comme par ses objets portés :
 * SEULE lecture, partagée par le coup d'arme (`woundsFromHit`), le Projectile magique (`evaluateMissile`), l'op `wounds`,
 * l'attaque annulée (`incomingDamageNullified`) et l'absorption d'une touche (`hitModifiers`). Module FEUILLE : aucune
 * dépendance vers `ops`/`combat`. LDB 85 l.134 ; ADE II 04 l.468, l.481, l.483
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isPrayerFamily } from './combatFeatures/types';
import { featuresOf, talentDamageReduction } from './combatFeatures/dispatch';
import { groupesDe, groupMatch } from './groups';
import type { OpPassive } from './ops';
import { passifsDesObjetsPortes } from './passifsDObjet';
import type { Combatant, ItemInstance } from './types';

type OpDAttenuation = Extract<OpPassive, { op: 'mitigateIncoming' }>;
type Mode = OpDAttenuation['mode'];

/** Une atténuation de mode `M`, et l'objet porté qui la donne (absent : un Trait ou une aura). */
export interface Attenuation<M extends Mode> {
  op: Extract<OpDAttenuation, { mode: M }>;
  objet?: ItemInstance;
}

/** Les atténuations de mode `mode` que portent les Traits et les objets portés ou tenus de `c`, ou que projettent sur lui les auras
 *  subies (`passifsProjetes`). MDG 10 l.278 */
export function attenuationsSubies<M extends Mode>(c: Combatant, mode: M, cat: Catalogue = catalogueDuProcessus()): Attenuation<M>[] {
  const estDuMode = (op: OpPassive): op is Extract<OpDAttenuation, { mode: M }> => op.op === 'mitigateIncoming' && op.mode === mode;
  return [
    ...(c.traits ?? []).flatMap((t) => (entreeDe('traits', t.id, cat)?.passive ?? []).filter(estDuMode).map((op) => ({ op }))),
    ...passifsDesObjetsPortes(c, cat).flatMap(({ objet, ops }) => ops.filter(estDuMode).map((op) => ({ op, objet }))),
    ...(c.passifsProjetes ?? []).flatMap(({ op }) => (estDuMode(op) ? [{ op }] : [])),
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

/** Ce que l'atténuation juge de ce qui blesse : les Types de ses Dégâts, et s'il vient de loin ou d'un Sort (hors Prière). */
export interface SourceDeDegats { types: readonly string[]; distanceOuSort: boolean }

/** Le Sort `sort` est-il un Sort, non une Prière ? DPG 34 l.149 */
export const vientDUnSort = (sort: string | undefined, cat: Catalogue): boolean => {
  const fiche = entreeDe('spells', sort, cat);
  return !!fiche && !isPrayerFamily(fiche.family);
};

/** Ces atténuations de mode `degats` jouent contre `source` ; `designees` : les seules qui visent un Type ou une provenance. */
const contre = (c: Combatant, source: SourceDeDegats, designees: boolean, cat: Catalogue): Attenuation<'degats'>[] =>
  attenuationsSubies(c, 'degats', cat).filter(({ op }) => (!op.contre || source.distanceOuSort) && (!op.typeDeDegats || source.types.includes(op.typeDeDegats.id))
    && (!designees || !!op.contre || !!op.typeDeDegats));

/** Les Dégâts `degats` de `source` que `c` subit : d'une attaque, moins Robuste et ses atténuations de mode `degats` ; d'une
 *  autre perte (`horsAttaque`), moins celles qui la désignent. `sansBlessure` : à 0, ils ne blessent pas. LDB 10 l.1043 ;
 *  ADE II 04 l.483 ; LSS 05 l.53 ; DPG 34 l.149, l.201 */
export function degatsReduits(c: Combatant, degats: number, source: SourceDeDegats, cat: Catalogue, horsAttaque = false): { degats: number; sansBlessure: boolean } {
  const jouent = contre(c, source, horsAttaque, cat);
  const reste = jouent.reduce((n, { op }) => n - op.amount, degats - (horsAttaque ? 0 : talentDamageReduction(c, cat)));
  return { degats: reste, sansBlessure: reste <= 0 && jouent.some(({ op }) => op.coupNulSansBlessure) };
}

/** Les `blessures` que `auteur` inflige à `c`, divisées par la plus forte de ses atténuations qui visent un Groupe de
 *  l'auteur, arrondies au supérieur, puis bornées à son plafond ; un Miracle `sort` qui blesse en inflige
 *  `blessuresDeMiracle` de plus. ADE II 04 l.468 ; DPG 34 l.173 ; CRB 021 l.316 */
export function blessuresInfligeesPar(auteur: Combatant | undefined, c: Combatant, nues: number, cat: Catalogue = catalogueDuProcessus(), sort?: string): number {
  const plafond = Math.min(...attenuationsSubies(c, 'plafond', cat).map(({ op }) => op.blessures));
  if (!auteur || auteur.id === c.id) return Math.min(plafond, nues);
  const deMiracle = nues > 0 && entreeDe('spells', sort, cat)?.family === 'invocation';
  const blessures = deMiracle ? featuresOf(auteur, cat).reduce((n, { def, ctx }) => n + (def.blessuresDeMiracle ?? 0) * ctx.level, nues) : nues;
  const par = attenuationsSubies(c, 'diviser', cat)
    .reduce((max, { op }) => (op.par > max && groupMatch(op.groupe.id, groupesDe(auteur, cat), cat) ? op.par : max), 1);
  return Math.min(plafond, Math.ceil(blessures / par));
}

/** Les `blessures` d'un coup, moins le Bonus d'Endurance qu'un amorti compte une seconde fois, jusqu'à une, puis celles que
 *  l'objet de la cible en retranche ; celles que l'attaquant rend s'y ajoutent s'il en reste. ADE II 04 l.481 ; LSS 42 l.65 ;
 *  DSLF 024 l.11 */
export const blessuresApresAbsorption = (blessures: number, { absorption = 0, amorti = 0, report = 0 }: { absorption?: number; amorti?: number; report?: number }): number => {
  const reste = Math.max(0, Math.max(Math.min(1, blessures), blessures - amorti) - absorption);
  return reste && reste + report;
};
