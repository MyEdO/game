/** Schéma de `propulsions.json` — ce qui meut un véhicule : MDG 12 l.43, l.133-135, l.313 ; MDG 13 l.17-19, l.62,
 *  l.95-107, l.274-298, l.568-582, l.700-756 ; MSRC 12 l.255. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { rythmeForceSchema } from '../grammaire/deplacement';
import { refOuSpec, refs } from '../grammaire/ref';
import { enumNomme } from '../grammaire/valeurs';

export const file = 'propulsions.json';
export const famille = 'entite';

const doc = document(
  'propulsions',
  famille,
  {
    /** MDG 13 l.17-19 ; MDG 12 l.313 */
    competence: refOuSpec('skill'),
    /** MDG 13 l.274-286 ; MSRC 12 l.255 */
    vent: enumNomme({ voiles: 'Colonne des voiles', autres: 'Colonne des autres propulsions' }).optional(),
    /** EER 014 l.41 */
    sansVentContraire: z.literal(true).optional(),
    /** MDG 13 l.568-582 */
    colonne: enumNomme({ voile: 'Voile', avirons: 'Avirons' }).optional(),
    /** MDG 13 l.700-756 */
    localisations: refs('localisationDeCoque'),
    /** MDG 13 l.95-107 */
    forcerLeRythme: z.array(rythmeForceSchema).min(1).optional(),
    /** MDG 13 l.62 */
    periodeDeTravail: z.number().positive().optional(),
  },
  {
    competence: { label: 'Compétence', hint: 'La Compétence des Tests de Navigation du véhicule qu’elle meut' },
    vent: { label: 'Prise au vent', hint: 'La colonne du tableau d’effet du vent ; vide : le vent ne change rien' },
    sansVentContraire: { label: 'Tient tête au vent', hint: 'Un vent contraire ne lui ôte aucune vitesse' },
    colonne: { label: 'Colonne de Localisation', hint: 'La colonne du tirage des localisations de coque ; vide : aucune' },
    localisations: { label: 'Localisations', hint: 'Les localisations de coque dont une Blessure critique l’abîme' },
    forcerLeRythme: { label: 'Forcer le rythme', hint: 'Difficulté du Test qui gagne chaque bonus de Mouvement ; vide : impossible' },
    periodeDeTravail: { label: 'Période de travail (heures)', hint: 'Durée de travail avant l’Épuisement ; vide : elle n’épuise personne' },
  },
  {
    codex: { keys: ['propulsions'] },
    edit: { dataset: 'propulsions' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
