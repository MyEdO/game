/**
 * Fabriques des ops psychologiques de `GameOp` (`beginPsych`, `endPsych`, `grantPsychTrait`,
 * `removePsychTrait`) : SEULE graphie de leurs références emboîtées (`{ id }`), la Cible passant par
 * `refDeCible`. #1468 #1463 #3045
 */
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from '../ops/passifs';
import type { PsychTrait } from '../psychology';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import type { EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { PSY, psychologieOfferte } from './registry';
import {
  cibleDeRef,
  ciblePsy,
  libelleDePsy,
  refDeCible,
  type CiblePsy,
  identiteDeCiblage,
  varianteAdmise,
} from './ciblage';

type PeurInfligee = NonNullable<EntreeDuDataset<'regles'>['peurInfligee']>;

type OpDe<K extends GameOp['op']> = Extract<GameOp, { op: K }>;

/** Les champs d'une pose autres que son type et sa Cible. */
export type ChampsDePose = Omit<OpDe<'beginPsych'>, 'op' | 'psychType' | 'target'> & { readonly cible?: CiblePsy };

/** Les ops de Psychologie, bâties par leur nom de geste. */
export const opPsy = {
  /** Pose (ou met à jour) l'état psychologique `type`. */
  pose(type: string, champs: ChampsDePose = {}): OpDe<'beginPsych'> {
    const { cible, ...reste } = champs;
    return { op: 'beginPsych', psychType: { id: type }, ...(cible !== undefined ? { target: refDeCible(cible) } : {}), ...reste };
  },
  /** La Peur `peur` (`regles.peurInfligee`) que `source` inflige au DR net `net` de son Test, de sa cause `cause`. LDB 09 l.204,
   *  l.287 ; CRB 037 l.33 */
  peurInfligee(peur: PeurInfligee, source: string, net: number, cause?: NonNullable<OpDe<'beginPsych'>['cause']>['id']): OpDe<'beginPsych'> {
    return opPsy.pose(PSY.peur, {
      sourceId: source, ...(cause !== undefined ? { cause: { id: cause } } : {}),
      ...(peur.indice !== undefined ? { indice: peur.indice + (peur.parDRApresLePremier ?? 0) * Math.max(0, net - 1), calmeDR: 0 } : {}),
      ...(peur.jusquALaFinDuProchainTour ? { jusquALaFinDuProchainTour: true as const } : {}),
    });
  },
  /** Met fin à l'état psychologique `type`. */
  fin(type: string): OpDe<'endPsych'> {
    return { op: 'endPsych', psychType: { id: type } };
  },
  /** Met fin à l'instance d'affliction dont l'effet porte l'op (`OpsCtx.affliction`). */
  finDeLInstance(): OpDe<'endPsych'> {
    return { op: 'endPsych', instance: 'courante' };
  },
  /** Accorde le Trait psychologique `type`, visant `cible` s'il est ciblé. */
  octroi(type: string, cible?: CiblePsy): OpDe<'grantPsychTrait'> {
    return { op: 'grantPsychTrait', psychType: { id: type }, ...(cible !== undefined ? { target: refDeCible(cible) } : {}) };
  },
  /** Retire le Trait psychologique `type` (l'instance visant `cible` si elle est donnée), ou un Trait au choix
   *  sans `type`. */
  retrait(type?: string, cible?: CiblePsy): OpDe<'removePsychTrait'> {
    if (type === undefined) return { op: 'removePsychTrait' };
    return { op: 'removePsychTrait', psychType: { id: type }, ...(cible !== undefined ? { target: refDeCible(cible) } : {}) };
  },
};

/** Le Trait psychologique qu'accorde un `grantPsychTrait` : SEUL lecteur de ses références. */
export function traitOctroye(op: OpDe<'grantPsychTrait'>): Pick<PsychTrait, 'type' | 'cible'> {
  return { type: garanti(op.psychType, op.op, 'Trait psychologique octroyé').id, ...(op.target !== undefined ? { cible: cibleDeRef(op.target) } : {}) };
}

/** Un Trait offert au choix d'un octroi : sa clé, son nom et l'octroi qu'il tranche. */
export interface TraitPsyAuChoix { key: string; label: PlayerText; octroi: OpDe<'grantPsychTrait'> }

/** Les Traits qu'offre au choix l'octroi `op`, hors ceux des `portes` et ceux que l'édition n'offre pas : chacun garde ses durées, et la personne
 *  qu'il vise quand il en vise une. LDB 40 l.80 ; TOS 28 l.133-136 */
export function traitsPsyAuChoix(op: OpDe<'grantPsychTrait'>, portes: readonly Pick<PsychTrait, 'type' | 'cible'>[] | undefined, cat: Catalogue): TraitPsyAuChoix[] {
  const { auChoix, target: personne, envers, ...reste } = op;
  const deja = new Set((portes ?? []).map((p) => identiteDeCiblage(p.type, p.cible)));
  return (auChoix ?? []).flatMap(({ psychType, target: groupe }) => {
    const individu = varianteAdmise(psychType.id, 'individu', cat);
    const cible = groupe ?? (individu ? personne : undefined);
    const visee = cible && cibleDeRef(cible);
    if (!psychologieOfferte(psychType.id, cat) || deja.has(identiteDeCiblage(psychType.id, visee))) return [];
    return [{ key: `${psychType.id}/${groupe && 'id' in groupe ? groupe.id : ''}`, label: libelleDePsy(psychType.id, groupe && cibleDeRef(groupe), undefined, cat), octroi: { ...reste, ...opPsy.octroi(psychType.id, visee), ...(individu && envers ? { envers } : {}) } }];
  });
}

/** Les Traits psy que des auras projettent envers qui les porte (`grantPsychTrait` `envers: 'porteur'`). TOS 28 l.133 */
export const traitsPsyProjetes = (passifs: readonly PassiveMod[] | undefined): PsychTrait[] =>
  (passifs ?? []).flatMap(({ op, de }) => (op.op === 'grantPsychTrait' && op.envers === 'porteur' && de !== undefined ? [{ type: traitOctroye(op).type, cible: ciblePsy.individu(de) }] : []));

/** VDM 63 l.78 */
export function libelleDuTraitOctroye(op: OpDe<'grantPsychTrait'>, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  const { type, cible } = traitOctroye(op);
  const vise = op.groupeAdverse ? 'groupeAdverse' : op.envers;
  return vise
    ? t('step.sujetPrecision', { sujet: libelleDePsy(type, undefined, undefined, cat), precision: t(`cible.${vise}`) })
    : libelleDePsy(type, cible, undefined, cat);
}
