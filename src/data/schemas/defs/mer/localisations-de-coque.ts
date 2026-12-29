/** Schéma de `localisations-de-coque.json` — où porte un coup sur une coque : MDG 13 l.569-582 ; MSRC 07 l.48-70 ;
 *  MDG 12 l.313-354 ; MSRC 12 l.255-265. */
import { z } from 'zod';
import { document } from '../../grammaire/document';

export const file = 'localisations-de-coque.json';
export const famille = 'entite';

const doc = document(
  'localisations-de-coque',
  famille,
  {
    /** MDG 13 l.582 ; MSRC 07 l.70 */
    frappeEquipage: z.literal(true).optional(),
    /** MDG 12 l.313 ; MSRC 12 l.255 */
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
