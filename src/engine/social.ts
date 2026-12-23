/** LDB 08. */
import { ECHELONS_DE_STATUT, libelleDEchelon, libelleDuStatut, type Status } from './money';
import { rollDice, type RNG } from './dice';
import { findTableEntry } from './tables';
import type { RangeeDe } from '../data/schemas/rangees';
import type * as reactionAuStatut from '../data/schemas/defs/reaction-au-statut';
import { deDeReactionAuStatut, deDuCapricieux } from '../data/schemas/catalogue/social';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { t } from '../i18n';
import type { FlowTest } from './flowCore';
import { RULE_REF } from './ruleRefs';
import type { ActiveEffect, Combatant, EffectSource, ModLine } from './types';
import { avecSigne } from '../lib/avecSigne';
import type { IdDeRegion } from '../lib/idDeLieu';
import { effetsAgissants, type EffetSuspendable } from './suspension';

/** Ce que lisent les Statuts d'un personnage : carrière, niveau, effets actifs (forme structurelle, que la
 *  Condition PARTY-level `status` de `flowCore.ts` partage avec `Combatant`). */
export interface PorteurDeStatut {
  career?: string;
  careerLevel?: number;
  activeEffects?: readonly (EffetSuspendable & Pick<ActiveEffect, 'statusMod' | 'echelonMod' | 'passive' | 'identite'>)[];
}

/** Statut d'un personnage dont la carrière ou le niveau est introuvable dans la donnée. */
const STATUT_SANS_CARRIERE: Status = { tier: 'bronze', standing: 1 };

/** Statut TENU : celui du niveau de carrière atteint (`CareerLevelData.status`), brique d'`actorStatus`. LDB 08 l.9 */
export function statutTenu(c: PorteurDeStatut, cat: Catalogue = catalogueDuProcessus()): Status {
  return niveauTenu(c, cat)?.status ?? STATUT_SANS_CARRIERE;
}

/** Le Niveau de sa Carrière que tient `c`, ou `undefined` sans Carrière connue. LDB 08 l.9 */
const niveauTenu = (c: PorteurDeStatut, cat: Catalogue): EntreeDuDataset<'careerLevels'> | undefined =>
  (entreeDe('careers', c.career, cat) ? levelsForCareer(c.career ?? '', cat)[Math.max(0, (c.careerLevel ?? 1) - 1)] : undefined);

/** Les Standings d'un Échelon. LDB 08 l.9 */
const STANDINGS_PAR_ECHELON = 5;

/** Le Statut `statut` décalé de `delta` Points de Standing ; vers le haut, sans changement d'Échelon.
 *  LDB 08 l.9, l.101 */
export function decalerLeStatut(statut: Status, delta: number): Status {
  if (delta >= 0) return { tier: statut.tier, standing: statut.standing + delta };
  let { tier, standing } = statut;
  for (let i = 0; i > delta && standing > 0; i--) {
    standing -= 1;
    const rang = ECHELONS_DE_STATUT.indexOf(tier);
    if (standing === 0 && rang > 0) {
      tier = ECHELONS_DE_STATUT[rang - 1];
      standing = STANDINGS_PAR_ECHELON;
    }
  }
  return { tier, standing };
}

/** Statut EFFECTIF : le Statut de carrière décalé de la SOMME des `statusMod` actifs, puis des Échelons perdus
 *  (`echelonMod`), jusqu'au plus bas. SEUL lecteur du Statut d'un personnage. LDB 08 l.101, LDB 23 l.234 ; CRB 048 l.206 */
export function actorStatus(c: PorteurDeStatut, cat: Catalogue = catalogueDuProcessus()): Status {
  const effets = effetsAgissants(c);
  const { tier, standing } = decalerLeStatut(statutTenu(c, cat), effets.reduce((s, e) => s + (e.statusMod ?? 0), 0));
  const rang = Math.max(0, ECHELONS_DE_STATUT.indexOf(tier) + effets.reduce((s, e) => s + (e.echelonMod ?? 0), 0));
  return { tier: ECHELONS_DE_STATUT[rang], standing };
}

