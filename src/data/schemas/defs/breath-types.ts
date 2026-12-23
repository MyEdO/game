/**
 * Schéma de `breath-types.json` — Types de Souffle, registre FERMÉ de l'argument du Trait Souffle (tout
 * `arg` en est un id), et la RÈGLE de chaque Type (LDB 85 l.322-329) que la manœuvre `souffle`
 * compose (`souffleDuType`, `engine/creatureAttacks.ts`). Reflet de `BreathTypeData` (`src/data/index.ts`).
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { idDe, ref } from '../grammaire/ref';
import { flowSchema, noeudTest } from '../grammaire/mecanique';

export const file = 'breath-types.json';
export const famille = 'entite';

const doc = document(
  'breath-types',
  famille,
  {
    /** LDB 85 l.326-328 */
    ignoreAP: z.boolean().optional(),
    /** LDB 85 l.324, l.326-328 */
    etat: idDe('etat').optional(),
    /** LDB 85 l.324 */
    trancheDeBlessures: z.number().int().positive().optional(),
    /** LDB 85 l.325 */
    endommageLEquipement: z.boolean().optional(),
    /** LDB 85 l.329 */
    fumee: z.boolean().optional(),
    /** EDOC 13 l.237 */
    types: z.array(ref('breathType')).optional(),
    /** LDB 85 l.174, l.326-328 ; VDM 10 l.153 */
    typeDeDegats: ref('damageType').optional(),
    /** EERC 024 l.33 */
    testDesDegats: noeudTest(flowSchema, { difficulteRequise: true }).optional(),
    /** LDB 51 l.17 ; ZI 03 l.27 ; EERC 024 l.35-37 */
    effets: flowSchema.optional(),
    rendu: ref('rendu'),
  },
  {
    ignoreAP: { label: 'Ignore les PA', hint: 'Toutes les Blessures infligées par le Souffle ignorent les Points d’Armure' },
    etat: { label: 'État infligé', hint: 'L’État que gagnent les cibles touchées' },
    trancheDeBlessures: { label: 'Tranche de Blessures', hint: 'Les cibles gagnent l’État pour chaque tranche de ce nombre de Blessures subies (minimum 1)' },
    endommageLEquipement: { label: 'Endommage l’équipement', hint: 'Toutes les Armures et Armes portées par les cibles subissent 1 Dégât' },
    fumee: { label: 'Fumée', hint: 'La zone se remplit de fumée qui bloque les Lignes de vue pendant Bonus d’Endurance Rounds' },
    types: { label: 'Types composés', hint: 'Type imprimé qui en nomme plusieurs : le Souffle applique les règles de chacun' },
    typeDeDegats: { label: 'Type de Dégâts', hint: 'Une cible qui a Immunité à ce Type ignore les Dégâts et la règle de ce Type de Souffle' },
    testDesDegats: { label: 'Test qui décide des Dégâts', hint: 'Test de chaque cible touchée : ses Dégâts et la règle du Type ne s’appliquent qu’à l’échec' },
    effets: { label: 'Effets sur les cibles touchées', hint: 'Ce que le Type fait ensuite à chaque cible touchée, après ses Dégâts et ses règles' },
    rendu: { label: 'Rendu', hint: 'Rendu visuel et sonore du Souffle de ce Type (`rendus.json`)' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison:
          'Type de Souffle : paramètre du Trait Souffle, dont la fiche porte la règle de chaque Type (LDB 85 l.322-329) — aucune fiche autonome.',
      },
    },
    edit: { none: 'aucune catégorie Codex ne l’expose, donc aucun formulaire d’atelier ne l’édite', dataset: 'breathTypes' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
