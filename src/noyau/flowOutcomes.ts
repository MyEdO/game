/**
 * Rédaction des issues de jet que les flux journalisent (`RollFlowSpec.issue`, Test de Psychologie de rencontre).
 */
import type { PendingReload, PendingBargain } from './pendings';
import type { PendingEncounterPsych } from './encounterPsychFlow';
import { estCibleType } from '../engine/psych/ciblage';
import { PSY } from '../engine/psychology';
import { psychologyLabel } from '../data';
import { SL_ASTOUNDING } from '../engine/tests';
import { hausseDeVente, issueDuMarchandage, variationDuMarchandage, type BargainOutcome } from '../engine/bargain';
import { t } from '../i18n';

/** Psychologie À LA RENCONTRE, hors combat (couture C) : Trait ciblé social, Terreur ou Peur face à
 *  une source nommée. `name` = héros concerné. */
export function describeEncounterPsych(pe: PendingEncounterPsych, name: string): string {
  const r = pe.result;
  if (!r) return '';
  if (estCibleType(pe.kind)) {
    const psych = psychologyLabel(pe.kind);
    return r.success ? t('out.cibleMaster', { name, psych }) : t('out.cibleGrip', { name, psych });
  }
  if (pe.kind === PSY.terreur) {
    return r.success ? t('out.terreurHold', { name }) : t('out.terreurTerrified', { name, foe: pe.sourceName, brise: String(r.brise) });
  }
  return r.success ? t('out.fearOvercome', { name, foe: pe.sourceName }) : t('out.fear', { name, foe: pe.sourceName });
}

/** Marchandage (LDB 59 l.43) : VERDICT du Test opposé. */
export function describeBargain(pb: PendingBargain): string {
  const issue = issueDuMarchandage(pb.result, pb.negotiator);
  // « Rater de beaucoup » (LDB 59 l.43) = perdre l'opposé par un net DR ≥ 6 → le vendeur se méfie.
  if (!issue.won && issue.drNet >= SL_ASTOUNDING) return t('out.bargainSuspicious', { who: pb.opposant.label });
  const c = pb.contrepartie;
  if (c.kind === 'billet') return issue.won ? t('out.bargainWonBillet') : t('out.bargainLostBillet');
  if (c.mode === 'vente') return verdictDeVente(issue);
  return issue.won ? t('out.bargainWonBuy', { discount: t('out.fragDiscount', { pct: -variationDuMarchandage(issue, 'achat') }) }) : t('out.bargainLostBuy');
}

/** Marchandage de VENTE (LDB 59 l.54) : verdict de `describeBargain`. */
function verdictDeVente(o: BargainOutcome): string {
  if (!o.won) return t('out.bargainLostSell');
  const hausse = hausseDeVente(o);
  return t('out.bargainWonSell', { hausse: hausse ? t('out.fragHausse', { pct: hausse }) : '' });
}

/** Rechargement = Test étendu de Projectiles (LDB 62 l.335) : issue.
 *  `after` = DR cumulé après ce jet (plafond 0). `weaponName` = NOM résolu de l'arme (uid → nom à l'appel), `name` = le tireur. */
export function describeReload(pr: PendingReload, name: string, after: number, weaponName: string): string {
  if (pr.roll == null) return '';
  return after >= pr.reload ? t('out.reloadDone', { weapon: weaponName }) : t('out.reload', { name, weapon: weaponName, after, reload: pr.reload });
}
