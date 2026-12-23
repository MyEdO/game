/**
 * Schéma de `profils-de-voyage.json` — les profils du voyage par Étapes (EDOC 08 ; Lustria 83), que désigne une région
 * de la carte (`Region.profilDeVoyage`). Un profil porte les modificateurs du nombre d'Étapes, appliqués dans l'ordre sur
 * le total courant (`stageCount`), le Test au départ qui le change encore (`orientation`), les saisons dont l'Étape tire
 * sa météo (`saisons`), et les tables de rencontre que tire chaque Étape (`tablesDEtape`, `tables.json`). Exactement un
 * profil est `parDefaut` : celui d'une route sans profil déclaré. MyEdO/game#6498 ; MyEdO/game#6551
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { modificateurDEtapesSchema } from '../grammaire/profilDeVoyage';
import { refs } from '../grammaire/ref';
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
    /** Les saisons dont l'Étape tire sa météo, celle du début le plus récent à la date (`saisonDuProfil`). EDOC 08 l.50 ;
     *  Lustria 83 l.21, l.25 */
    saisons: refs('saisonDeMeteo', { min: 1 }),
    /** Celles de `saisons` où l'on part en expédition ; absent : toutes (`enSaison`, `src/noyau/tourDeCampagne.ts`). Lustria 83 l.21 */
    saisonsPropices: refs('saisonDeMeteo', { min: 1 }).optional(),
    /** Le jet de météo d'Étape admet le décalage de la région (`decalageMeteoDeLaRoute`). EDOC 08 l.62-66 */
    decalageDeLatitude: z.literal(true).optional(),
    /** Le repos n'ôte aucun Exténué en route ni à un lieu à explorer (`fatigueTenaceDe`, `src/noyau/worldMap.ts`). Lustria 83 l.66 */
    fatigueTenace: z.literal(true).optional(),
    /** Les journées d'une Étape s'y résument (`etapeResumee`, `src/noyau/worldMap.ts`) : aucun Test de camp la nuit, un Test
     *  de Faim à la fin de l'Étape, un fourrage qui nourrit pour l'Étape. Lustria 83 l.17, l.76, l.119 */
    journeesResumees: z.literal(true).optional(),
    // EDOC 08 l.182-186 ; Lustria 83 l.108, l.131
    tablesDEtape: refs('table', { min: 1 }),
  },
  {
    parDefaut: { label: 'Profil par défaut', hint: 'Le profil d’une route dont aucune région ne déclare de profil de voyage' },
    modificateurs: { label: 'Modificateurs d’Étapes', hint: 'Appliqués dans l’ordre sur le nombre d’Étapes du trajet, chacun quand sa Condition sur le groupe en route est vraie' },
    orientation: { label: 'Orientation au départ', hint: 'Le Test que le groupe tente avant le départ pour changer le nombre d’Étapes du trajet' },
    saisons: { label: 'Saisons de météo', hint: 'Les saisons dont l’Étape tire sa météo, celle dont le début est le plus récent à la date' },
    saisonsPropices: { label: 'Saisons propices', hint: 'Les saisons où les compagnies partent en expédition ; hors d’elles, elles attendent' },
    decalageDeLatitude: { label: 'Décalage de latitude', hint: 'Le jet de météo d’Étape admet le décalage de météo de la région' },
    fatigueTenace: { label: 'Fatigue tenace', hint: 'Le repos n’ôte aucun Exténué en route ni à un lieu à explorer : il faut un camp monté, ou un lieu sûr' },
    journeesResumees: { label: 'Journées résumées', hint: 'L’Étape résume ses journées : aucun Test de camp la nuit, un seul Test de Faim à la fin de l’Étape pour qui la finit à jeun, un fourrage qui nourrit pour toute l’Étape' },
    tablesDEtape: { label: 'Tables de rencontre d’Étape', hint: 'Les tables de rencontre que tire chaque Étape : celles du lieu de l’Étape, à la catégorie que tirent ses Activités quand elles en portent une' },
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
