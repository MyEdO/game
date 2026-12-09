/**
 * Schéma de `profils-de-voyage.json` — les profils du voyage par Étapes (EDOC 08 ; Lustria 83), que désigne une région
 * de la carte (`Region.profilDeVoyage`). Un profil porte les modificateurs du nombre d'Étapes, appliqués dans l'ordre sur
 * le total courant (`stageCount`), et le Test au départ qui le change encore (`orientation`). Exactement un profil est `parDefaut` : celui d'une route sans profil déclaré.
 * MyEdO/game#6498
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { modificateurDEtapesSchema } from '../grammaire/profilDeVoyage';
import { mecaniqueDe, REGIMES_DE_SCENE } from '../grammaire/mecanique';

export const file = 'profils-de-voyage.json';
export const famille = 'entite';

const doc = document(
  'profils-de-voyage',
  famille,
  {
    parDefaut: z.literal(true).optional(),
    modificateurs: z.array(modificateurDEtapesSchema),
    /** Le Test au départ du trajet qui change son nombre d'Étapes, un Flow de la famille de scène joué par `runFlow`
     *  (`etapeOrientation`, `src/noyau/travelPostes.ts`). EDOC 08 l.27 ; Lustria 83 l.17 */
    orientation: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
  },
  {
    parDefaut: { label: 'Profil par défaut', hint: 'Le profil d’une route dont aucune région ne déclare de profil de voyage' },
    modificateurs: { label: 'Modificateurs d’Étapes', hint: 'Appliqués dans l’ordre sur le nombre d’Étapes du trajet, chacun quand sa Condition sur le groupe en route est vraie' },
    orientation: { label: 'Orientation au départ', hint: 'Le Test que le groupe tente avant le départ pour changer le nombre d’Étapes du trajet' },
  },
  {
    codex: { keys: ['profilsDeVoyage'] },
    edit: { dataset: 'profilsDeVoyage' },
  },
  {
    exiges: ['source'],
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const profils = v as readonly { id: string; parDefaut?: true }[];
      const parDefaut = profils.filter((p) => p.parDefaut);
      if (parDefaut.length !== 1)
        ctx.addIssue({ code: 'custom', path: parDefaut.length ? [profils.indexOf(parDefaut[1]!), 'parDefaut'] : [], message: `profils de voyage : exactement un profil est par défaut, pas ${parDefaut.length ? parDefaut.map((p) => `« ${p.id} »`).join(', ') : 'aucun'}.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
