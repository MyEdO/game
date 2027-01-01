/**
 * LES OPS D'UN HÉROS AU TOUR DE CAMPAGNE (MyEdO/game#7420 ; MyEdO/game#7467) : un geste de la justice (`jugerLeTour`), les ops
 * d'une levée (`LeveeDeFaction.puis`), joués à la porte des jets sous leur héros, leurs dés d'office quand nul siège ne le
 * tient (`openSequence`), et la suite du tour derrière eux.
 */
import type { Get, Set as SetFn } from './flowTypes';
import type { CascadeStep } from './pendings/cascade';
import type { Suite } from './pendings/cloture';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { applyEffects } from './effets/effets';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import { opsDeLEtape } from './effets/ops';
import { placeDuHeros } from './compagnies';
import { displayStep } from './etapesSansTest';
import { openSequence } from './rollSeam';

/** Joue les ops `ops` sur le héros `heros`, `detenu` si elles se jouent dans sa geôle, sous le libellé `label`, puis `suite` (`cloturer`). */
export function jouerLesOpsDuTour(get: Get, set: SetFn, { heros, label, ops, detenu }: { heros: string; label: string; ops: readonly GameOp[]; detenu?: true | undefined }, suite: Suite): void {
  const avant = comptePorteursDeSuite(get());
  openSequence(get, set, { title: dataLabel(label), purpose: 'sequence', steps: [displayStep({
    id: `ops-du-tour-${heros}`, kind: 'opsDuTour', label: dataLabel(label), actorId: heros, meta: { operationsDe: [...ops], differeLaSuite: true, ...(detenu ? { detenu } : {}) },
  })] });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, suite);
}

/** Joue les ops de l'étape `step` (`jouerLesOpsDuTour`) sur son héros, leur suite confiée à cette étape ; rien pour un héros
 *  mort, détenu ou libéré depuis. */
export function applyOpsDuTour(get: Get, set: SetFn, step: CascadeStep): void {
  const place = placeDuHeros(get(), garanti(step.actorId, step.id, 'héros des ops du tour'));
  if (!place || (place.ou === 'geole') !== (step.meta?.detenu === true) || place.heros.dead) return;
  const ops = garanti(opsDeLEtape(step), step.id, 'ops du tour');
  jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: place.heros.id, ops }], undefined, undefined, { heroId: place.heros.id }));
}
