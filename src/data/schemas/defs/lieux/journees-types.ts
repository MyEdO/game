/**
 * Schéma de `journees-types.json` (MyEdO/game#8168) — la journée d'un habitant d'une ville selon sa situation ou son métier, commune à
 * toutes les villes (`noyau/monde/ville/journees.ts`). Valeurs d'adaptation : chaque entrée porte `maison`.
 */
import { document } from '../../grammaire/document';
import { momentsDeJourneeSchema } from '../../grammaire/journee-type';

export const file = 'journees-types.json';
export const famille = 'entite';

const doc = document(
  'journees-types',
  famille,
  { moments: momentsDeJourneeSchema },
  { moments: { label: 'Moments', hint: 'Ils couvrent le jour de la ville, de 5 h à 5 h' } },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison: 'emploi du temps des habitants d’une ville à la promenade : il se voit dans les rues, aucune règle ne le lit.',
      },
    },
    edit: { none: 'aucune catégorie Codex ne l’expose, donc aucun formulaire d’atelier ne l’édite', dataset: 'journeesTypes' },
  },
  { exiges: ['maison'], provenanceExclusive: true },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