/** Le Statut effectif de `c` à un Test social de la Compétence `competence` : `actorStatus`, relevé des Échelons que ses
 *  effets lui comptent à ce Test (op passive `statutAuxTests`), au plus haut. Salzenmund 65 l.90 */
export function statutAuTest(c: PorteurDeStatut, competence: string, cat: Catalogue = catalogueDuProcessus()): Status {
  const { tier, standing } = actorStatus(c, cat);
  const releve = effetsAgissants(c).flatMap((e) => e.passive ?? []).reduce((n, o) => (o.op === 'statutAuxTests' && o.competences.some((x) => x === competence) ? n + o.echelons : n), 0);
  return { tier: ECHELONS_DE_STATUT[Math.min(ECHELONS_DE_STATUT.length - 1, ECHELONS_DE_STATUT.indexOf(tier) + releve)], standing };
}

/** Le sens où une Activité change le Statut d'un héros. DSLF 040 l.37 */
export type SensDuStatut = 'relever' | 'rabaisser';

/** Les instances des Talents de `c` qui lui prêtent une identité (`TalentData.identite`). LDB 10 l.570 */
const talentsDIdentite = (c: Pick<Combatant, 'talents'>, cat: Catalogue) => c.talents.filter((x) => entreeDe('talents', x.talentId, cat)?.identite);

/** Les identités qu'un Talent de `c` lui prête (`TalentData.identite`), à l'interlude seulement sous `interlude` : la Carrière
 *  de sa spécialisation, au Niveau que `c` tient dans la sienne (valeur maison). LDB 10 l.570 ; CRB 021 l.574-576 */
export const identitesDuTalent = (c: Pick<Combatant, 'talents' | 'careerLevel'>, cat: Catalogue, interlude = false): EntreeDuDataset<'careerLevels'>[] =>
  talentsDIdentite(c, cat).filter((x) => !interlude || entreeDe('talents', x.talentId, cat)?.identite === 'interlude').flatMap((x) => niveauTenu({ career: x.spec, careerLevel: c.careerLevel }, cat) ?? []);

/** Les Statuts d'emprunt que `c` peut compter à un Test social dans la région de lignée `ici` : ceux de ses identités
 *  établies là (op `identiteDEmprunt`), partout s'il en a le Talent, et ceux que ce Talent lui prête (`identitesDuTalent`).
 *  LDB 10 l.568-570 ; DSLF 040 l.29 */
export function identitesDEmprunt(c: Pick<Combatant, 'activeEffects' | 'talents' | 'careerLevel'>, ici: readonly IdDeRegion[], cat: Catalogue): Status[] {
  const partout = talentsDIdentite(c, cat).length > 0;
  return [
    ...identitesDuTalent(c, cat).map((n) => n.status),
    ...effetsAgissants(c).flatMap(({ identite }) => (identite && (partout || (identite.region === undefined ? !ici.length : ici.includes(identite.region))) ? [identite.statut] : [])),
  ];
}

/** Le rang du Statut `s` sur l'échelle de tous les Standings, Échelon après Échelon (`decalerLeStatut`). LDB 08 l.9, l.101 */
const rangDeStatut = (s: Status): number => ECHELONS_DE_STATUT.indexOf(s.tier) * STANDINGS_PAR_ECHELON + s.standing;
/** Les Standings qui séparent `sien` de `vise`, plus haut ; 0 s'il ne l'est pas. DSLF 040 l.29 */
export const standingsAGravir = (sien: Status, vise: Status): number => Math.max(0, rangDeStatut(vise) - rangDeStatut(sien));

/** Source des Standings perdus aux devoirs du rang (`perdreUnStanding`). CRB 048 l.19 */
export const CHARGES_DU_POUVOIR: EffectSource = { kind: 'regle', id: 'charges-du-pouvoir' };

