/**
 * Schéma de `motivations.json` — les MOTIVATIONS d'un héros : ce qui le pousse à continuer, et les actes où le jeu la
 * reconnaît (`reconnue`), qui lui rendent la Détermination que chiffre la règle `motivation` (`regles.json`). Un acte
 * est un événement du porteur, borné au Test qu'il nomme (`test`) ; `parLieu` : le même acte compte à nouveau dans un
 * autre lieu. LDB 05 l.431-443 ; LDB 17 l.79-83
 */
import { document } from '../grammaire/document';
import { listeCle } from '../grammaire/collection-cle';
import { acteDeMotivationSchema } from '../grammaire/motivation';

export const file = 'motivations.json';
export const famille = 'entite';

const doc = document(
  'motivations',
  famille,
  {
    reconnue: listeCle(acteDeMotivationSchema, 'id'),
  },
  {
    reconnue: { label: 'Reconnue quand', hint: 'Les actes qui rendent au héros sa Détermination, chacun une fois par période' },
  },
  {
    codex: { keys: ['motivations'] },
    edit: { dataset: 'motivations' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
