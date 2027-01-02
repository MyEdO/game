/**
 * Schéma de `calendarIntercalary.json` — les 6 jours intercalaires du calendrier impérial
 * (Calendrier Impérial, EDO Annexe 3 « Documents et aides de jeux » folio 150 — PAS le LDB, #309
 * phase 3), consommé par `src/data/index.ts`. `afterMonth` = le mois après lequel se place le jour, sans lui avant le premier
 * mois (Hexenstag ; `engine/clock.ts`).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { idDe } from '../../grammaire/ref';

export const file = 'calendarIntercalary.json';
export const famille = 'entite';

const doc = document(
  'calendarIntercalary',
  famille,
  {
    afterMonth: idDe('mois', undefined, { nue: true }).optional(),
    labelNain: z.string().min(1).optional(),
    annee: z.int().positive().optional(),
  },
  {
    labelNain: { label: 'Nom nain', hint: 'Nom du calendrier nain', texte: { regime: 'designation' } },
    afterMonth: {
      label: 'Mois précédent',
      hint: 'Mois après lequel ce jour intercalaire se place ; aucun : avant le premier mois de l’année',
    },
    annee: { label: 'Année de départ', hint: 'Année impériale qu’ouvre ce jour quand l’horloge du jeu est à zéro ; sans elle, 2512' },
  },
  {
    codex: { keys: ['calendarIntercalary'] },
    edit: { dataset: 'calendarIntercalary' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
