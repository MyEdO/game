/**
 * LES DETTES D'UN PERSONNAGE : ce que l'op `dette` lui laisse à payer (`ActiveEffect.dette`), réclamé à la clôture de chaque
 * intermède (`devisDeCloture`, `noyau/verdictsDInterlude/cloture.ts`). DSLF 040 l.19
 */
import type { Combatant } from './types';

/** Ce que `c` doit en tout, en sous de cuivre. */
export const dettesDe = (c: Pick<Combatant, 'activeEffects'>): number => (c.activeEffects ?? []).reduce((n, e) => n + (e.dette ?? 0), 0);

/** Les effets de `c` une fois `paye` sous de cuivre versés sur ses dettes, la plus ancienne d'abord ; une dette éteinte n'en est
 *  plus. PUR. */
export function dettesPayees(c: Pick<Combatant, 'activeEffects'>, paye: number): Combatant['activeEffects'] {
  let reste = paye;
  return (c.activeEffects ?? []).flatMap((e) => {
    if (!e.dette) return [e];
    const verse = Math.min(reste, e.dette);
    reste -= verse;
    return verse === e.dette ? [] : [{ ...e, dette: e.dette - verse }];
  });
}
