/** Les nœuds d'une localisation tirée au d100 : la zone d'un corps, l'emplacement d'une coque, la hauteur d'une chute à bord.
 *  LDB 13 l.137-145 ; LDB 76 l.15-29 ; MDG 13 l.571-584, l.678-688 ; MSRC 07 l.48-70 ; EER 014 l.49-58 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { recordDIds, ref } from './ref';
import { enumNomme, formulaSchema, hitLocationSchema, plageSchema, shipSizeSchema } from './valeurs';

/** Une rangée de la table de Localisation d'une forme de corps. LDB 13 l.137-145 ; LDB 76 l.15-29 */
export const rangeeDeCorpsSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...plageSchema.shape, loc: hitLocationSchema }), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  loc: { label: 'localisation' },
}), { raison: 'la zone d’un corps que désigne une rangée de la table de Localisation', ticket: 7491 });

const ADMISSION_DU_TIRAGE = { raison: 'le tirage de localisation d’une table de coque', ticket: 7491 };

/** MDG 13 l.573-582 ; MSRC 07 l.48-58 */
const tirageParPropulsionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  selon: z.literal('propulsion'),
  entries: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    ...plageSchema.shape,
    avirons: ref('localisationDeCoque'),
    voile: ref('localisationDeCoque'),
    mixte: ref('localisationDeCoque'),
  }), {
    ...metaDesChamps(plageSchema, { exigees: true }),
    avirons: { label: 'aux avirons' },
    voile: { label: 'à la voile' },
    mixte: { label: 'aux deux' },
  }), ADMISSION_DU_TIRAGE)).min(1),
}), { selon: { label: 'selon' }, entries: { label: 'rangées' } }), ADMISSION_DU_TIRAGE);

/** Le côté d'une coque d'où vient l'attaque. EER 014 l.49-58 */
export const coteDeCoqueSchema = enumNomme({ avant: 'Avant', cote: 'Côté', arriere: 'Arrière' });

/** EER 014 l.53-58 */
const tirageParCoteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  selon: z.literal('cote'),
  entries: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    ...plageSchema.shape,
    avant: ref('localisationDeCoque'),
    cote: ref('localisationDeCoque'),
    arriere: ref('localisationDeCoque'),
  }), {
    ...metaDesChamps(plageSchema, { exigees: true }),
    avant: { label: 'de l’avant' },
    cote: { label: 'de côté' },
    arriere: { label: 'de l’arrière' },
  }), ADMISSION_DU_TIRAGE)).min(1),
}), { selon: { label: 'selon' }, entries: { label: 'rangées' } }), ADMISSION_DU_TIRAGE);

const tirageCommunSchema = structureDuDomaine(nommerChamps(z.strictObject({
  selon: z.literal('aucun'),
  entries: z.array(structureDuDomaine(nommerChamps(z.strictObject({ ...plageSchema.shape, localisation: ref('localisationDeCoque') }), {
    ...metaDesChamps(plageSchema, { exigees: true }),
    localisation: { label: 'localisation' },
  }), ADMISSION_DU_TIRAGE)).min(1),
}), { selon: { label: 'selon' }, entries: { label: 'rangées' } }), ADMISSION_DU_TIRAGE);

/** Où porte un coup sur une coque, selon sa propulsion, selon le côté de l'attaque ou en une seule colonne.
 *  MDG 13 l.573-582 ; MSRC 07 l.48-58 ; EER 014 l.49-58 */
export const tirageDeCoqueSchema = z.discriminatedUnion('selon', [
  nommerNoeud(tirageParPropulsionSchema, { label: 'Selon la propulsion' }),
  nommerNoeud(tirageParCoteSchema, { label: 'Selon le côté de l’attaque' }),
  nommerNoeud(tirageCommunSchema, { label: 'Une seule colonne' }),
]);

/** Une table de hauteur de chute, référencée par son id depuis l'op `fall` (`{ hauteur: { table } }`). MDG 13 l.678-688 */
const tableDeChuteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  bandes: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    tailles: z.array(shipSizeSchema).min(1),
    hauteurs: recordDIds('station', formulaSchema),
  }), { tailles: { label: 'Tailles' }, hauteurs: { label: 'Hauteurs' } }), { raison: 'les hauteurs de chute d’une Taille de bateau', ticket: 7491 })).min(1),
}), { id: { label: 'Identifiant' }, label: { label: 'Libellé' }, bandes: { label: 'Bandes' } }), { raison: 'une table de hauteur de chute d’une table de coque', ticket: 7491 });

export const tablesDeChuteSchema = listeCle(tableDeChuteSchema, 'id', { espace: {} });
