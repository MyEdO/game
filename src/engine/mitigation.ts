/**
 * L'ATTÉNUATION des Dégâts subis (op passive `mitigateIncoming`), par les Traits du porteur, ses objets portés et ses effets actifs :
 * SEULE lecture, partagée par le coup d'arme (`woundsFromHit`), le Projectile magique (`evaluateMissile`), l'op `wounds`,
 * l'attaque annulée (`incomingDamageNullified`) et l'absorption d'une touche (`hitModifiers`). Module FEUILLE : aucune
 * dépendance vers `ops`/`combat`. LDB 85 l.134 ; ADE II 21 l.466, l.479, l.481
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonus, effectiveChar } from './characteristics';
import { isPrayerFamily } from './combatFeatures/types';
import { featuresOf, talentDamageReduction } from './combatFeatures/dispatch';
import { groupesDe, groupMatch } from './groups';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { traitsSansTirage, type TraitList } from './statEntry';
import { indiceSurLeProfil, resolveFormula } from './formule';
import { passifsPosesSur, traitsAgissants } from './suspension';
import { immunityTypes } from './traits/dispatch';
import type { Combatant, ItemInstance, Weapon } from './types';

type OpDAttenuation = Extract<OpPassive, { op: 'mitigateIncoming' }>;
type Mode = OpDAttenuation['mode'];

/** Une atténuation de mode `M`, et l'objet porté qui la donne (absent : un Trait, un effet actif ou une aura). */
export interface Attenuation<M extends Mode> {
  op: Extract<OpDAttenuation, { mode: M }>;
  objet?: ItemInstance;
}

/** Une atténuation de Dégâts qu'un Test du porteur obtient. VDM 69 l.50 */
export type AmortiParTest = Attenuation<'degats'>['op'] & { test: object };

/** Les atténuations de mode `mode` que portent les Traits et les objets portés ou tenus de `c`, ou que posent sur lui ses effets
 *  actifs et les auras subies (`passifsPosesSur`). MDG 50 l.49 ; VDM 39 l.74 */
export function attenuationsSubies<M extends Mode>(c: Combatant, mode: M, cat: Catalogue = catalogueDuProcessus()): Attenuation<M>[] {
  const estDuMode = (op: OpPassive): op is Extract<OpDAttenuation, { mode: M }> => op.op === 'mitigateIncoming' && op.mode === mode;
  return [
    ...traitsAgissants(c).flatMap((t) => (entreeDe('traits', t.id, cat)?.passive ?? []).filter(estDuMode).map((op) => ({ op }))),
    ...passifsDesObjetsPortes(c, cat).flatMap(({ objet, ops }) => ops.filter(estDuMode).map((op) => ({ op, objet }))),
    ...passifsPosesSur(c).flatMap((op) => (estDuMode(op as OpPassive) ? [{ op: op as Extract<OpDAttenuation, { mode: M }> }] : [])),
  ];
}

/** L'attaque du porteur compte-t-elle comme `keyword` (op passive `attackKeyword`, par id) ? Magique/
 *  Démoniaque/Fabriqué → 'magic'. (La qualité d'arme 'magic' est vérifiée à part par `estMagique`.) */
export function attackHasKeyword(c: Combatant, keyword: 'magic', cat: Catalogue = catalogueDuProcessus()): boolean {
  for (const t of traitsAgissants(c)) for (const op of entreeDe('traits', t.id, cat)?.passive ?? []) if (op.op === 'attackKeyword' && op.keyword === keyword) return true;
  return false;
}

/** Ce que l'atténuation juge de ce qui blesse : les Types de ses Dégâts, s'il est magique, d'où il vient, la matière de l'arme, l'État qui blesse, et qui frappe. */
export interface SourceDeDegats { types: readonly string[]; magique: boolean; provenance: Weapon['type'] | 'sort' | 'priere' | 'autre'; matiere?: Weapon['matiere']; etat?: string; attaquant?: Combatant }

type Portee = NonNullable<Extract<OpDAttenuation, { mode: 'degats' }>['contre']>;

