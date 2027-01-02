import { reveillerLeGroupe, protegerAuCoucher, avancerLaNuitReglee, effectuerLEntretienDeLaNuitReglee, construireLesEtapesDeLaNuitReglee } from './restFlow';
import { jouerFlowEntier } from './effets/marche';
import type { PendingRest } from './chambresDuRepos';
import type { Get, Set } from './flowTypes';
import { aubeApresNuits } from '../engine/clock';
import type { BuiltCascadeStep } from './stepBrand';
import type { ContagionSpec } from './contagion';
import type { CouvertDuJour } from './entretien/journee';

/**
 * Construit la cascade d'UNE nuit (single-night INTERACTIVE) : avance l'horloge à l'aube, applique
 * l'entretien et la récupération sans jet, puis monte les étapes influençables. Réutilise les calculs
 * et les bandes de Contraction communs avec `sleepParty`. Renvoie les étapes et l'horloge avant et
 * après le repos.
 */
export function buildNightCascade(get: Get, set: Set, p: PendingRest, opts: { fedDaily?: CouvertDuJour; extraContagion?: ContagionSpec[] } = {}): { steps: BuiltCascadeStep[]; slept: { from: number; to: number } } {
  const from = get().gameTime;
  protegerAuCoucher(get, p);
  const pas = { debut: from, fin: aubeApresNuits(from, 1, get().catalogue), minuit: false };
  const { contagion, signal } = avancerLaNuitReglee(get, set, p, pas);
  jouerFlowEntier(signal);
  const entretien = effectuerLEntretienDeLaNuitReglee(get, set, p, pas, contagion, opts.extraContagion ?? [], { fedDaily: opts.fedDaily });
  reveillerLeGroupe(get, set);
  const steps = construireLesEtapesDeLaNuitReglee(get, set, p, pas, entretien);
  return { steps, slept: { from, to: get().gameTime } };
}
