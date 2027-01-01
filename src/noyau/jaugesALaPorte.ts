/**
 * LES DÉS D'UN RECALCUL DE JAUGE À LA PORTE : une étape de dé par facteur que le recalcul périodique d'une jauge tire
 * (`engine/jauges.recalculer`), sur la fiche d'un personnage, au navire de campagne ou à un lieu. MDG 74 l.13 ; #7587 ; #7672
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { totalSigne } from '../engine/dice';
import { detailDuFacteur, faitDuDeplacement } from '../engine/faitsDeJauge';
import { etatDeLaJauge, facteurDeLaJauge, jaugeDuCatalogue, tomberAuRecalcul, type Jauge, type RecalculDeJauge } from '../engine/jauges';
import type { UpkeepDeferTest } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirAuSlotLibre } from './piloteDeCascade';
import { pushStep } from './cascade';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { direLHumeur, ecrireLaJauge } from './humeurDesLieux';
import { navireVise } from './navireOps';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import { type CascadeStepMeta } from './pendings/etape';
import { dieStep } from './etapesSansTest';
import { stepPrecision } from './libellesDeJet';
import { noterAuConseil } from './conseilDeBord';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['echeance-de-jauge'] as const;

export type DeDuRecalcul = Extract<Parameters<UpkeepDeferTest>[0], { kind: 'echeance-de-jauge' }>;

/** Les dés que `recalcul` attend encore, un par facteur dû. MDG 74 l.13 */
export const desDuRecalcul = ({ jauge, dus, acquis, etat }: Pick<RecalculDeJauge, 'jauge' | 'dus' | 'acquis' | 'etat'>): DeDuRecalcul[] => dus.map((facteur) => ({
  kind: 'echeance-de-jauge', label: stepPrecision(dataLabel(jauge.label), dataLabel(facteur.label)), de: { spec: facteur.effet.dice },
  meta: { jaugeRecalculee: jauge.id, facteurDeJauge: facteur.id, echeanceDuRecalcul: etat.depuis, acquisDuRecalcul: acquis },
}));

/** L'étape du dé `de` d'un recalcul, tenue par la fiche ou le lieu `porteurId`, ou par le monde (`WORLD_STEP_OWNER`). */
export const etapeDuRecalcul = (id: string, porteurId: string, { label, de, meta }: Pick<DeDuRecalcul, 'label' | 'de' | 'meta'>, day?: number): BuiltCascadeStep | undefined =>
  dieStep({
    id, kind: 'echeance-de-jauge', ...(porteurId === WORLD_STEP_OWNER ? { worldOwner: true } : { actorId: porteurId }), icon: 'navigation/des',
    label: dataLabel(label), spec: de.spec, meta: { ...meta, ...(day === undefined ? {} : { day }) } as CascadeStepMeta,
  });

/** Ouvre au monde, dans leur propre séquence, les `des` d'un recalcul du navire de campagne. MDG 74 l.13 */
export function ouvrirLeRecalculDuNavire(get: Get, set: Set, des: readonly DeDuRecalcul[]): void {
  if (!des.length) return;
  ouvrirAuSlotLibre(get, set, () => {
    for (const de of des) pushStep(set, (index) => etapeDuRecalcul(`echeance-de-jauge-${index}`, WORLD_STEP_OWNER, de), 'sequence');
  });
}

/** L'effet signé du dé tombé de l'étape `step` sur `jauge`. */
const effetTombe = (step: CascadeStep, jauge: Jauge): number =>
  totalSigne(facteurDeLaJauge(jauge, garanti(step.meta?.facteurDeJauge, step.id, 'facteur de jauge tiré')).effet, () => garanti(step.de?.result, step.id, 'dé de jauge tombé').total);

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // MDG 74 l.13
    'echeance-de-jauge': (get, set, step, hero, { steps }) => {
      if (!step.de?.result) return;
      const { catalogue: cat, vessel, postesDesLieux } = get();
      const jauge = jaugeDuCatalogue(garanti(step.meta?.jaugeRecalculee, step.id, 'jauge recalculée'), cat);
      const lieu = step.meta?.lieu;
      const dus = steps.filter((s) => s.kind === step.kind && s.actorId === step.actorId && s.meta?.lieu === lieu && s.meta?.jaugeRecalculee === jauge.id && s.meta.echeanceDuRecalcul === step.meta?.echeanceDuRecalcul);
      const rang = dus.findIndex((s) => s.id === step.id);
      const dernier = rang === dus.length - 1;
      const somme = dus.slice(0, rang + 1).reduce((n, s) => n + effetTombe(s, jauge), step.meta?.acquisDuRecalcul ?? 0);
      if (lieu !== undefined) {
        const portee = garanti(postesDesLieux[lieu]?.jauges?.[jauge.id], lieu, 'jauge du lieu');
        const { etat } = tomberAuRecalcul(portee, jauge, somme, dernier);
        ecrireLaJauge(get, set, lieu, jauge, etat);
        if (dernier) direLHumeur(get, lieu, jauge, portee.score, etat.score);
        return;
      }
      const porteur = step.worldOwner ? navireVise(get())?.coque : hero;
      if (!porteur || porteur.dead) return;
      const portees = step.worldOwner ? vessel?.jauges : porteur.jauges;
      const avant = etatDeLaJauge(portees, jauge);
      const { etat, score } = tomberAuRecalcul(avant, jauge, somme, dernier);
      const jauges = { ...portees, [jauge.id]: etat };
      if (!step.worldOwner) { porteur.jauges = jauges; set(touchActors(get())); }
      else if (vessel) set({ vessel: { ...vessel, jauges } });
      const applique = faitDuDeplacement(porteur, jauge, effetTombe(step, jauge), dernier ? avant.score : score, score, detailDuFacteur(facteurDeLaJauge(jauge, step.meta!.facteurDeJauge!)));
      if (step.worldOwner) noterAuConseil(get, set, applique);
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