/** Les provenances d'une source que nomme chaque valeur de `contre.provenance`. DPG 34 l.149 ; VDM 27 l.242 */
const PROVENANCES: Record<NonNullable<Portee['provenance']>, readonly SourceDeDegats['provenance'][]> = {
  coup: ['melee', 'distance'], distanceOuSort: ['distance', 'sort'], autre: ['autre'],
};

/** L'atténuation de portée `contre` joue-t-elle contre `source` ? Sans portée, contre tout ; contre une source inconnue, elle
 *  seule. L'attaque d'un porteur du Trait Magique est magique (`attackHasKeyword`). LDB 85 l.134 */
export function joueContre(contre: Portee | undefined, source: SourceDeDegats | undefined, cat: Catalogue): boolean {
  if (!contre || !source) return !contre;
  const magique = source.magique || (!!source.attaquant && attackHasKeyword(source.attaquant, 'magic', cat));
  return (!contre.types || contre.types.some((t) => source.types.includes(t)))
    && !contre.saufTypes?.some((t) => source.types.includes(t))
    && (!contre.matiere || contre.matiere === source.matiere)
    && (!contre.etat || contre.etat.id === source.etat)
    && (contre.magique === undefined || contre.magique === magique)
    && (!contre.provenance || PROVENANCES[contre.provenance].includes(source.provenance));
}

/** Les Types par lesquels une Immunité juge `source` : aucun pour un coup d'arme ; ceux de son Domaine pour un Sort qui en a,
 *  à défaut les siens ; et `magique` pour ce qui l'est. LDB 85 l.174 ; ZI 35 l.27 ; VDM 61 l.25 */
function typesJugesParLImmunite(source: SourceDeDegats, cat: Catalogue): readonly string[] {
  if (PROVENANCES.coup.includes(source.provenance)) return [];
  const duDomaine = source.types.filter((t) => entreeDe('damageTypes', t, cat)?.domain);
  return [...(duDomaine.length ? duDomaine : source.types), ...(source.magique ? ['magique'] : [])];
}

/** Les Dégâts de `source` sur `defender` sont-ils NULLIFIÉS, par une atténuation (`attenuationsSubies` de mode `nullify`) ou,
 *  hors d'un coup d'arme, par une Immunité à leur Type (`immunityTypes`) ? `source` inconnue : par ce qui annule tout.
 *  LDB 85 l.134, l.174 ; VDM 69 l.271 */
export function incomingDamageNullified(defender: Combatant, source: SourceDeDegats | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return attenuationsSubies(defender, 'nullify', cat).some(({ op }) => joueContre(op.contre, source, cat))
    || (!!source && typesJugesParLImmunite(source, cat).some((t) => immunityTypes(defender, cat).includes(t)));
}

/** Les Traits de sauvegarde que ses effets donnent à `c` contre `source`. LDB 48 l.260 ; CRB 071 l.153 */
export const traitsContre = (c: Combatant, source: SourceDeDegats, cat: Catalogue): TraitList =>
  attenuationsSubies(c, 'sauvegarde', cat).flatMap(({ op }) => (joueContre(op.contre, source, cat) ? traitsSansTirage([op.trait], { id: c.id, indice: indiceSurLeProfil(c, cat) }, cat) : []));

/** Le Sort `sort` est-il un Sort, non une Prière ? DPG 34 l.149 */
export const vientDUnSort = (sort: string | undefined, cat: Catalogue): boolean => {
  const fiche = entreeDe('spells', sort, cat);
  return !!fiche && !isPrayerFamily(fiche.famille);
};

/** Le Bonus d'Endurance que `c` oppose aux Dégâts de `source` : le sien, et ce que ses effets y ajoutent ou en ôtent ; d'une source
 *  inconnue, sans ceux qui en désignent une. VDM 75 l.176, l.487 ; VDM 61 l.25 */
export const bonusContreLesDegats = (c: Combatant, cat: Catalogue, source?: SourceDeDegats): number =>
  Math.max(0, attenuationsSubies(c, 'degats', cat).filter(({ op }) => op.surLeBonusDEndurance && joueContre(op.contre, source, cat))
    .reduce((n, { op }) => n + resolveFormula(op.amount, c, undefined, undefined, undefined, undefined, undefined, {}, cat), bonus(effectiveChar(c, 'endurance', cat))));

