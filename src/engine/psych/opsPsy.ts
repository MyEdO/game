/**
 * Fabriques des ops psychologiques de `GameOp` (`beginPsych`, `endPsych`, `grantPsychTrait`,
 * `removePsychTrait`) : SEULE graphie de leurs références emboîtées (`{ id }`), la Cible passant par
 * `refDeCible`. #1468 #1463 #3045
 */
import type { GameOp } from '../ops';
import type { PsychTrait } from '../psychology';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { cibleDeRef, libelleDePsy, refDeCible, type CiblePsy } from './ciblage';

type OpDe<K extends GameOp['op']> = Extract<GameOp, { op: K }>;

/** Les champs d'une pose autres que son type et sa Cible. */
export type ChampsDePose = Omit<OpDe<'beginPsych'>, 'op' | 'type' | 'cible'> & { readonly cible?: CiblePsy };

export const opPsy = {
  /** Pose (ou met à jour) l'état psychologique `type`. */
  pose(type: string, champs: ChampsDePose = {}): OpDe<'beginPsych'> {
    const { cible, ...reste } = champs;
    return { op: 'beginPsych', type: { id: type }, ...(cible !== undefined ? { cible: refDeCible(cible) } : {}), ...reste };
  },
  /** Met fin à l'état psychologique `type`. */
  fin(type: string): OpDe<'endPsych'> {
    return { op: 'endPsych', type: { id: type } };
  },
  /** Met fin à l'instance d'affliction dont l'effet porte l'op (`OpsCtx.affliction`). */
  finDeLInstance(): OpDe<'endPsych'> {
    return { op: 'endPsych', instance: 'courante' };
  },
  /** Accorde le Trait psychologique `type`, visant `cible` s'il est ciblé. */
  octroi(type: string, cible?: CiblePsy): OpDe<'grantPsychTrait'> {
    return { op: 'grantPsychTrait', psychType: { id: type }, ...(cible !== undefined ? { cible: refDeCible(cible) } : {}) };
  },
  /** Retire le Trait psychologique `type` (l'instance visant `cible` si elle est donnée), ou un Trait au choix
   *  sans `type`. */
  retrait(type?: string, cible?: CiblePsy): OpDe<'removePsychTrait'> {
    if (type === undefined) return { op: 'removePsychTrait' };
    return { op: 'removePsychTrait', psychType: { id: type }, ...(cible !== undefined ? { cible: refDeCible(cible) } : {}) };
  },
};

/** Le Trait psychologique qu'accorde un `grantPsychTrait` : SEUL lecteur de ses références. */
export function traitOctroye(op: OpDe<'grantPsychTrait'>): Pick<PsychTrait, 'type' | 'cible'> {
  return { type: op.psychType.id, ...(op.cible !== undefined ? { cible: cibleDeRef(op.cible) } : {}) };
}

/** VDM 10 l.327 */
export function libelleDuTraitOctroye(op: OpDe<'grantPsychTrait'>, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  const { type, cible } = traitOctroye(op);
  return op.envers
    ? t('step.sujetPrecision', { sujet: libelleDePsy(type, undefined, undefined, cat), precision: t(op.envers === 'porteur' ? 'cible.porteur' : 'cible.personneChoisie') })
    : libelleDePsy(type, cible, undefined, cat);
}