const standingPerdu = (e: ActiveEffect): boolean => e.source?.kind === CHARGES_DU_POUVOIR.kind && e.source.id === CHARGES_DU_POUVOIR.id;

/** Les Standings que `c` a perdus aux devoirs du rang, et qu'il n'a pas regagnés. CRB 048 l.19 */
export const standingsPerdus = (c: Pick<Combatant, 'activeEffects'>): number => (c.activeEffects ?? []).filter(standingPerdu).length;

/** `c` perd un Standing pour de bon dans son Échelon ; le perdre jusqu'à 0 le fait redescendre d'un Niveau de sa
 *  carrière, sans PX, et la perte est soldée. Rend le Niveau d'arrivée d'une redescente, sinon `null`. Mute `c`.
 *  CRB 048 l.19-25 */
export function perdreUnStanding(c: Combatant, label: string, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (statutTenu(c, cat).standing - standingsPerdus(c) - 1 > 0) {
    c.activeEffects = [...(c.activeEffects ?? []), { label, bonus: 0, duration: { scale: 'permanent' }, statusMod: -1, source: { ...CHARGES_DU_POUVOIR } }];
    return null;
  }
  c.activeEffects = (c.activeEffects ?? []).filter((e) => !standingPerdu(e));
  c.careerLevel = Math.max(1, (c.careerLevel ?? 1) - 1);
  return c.careerLevel;
}

/** `c` regagne un des Standings perdus aux devoirs du rang, s'il en a perdu. Mute `c`. CRB 048 l.19 */
export function regagnerUnStanding(c: Combatant): boolean {
  const i = (c.activeEffects ?? []).findIndex(standingPerdu);
  if (i < 0) return false;
  c.activeEffects = c.activeEffects!.filter((_, j) => j !== i);
  return true;
}

function ecartDEchelon(actor: Status, target: Status): number {
  return ECHELONS_DE_STATUT.indexOf(actor.tier) - ECHELONS_DE_STATUT.indexOf(target.tier);
}

/** LDB 08 l.9-11. */
function ecartDeStatut(actor: Status, target: Status): number {
  return ecartDEchelon(actor, target) || actor.standing - target.standing;
}

/** LDB 08 l.9-11. */
export function statusMeets(actual: Status, need: Status): boolean {
  return ecartDeStatut(actual, need) >= 0;
}

/** Le Statut qu'une source de gains fait compter ; `impose`, il se compte même sous celui du héros. LSS 41 l.9 */
export type StatutDesGains = Status & { impose?: true };

/** Le Statut auquel se comptent les gains d'un héros de Statut `sien` : `statut` quand il passe le sien ou s'impose, sinon
 *  le sien. PUR. LDB 08 l.110 ; ADE3 06 l.40 ; Lustria 88 l.52 ; LSS 41 l.9 */
export const statutDesGains = (sien: Status, statut: StatutDesGains | undefined): Status => (statut && (statut.impose || !statusMeets(sien, statut)) ? statut : sien);

/** Un tirage sur la table Capricieux (MSRC 15 l.151-159) : le jet et le modificateur de DR de sa rangée. PUR. */
export function tirerLeCapricieux(rng: RNG, cat: Catalogue = catalogueDuProcessus()): { roll: number; dr: number } {
  const roll = rollDice(deDuCapricieux(cat), rng);
  return { roll, dr: findTableEntry(collectionDuCatalogue('tableauCapricieux', cat), roll).dr };
}

type LigneDeReactionAuStatut = RangeeDe<typeof reactionAuStatut>;

/** L'issue d'un tirage de Réaction au Statut. */
export type IssueDeReaction = LigneDeReactionAuStatut['issue'];

/** Un tirage sur la table de Réaction au Statut (LDB 08 l.40-46) : l'issue de sa rangée. PUR. */
export function tirerLaReactionAuStatut(rng: RNG, cat: Catalogue = catalogueDuProcessus()): IssueDeReaction {
  const roll = rollDice(deDeReactionAuStatut(cat), rng);
  return findTableEntry(collectionDuCatalogue('reactionAuStatut', cat), roll).issue;
}