/** Les Dégâts `degats` de `source` que `c` subit : d'une attaque, moins Robuste et ses atténuations de mode `degats` ; d'une
 *  autre perte (`horsAttaque`), moins celles qui la désignent. `sansBlessure` : à 0, ils ne blessent pas. LDB 10 l.1039 ;
 *  ADE II 21 l.481 ; LSS 05 l.53 ; DPG 34 l.149, l.201 */
export function degatsReduits(c: Combatant, degats: number, source: SourceDeDegats, cat: Catalogue, horsAttaque = false): { degats: number; sansBlessure: boolean } {
  const jouent = attenuationsSubies(c, 'degats', cat).filter(({ op }) => !op.test && !op.surLeBonusDEndurance && (!horsAttaque || !!op.contre) && joueContre(op.contre, source, cat));
  const reste = jouent.reduce((n, { op }) => n - resolveFormula(op.amount, c, undefined, undefined, undefined, undefined, undefined, {}, cat), degats - (horsAttaque ? 0 : talentDamageReduction(c, cat)));
  return { degats: reste, sansBlessure: reste <= 0 && jouent.some(({ op }) => op.coupNulSansBlessure) };
}

/** Ce qu'un Test de `c` retranche des Dégâts d'un coup de `source`, à jouer par la porte des jets. VDM 69 l.50 */
export const amortiParTestDe = (c: Combatant, source: SourceDeDegats, cat: Catalogue): AmortiParTest | undefined =>
  attenuationsSubies(c, 'degats', cat).flatMap(({ op }) => (op.test && joueContre(op.contre, source, cat) ? [{ ...op, test: op.test }] : []))[0];

/** Le Sort `sort` est-il un Miracle ? */
export const estUnMiracle = (sort: string | undefined, cat: Catalogue): boolean => entreeDe('spells', sort, cat)?.famille === 'invocation';

/** Ce que les Talents de `auteur` ajoutent, par niveau, aux Dégâts ou aux Blessures d'un Miracle qui frappe un autre que lui. LDB 10 l.552 ;
 *  CRB 021 l.316 */
export const bonusDeMiracle = (auteur: Combatant, champ: 'degatsDeMiracle' | 'blessuresDeMiracle', cat: Catalogue): number =>
  featuresOf(auteur, cat).reduce((n, { def, ctx }) => n + (def[champ] ?? 0) * ctx.level, 0);

/** Les `blessures` que `auteur` inflige à `c`, divisées par la plus forte de ses atténuations qui visent un Groupe de
 *  l'auteur, arrondies au supérieur, puis bornées à son plafond ; un Miracle `sort` qui blesse en inflige
 *  `blessuresDeMiracle` de plus. ADE II 21 l.466 ; DPG 34 l.173 ; CRB 021 l.316 */
export function blessuresInfligeesPar(auteur: Combatant | undefined, c: Combatant, nues: number, cat: Catalogue = catalogueDuProcessus(), sort?: string): number {
  const plafond = Math.min(...attenuationsSubies(c, 'plafond', cat).map(({ op }) => op.blessures));
  if (!auteur || auteur.id === c.id) return Math.min(plafond, nues);
  const blessures = nues > 0 && estUnMiracle(sort, cat) ? nues + bonusDeMiracle(auteur, 'blessuresDeMiracle', cat) : nues;
  const par = attenuationsSubies(c, 'diviser', cat)
    .reduce((max, { op }) => (op.par > max && groupMatch(op.groupe.id, groupesDe(auteur, cat), cat) ? op.par : max), 1);
  return Math.min(plafond, Math.ceil(blessures / par));
}

/** Les `blessures` d'un coup, moins le Bonus d'Endurance qu'un amorti compte une seconde fois, jusqu'à une, puis celles que
 *  l'objet de la cible en retranche ; celles que l'attaquant rend s'y ajoutent s'il en reste. ADE II 21 l.479 ; LSS 42 l.65 ;
 *  DSLF 024 l.11 */
export const blessuresApresAbsorption = (blessures: number, { absorption = 0, amorti = 0, report = 0 }: { absorption?: number; amorti?: number; report?: number }): number => {
  const reste = Math.max(0, Math.max(Math.min(1, blessures), blessures - amorti) - absorption);
  return reste && reste + report;
};
