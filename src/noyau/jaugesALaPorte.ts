/**
 * LES DÉS D'UN RECALCUL DE JAUGE À LA PORTE : une étape de dé par facteur que le recalcul périodique d'une jauge tire
 * (`engine/jauges.recalculer`), sur la fiche d'un personnage ou au navire de campagne. MDG 14 l.143 ; #7587
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { totalSigne } from '../engine/dice';
import { detailDuFacteur, faitDuDeplacement } from '../engine/faitsDeJauge';
import { etatDeLaJauge, facteurDeLaJauge, jaugeDuCatalogue, varier, type RecalculDeJauge } from '../engine/jauges';
import type { UpkeepDeferTest } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirAuSlotLibre, pushStep } from './cascade';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { navireVise } from './navireOps';
import { WORLD_STEP_OWNER, type CascadeStepMeta } from './pendings';
import { dieStep, stepPrecision } from './rollSeam';
import { noterAuConseil, varierLaJaugeDuNavire } from './shipCrew';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['echeance-de-jauge'] as const;

export type DeDuRecalcul = Extract<Parameters<UpkeepDeferTest>[0], { kind: 'echeance-de-jauge' }>;

/** Les dés que `recalcul` attend encore, un par facteur dû. MDG 14 l.143 */
export const desDuRecalcul = ({ jauge, dus }: Pick<RecalculDeJauge, 'jauge' | 'dus'>): DeDuRecalcul[] => dus.map((facteur) => ({
  kind: 'echeance-de-jauge', label: stepPrecision(dataLabel(jauge.label), dataLabel(facteur.label)), de: { spec: facteur.effect.dice },
  meta: { jaugeRecalculee: jauge.id, facteurDeJauge: facteur.id },
}));

/** L'étape du dé `de` d'un recalcul, tenue par la fiche `porteurId` ou par le navire de campagne (`WORLD_STEP_OWNER`). */
export const etapeDuRecalcul = (id: string, porteurId: string, { label, de, meta }: Pick<DeDuRecalcul, 'label' | 'de' | 'meta'>, day?: number): BuiltCascadeStep | undefined =>
  dieStep({
    id, kind: 'echeance-de-jauge', ...(porteurId === WORLD_STEP_OWNER ? { worldOwner: true } : { actorId: porteurId }), icon: 'navigation/des',
    label: dataLabel(label), spec: de.spec, meta: { ...meta, ...(day === undefined ? {} : { day }) } as CascadeStepMeta,
  });

/** Ouvre au monde, dans leur propre séquence, les `des` d'un recalcul du navire de campagne. MDG 14 l.143 */
export function ouvrirLeRecalculDuNavire(get: Get, set: Set, des: readonly DeDuRecalcul[]): void {
  if (!des.length) return;
  ouvrirAuSlotLibre(get, set, () => {
    for (const de of des) pushStep(set, (index) => etapeDuRecalcul(`echeance-de-jauge-${index}`, WORLD_STEP_OWNER, de), 'sequence');
  });
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // MDG 14 l.143
    'echeance-de-jauge': (get, set, step, hero) => {
      const total = step.de?.result?.total;
      if (total === undefined) return;
      const { catalogue: cat, vessel } = get();
      const jauge = jaugeDuCatalogue(garanti(step.meta?.jaugeRecalculee, step.id, 'jauge recalculée'), cat);
      const facteur = facteurDeLaJauge(jauge, garanti(step.meta?.facteurDeJauge, step.id, 'facteur de jauge tiré'));
      const delta = totalSigne(facteur.effect, () => total);
      if (step.worldOwner) {
        const coque = vessel && navireVise(get())?.coque;
        if (!coque) return;
        const applique = varierLaJaugeDuNavire(get, set, coque, jauge, delta, undefined, detailDuFacteur(facteur));
        noterAuConseil(get, set, applique);
        return { applique };
      }
      if (!hero || hero.dead) return;
      const avant = etatDeLaJauge(hero.jauges, jauge);
      const apres = varier(avant, jauge, delta);
      hero.jauges = { ...hero.jauges, [jauge.id]: apres.etat };
      set(touchActors(get()));
      return { applique: faitDuDeplacement(hero, jauge, apres.delta, avant.score, apres.etat.score, detailDuFacteur(facteur)) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
