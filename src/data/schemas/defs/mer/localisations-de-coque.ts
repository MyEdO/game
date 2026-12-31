/** Schéma de `localisations-de-coque.json` — où porte un coup sur une coque : MDG 68 l.7-20 ; MSRC 29 l.7-27 ;
 *  MDG 56 l.117-158 ; MSRC 39 l.248-258. */
import { z } from 'zod';
import { document } from '../../grammaire/document';

export const file = 'localisations-de-coque.json';
export const famille = 'entite';

const doc = document(
  'localisations-de-coque',
  famille,
  {
    /** MDG 68 l.20 ; MSRC 29 l.27 */
    frappeEquipage: z.literal(true).optional(),
    /** MDG 56 l.117 ; MSRC 39 l.248 */
    ebranleLeMoteur: z.literal(true).optional(),
    /** EW 19 l.120 */
    nonVisable: z.literal(true).optional(),
  },
  {
    frappeEquipage: { label: 'Frappe l’équipage', hint: 'Le coup touche un marin exposé au lieu de la coque' },
    ebranleLeMoteur: { label: 'Ébranle le moteur', hint: 'Un Critique à cette localisation en tire un au moteur de chaque propulsion du navire' },
    nonVisable: { label: 'Non visable', hint: 'Aucune attaque ne la choisit : un Critique y porte sans visée' },
  },
  {
    codex: { keys: ['localisationsDeCoque'] },
    edit: { dataset: 'localisationsDeCoque' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
