/** Le poste d'étape qu'une étape ou une rangée porte à son meta, écrit puis relu. */
import type { StagePosting } from '../engine/postesDEtape';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { CascadeStepMeta } from './pendings/metaDEtape';

/** Reconstruit une réf de compétence libre depuis le meta sérialisé d'une étape. */
function freeSkillFromMeta(meta?: CascadeStepMeta): RefDesignee | undefined {
  const id = meta?.freeSkillId;
  return id === undefined ? undefined : { id, spec: meta?.freeSkillSpec };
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
  return meta?.activityId !== undefined ? { activityId: meta.activityId, ...(freeSkill ? { freeSkill } : {}), ...(meta.gibier !== undefined ? { gibier: meta.gibier } : {}) } : undefined;
}