type IdDeCompetence = NonNullable<FlowTest['skill']>['id'];
type AvisSurLeStatut = FlowTest['avisSurLeStatut'];
type ModDeBase = (actor: Status, target: Status, mendicite: boolean, cat: Catalogue) => number;

const PAS_DU_STATUT = 10;

const MOD_DE_BASE_DU_STATUT = {
  /** LDB 08 l.57/63. */
  charme: (actor, target, mendicite, cat) => {
    if (mendicite) return PAS_DU_STATUT;
    const ecart = regle('social-statut-meme-echelon', cat) ? ecartDeStatut(actor, target) : ecartDEchelon(actor, target);
    return ecart === 0 ? 0 : Math.sign(ecart) * PAS_DU_STATUT;
  },
  /** LDB 08 l.73. */
  intimidation: (actor, target) => ecartDeStatut(actor, target) > 0 ? PAS_DU_STATUT : 0,
  /** LDB 08 l.77. */
  ragot: (actor, target) => ecartDEchelon(actor, target) === 0 ? 0 : -PAS_DU_STATUT,
  /** LDB 08 l.83. */
  commandement: (actor, target) => Math.max(0, ecartDEchelon(actor, target)) * PAS_DU_STATUT,
} satisfies Partial<Record<IdDeCompetence, ModDeBase>>;

type CompetenceDeStatut = keyof typeof MOD_DE_BASE_DU_STATUT;

export function estUneCompetenceDeStatut(id: IdDeCompetence | undefined): id is CompetenceDeStatut {
  return id !== undefined && Object.prototype.hasOwnProperty.call(MOD_DE_BASE_DU_STATUT, id);
}

/** LDB 08 l.44-46/59. */
const MOD_SOUS_LA_REACTION: Record<IssueDeReaction, (base: number, competence: CompetenceDeStatut, avis: AvisSurLeStatut, cat: Catalogue) => number> = {
  'braver-le-statut': () => 0,
  'reactions-classiques': (base) => base,
  'opinions-extremes': (base, competence, avis, cat) => {
    if (competence === 'charme') return base === 0 ? 0 : -base;
    const avisEffectif = avis ?? regle('social-opinions-extremes-avis-par-defaut', cat);
    if (avisEffectif === 'favorable') return base + PAS_DU_STATUT;
    if (avisEffectif === 'hostile') return base - PAS_DU_STATUT;
    return base;
  },
};

/** LDB 08 l.46/57/59/63/73/77/83. */
export function ligneDeStatut(
  competence: CompetenceDeStatut,
  actor: Status,
  target: Status,
  { begging, reaction, avisSurLeStatut }: Pick<FlowTest, 'begging' | 'avisSurLeStatut'> & { reaction?: IssueDeReaction } = {},
  cat: Catalogue = catalogueDuProcessus(),
): ModLine | undefined {
  const mendicite = competence === 'charme' && !!begging && regle('social-mendicite-statut', cat)
    && actor.tier === 'bronze' && target.tier === 'argent';
  const calculerLaBase: ModDeBase = MOD_DE_BASE_DU_STATUT[competence];
  const base = calculerLaBase(actor, target, mendicite, cat);
  const value = reaction ? MOD_SOUS_LA_REACTION[reaction](base, competence, avisSurLeStatut, cat) : base;
  if (!value) return undefined;

  const ecart = ecartDeStatut(actor, target);
  const cmp = mendicite || ecart > 0 ? '>' : ecart < 0 ? '<' : '=';
  const side = actor.tier === target.tier
    ? `${libelleDuStatut(actor)}${cmp}${target.standing}`
    : `${libelleDEchelon(actor.tier)}${cmp}${libelleDEchelon(target.tier)}`;
  const label = t('social.statusMod', {
    beg: mendicite ? t('social.fragBegging') : '',
    side,
    mod: avecSigne(value),
  });
  return { label, value, famille: 'jet', ref: RULE_REF.statut };
}
