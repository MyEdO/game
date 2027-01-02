/** Les phrases des ops : la psychologie, la corruption et la foi. */
import { deElide, t } from '../../../../i18n';
import { refLabel } from '../../../../data/schemas/catalogue/libelles';
import { cibleDeRef, libelleDePsy } from '../../../../engine/psych/ciblage';
import { gainOuPerte, humanizeFormula } from '../nombres';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { sourceDeLaPosePsy } from '../../../../data/schemas/grammaire/mecanique/valeursDOp';
import { chaosAlignSchema, mutationKindSchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import { libelleDeDifficulte, montantAffiche } from '../../../../engine/types';
import { coeurDeLaPartie } from '../../../../data/schemas/catalogue/catalogue';
import { libelleDuTraitOctroye, traitsPsyAuChoix } from '../../../../engine/psych/opsPsy';
import { pendant } from '../portees';
import { avecSigne } from '../../../../lib/avecSigne';
import { gardeDite } from '../flux';
import type { MotsDesOps } from '../../humanize';
import { garanti } from '../../../../lib/garanti';

export const MOTS_DE_L_ESPRIT = {
  endPsych: (o, cat) => o.psychType ? t('codex.op.finDePsychologie', { nom: refLabel('psychologies', { id: o.psychType.id }, undefined, cat) }) : t('codex.op.finDePsychologie.instance'),
  beginPsych: (o, cat) => t('codex.op.debutDePsychologie', { psy: libelleDePsy(o.psychType.id, o.target && cibleDeRef(o.target), undefined, cat), indice: o.indice != null ? ` ${humanizeFormula(o.indice, cat)}` : '' }) + (o.source ? t('codex.op.debutDePsychologie.source', { source: libelleDeValeur(sourceDeLaPosePsy, o.source) }) : ''),
  corruption: (o, cat) => {
    const { perte, n } = gainOuPerte(o.amount, cat);
    return t(perte ? 'codex.op.corruption.perd' : 'codex.op.corruption', { n })
      + (o.natureDeLaMutation ? t('codex.op.corruption.nature', { nature: libelleDeValeur(mutationKindSchema, o.natureDeLaMutation) }) : '');
  },
  consacrerLeCorps: (o, cat) => o.ame ? t('codex.op.corps.ame') : o.domain === undefined ? t(o.jours === undefined ? 'codex.op.corps.perdu' : 'codex.op.corps.perdu.jours', { n: o.jours ?? 0 }) : t('codex.op.corps.interdit', { domaine: refLabel('domains', o.domain, undefined, cat) }),
  teinter: (o, cat) => t('codex.op.teinte', { couleur: refLabel('materials', o.couleur, undefined, cat) }),
  sinMod: (o) => t(o.amount >= 0 ? 'codex.op.peche.gagne' : 'codex.op.peche.perd', { n: Math.abs(o.amount) }),
  corruptionExposure: (o, cat) => o.easeSteps != null ? t('codex.op.abriDeLaCorruption', { n: o.easeSteps })
    : o.contenue ? t('codex.op.corruptionContenue', { diff: libelleDeDifficulte(garanti(o.difficulty, 'corruptionExposure', 'contenue'), coeurDeLaPartie(cat)) })
    : o.parade ? t('codex.op.paradeDeLaCorruption', {
      de: deElide(refLabel('skills', o.parade.skill, undefined, cat)), diff: libelleDeDifficulte(o.parade.difficulty, coeurDeLaPartie(cat)),
      align: o.parade.align ? t('codex.op.paradeDeLaCorruption.align', { puissance: libelleDeValeur(chaosAlignSchema, o.parade.align) }) : '',
      aggravee: o.parade.aggravee ? t('codex.op.paradeDeLaCorruption.aggravee') : '',
    })
    : (o.align ? t('codex.op.expositionALaCorruption.align', { puissance: libelleDeValeur(chaosAlignSchema, o.align) }) : t('codex.op.expositionALaCorruption')) + (o.surEchec === undefined ? '' : t('codex.op.expositionALaCorruption.surEchec', { n: o.surEchec })) + (o.mutation ? t('codex.op.expositionALaCorruption.mutation', { nom: refLabel('mutations', o.mutation, undefined, cat) }) : ''),
  grantPsychTrait: (o, cat) => `${o.auChoix ? t('codex.op.octroiDeTraitPsychologique.auChoix', { noms: traitsPsyAuChoix(o, undefined, cat).map(({ octroi }) => libelleDuTraitOctroye(octroi, cat)).join(', '), duree: pendant(o, cat) }) : t('codex.op.octroiDeTraitPsychologique', { nom: libelleDuTraitOctroye(o, cat), duree: pendant(o, cat) })}${o.remplacant ? t('codex.op.octroiDeTraitPsychologique.remplacant', { nom: refLabel('psychologies', o.remplacant, undefined, cat) }) : ''}${o.resistanceSiAmis ? t('codex.op.octroiDeTraitPsychologique.amis') : ''}`,
  removePsychTrait: (o, cat) => t('codex.op.perd', { quoi: o.psychType ? t('codex.op.psychologie', { nom: refLabel('psychologies', { id: o.psychType.id }, undefined, cat) }) : t('codex.op.psychologieAuChoix') }),
  deitySkillMod: (o, cat) => t(o.pick === 'all' ? 'codex.op.competenceDeDivinite.toutes' : 'codex.op.competenceDeDivinite.une', { mod: o.unite === 'dr' ? montantAffiche({ dr: o.mod }) : avecSigne(o.mod), duree: pendant(o, cat) }),
  fortuneCorruptrice: (o, cat) => (o.points === undefined ? t('codex.op.fortuneCorruptrice') : t('codex.op.fortuneCorruptrice.nombre', { n: humanizeFormula(o.points, cat), compte: Number(o.points) })),
  deityBan: (o, cat) => t('codex.op.interditDivin', { duree: pendant(o, cat) }),
  prayerForAction: (o, cat) => t('codex.op.priereContreAction', { duree: pendant(o, cat) }),
  echecDExposition: (o) => o.remove ? t('codex.op.echecDExposition.retire', { volet: t(`step.${o.volet}`) }) : t(o.volet === 'froid' ? 'codex.op.echecDExposition.froid' : 'codex.op.echecDExposition.chaleur'),
  suppressPsych: () => t('codex.op.suppressionDePsychologie'),
  ignoreAnimosity: (o, cat) => o.psychTypes
    ? t('codex.op.ignorerLaPsychologie', { psychologies: o.psychTypes.map((id) => refLabel('psychologies', { id }, undefined, cat)).join(', ') })
    : t('codex.op.ignorerLAnimosite'),
  penitenceAchevee: () => t('codex.op.penitenceAchevee'),
  gardeDesCommandements: (o, cat) => gardeDite(o.flow, null, cat),
  rollMutation: (o, cat) => {
    if (o.parmi) return t('codex.op.jetDeMutation.auChoix', { mutations: o.parmi.map((m) => refLabel('mutations', { id: m }, undefined, cat)).join(t('codex.ou')) });
    if (o.selonLaPlaie) return t('codex.op.jetDeMutation.selonLaPlaie');
    const tenue = o.tantQuePsych ? t('codex.op.jetDeMutation.tantQue', { etat: refLabel('psychologies', o.tantQuePsych, undefined, cat) }) : t(o.duration === 'permanent' ? 'codex.op.jetDeMutation.permanente' : 'codex.op.jetDeMutation.leTempsDuSort');
    return o.table ? t('codex.op.jetDeMutation', { table: o.table.id, tenue }) : t('codex.op.jetDeMutation.espece', { tenue });
  },
  partagerLesTraitsPsy: () => t('codex.op.traits.commun'),
  allegeance: (o, cat) => o.prudent ? t(`codex.op.allegeance.prudent.${o.prudent}`, { conduite: t(`codex.op.allegeance.${o.conduite}`) }) : o.portage ? t('codex.op.allegeance.portage', { conduite: t(`codex.op.allegeance.${o.conduite}`) }) : o.contre ? t('codex.op.allegeance.contre') : o.service ? t('codex.op.allegeance.service', { conduite: t(`codex.op.allegeance.${o.conduite}`) }) : t(`codex.op.allegeance.${o.conduite}`) + pendant(o, cat),
} satisfies Partial<MotsDesOps>;
