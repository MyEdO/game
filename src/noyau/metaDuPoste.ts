/** Le poste d'étape qu'une étape ou une rangée porte à son meta, écrit puis relu. */
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { StagePosting } from '../engine/equipageDEtape';
import type { CascadeStepMeta } from './pendings/etape';

/** Reconstruit une réf de compétence libre depuis le meta sérialisé d'une étape. */
function freeSkillFromMeta(meta?: CascadeStepMeta): RefDesignee | undefined {
  const id = meta?.freeSkillId;
  return typeof id === 'string' ? { id, spec: typeof meta?.freeSkillSpec === 'string' ? meta.freeSkillSpec : undefined } : undefined;
}

/** Le meta d'une étape ou d'une rangée qui tient le poste `posting` : son Activité, sa compétence libre et son gibier. */
export function metaDuPoste(posting: StagePosting): CascadeStepMeta {
  const meta: CascadeStepMeta = { activityId: posting.activityId };
  if (posting.freeSkill?.id) { meta.freeSkillId = posting.freeSkill.id; if (posting.freeSkill.spec) meta.freeSkillSpec = posting.freeSkill.spec; }
  if (posting.gibier !== undefined) meta.gibier = posting.gibier;
  return meta;
}

/** Le poste que tient l'étape ou la rangée de meta `meta` (`metaDuPoste`). */
export function posteDuMeta(meta?: CascadeStepMeta): StagePosting | undefined {
  const freeSkill = freeSkillFromMeta(meta);
  return typeof meta?.activityId === 'string' ? { activityId: meta.activityId, ...(freeSkill ? { freeSkill } : {}), ...(typeof meta.gibier === 'string' ? { gibier: meta.gibier } : {}) } : undefined;
}
