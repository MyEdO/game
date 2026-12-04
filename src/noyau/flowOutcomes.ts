/**
 * Rédaction de l'issue d'un Test de Psychologie de rencontre.
 */
import type { PendingEncounterPsych } from './encounterPsychFlow';
import { estCibleType } from '../engine/psych/ciblage';
import { PSY } from '../engine/psychology';
import { psychologyLabel } from '../data';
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
