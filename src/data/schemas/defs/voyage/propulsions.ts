/** Schéma de `propulsions.json` — ce qui meut un véhicule : MDG 12 l.43, l.133-135, l.313 ; MDG 13 l.17-19, l.62,
 *  l.95-107, l.274-298, l.568-582, l.700-756 ; MSRC 12 l.255 ; SWC 05 l.161. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { machinisteDePropulsionSchema, moteurDePropulsionSchema, rythmeForceSchema } from '../../grammaire/deplacement';
import { ref, refOuSpec, refs } from '../../grammaire/ref';
import { enumNomme } from '../../grammaire/valeurs/enums';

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
    /** MDG 12 l.315-354 ; MSRC 12 l.255-265 ; DPG 28 l.27 */
    moteur: moteurDePropulsionSchema.optional(),
    /** MDG 13 l.95-107 */
    forcerLeRythme: z.array(rythmeForceSchema).min(1).optional(),
    /** MDG 13 l.62 */
    periodeDeTravail: z.number().positive().optional(),
    /** SWC 05 l.161 */
    station: ref('station').optional(),
    /** EW 16 l.35-39 */
    machiniste: machinisteDePropulsionSchema.optional(),
    /** EW 16 l.41 */
    passageLibre: refs('milieu').optional(),
  },
  {
    competence: { label: 'Compétence', hint: 'La Compétence des Tests de Navigation du véhicule qu’elle meut' },
    vent: { label: 'Prise au vent', hint: 'La colonne du tableau d’effet du vent ; vide : le vent ne change rien' },
    sansVentContraire: { label: 'Tient tête au vent', hint: 'Un vent contraire ne lui ôte aucune vitesse' },
    colonne: { label: 'Colonne de Localisation', hint: 'La colonne du tirage des localisations de coque ; vide : aucune' },
    localisations: { label: 'Localisations', hint: 'Les localisations de coque dont une Blessure critique l’abîme' },
    moteur: { label: 'Moteur', hint: 'La localisation de coque dont les Critiques sont les pannes de son moteur : un Test de la Compétence de son mécanicien manqué sur un double ou un Échec Stupéfiant en tire un ; vide : pas de moteur' },
    forcerLeRythme: { label: 'Forcer le rythme', hint: 'Difficulté du Test qui gagne chaque bonus de Mouvement ; vide : impossible' },
    periodeDeTravail: { label: 'Période de travail (heures)', hint: 'Durée de travail avant l’Épuisement, ou avant le Test de son machiniste ; vide : elle n’épuise personne' },
    station: { label: 'Station des bêtes', hint: 'La station que tiennent les bêtes qui tirent le véhicule ; vide : un équipage le meut' },
    machiniste: { label: 'Machiniste', hint: 'Sans lui, le véhicule ne prend pas la route ; son Test manqué cause un incident ; vide : la machine se passe de lui' },
    passageLibre: { label: 'Passage libre', hint: 'Les milieux que le véhicule traverse hors des routes sans ralentir' },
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
