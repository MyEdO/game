/**
 * LA VILLE TRACÉE (MyEdO/game#7142) : la scène qui la porte et ses secteurs, chacun avec ses emprises, ses bâtiments, ses quais, ses
 * pontons, ce qu'on trace de son terrain et ses décors, dans les formes de la scène.
 */
import { z } from 'zod';
import { empriseSchema, fleuveSchema, origineDuReleveSchema, pontonLibreSchema, quaiSchema } from './bati';
import { batimentSchema, PORTEES_DES_BATIMENTS } from './batiment';
import { listeCle, ouvrirPortees } from './collection-cle';
import { decorsPosesSchema } from './entiteDeScene';
import { nommerChamps } from './meta';
import { champsDuTerrain, LIBELLES_DU_TERRAIN } from './terrain';
import { ambianceSchema, cell2Schema, tailleDeGrilleSchema } from './valeurs/plan';

const identifiant = z.string().min(1);

export const sceneDeVilleSchema = nommerChamps(z.strictObject({
  id: identifiant,
  label: z.string().min(1),
  desc: z.string(),
  dimensions: tailleDeGrilleSchema,
  /** `Scene.deplacement` de la scène bâtie. */
  deplacement: z.literal('libre').optional(),
  terrain: identifiant,
  ambiance: ambianceSchema,
  northDeg: z.number(),
  origineDuReleve: origineDuReleveSchema,
  fleuve: fleuveSchema.optional(),
  heroStart: cell2Schema,
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  desc: { label: 'texte', texte: { regime: 'atelier', usage: 'description de scène réservée à l’atelier' } },
  dimensions: { label: 'dimensions' },
  deplacement: { label: 'déplacement' },
  terrain: { label: 'terrain', texte: { regime: 'technique' } },
  ambiance: { label: 'ambiance' },
  northDeg: { label: 'orientation du nord' },
  origineDuReleve: { label: 'origine du relevé' },
  fleuve: { label: 'fleuve' },
  heroStart: { label: 'départ du groupe' },
});

export const secteursDeVilleSchema = listeCle(nommerChamps(ouvrirPortees(z.strictObject({
  id: identifiant,
  emprises: listeCle(empriseSchema, 'id'),
  batiments: listeCle(batimentSchema, 'id').optional(),
  quais: listeCle(quaiSchema, 'id').optional(),
  pontons: listeCle(pontonLibreSchema, 'id').optional(),
  ...champsDuTerrain,
  decors: decorsPosesSchema,
}), PORTEES_DES_BATIMENTS), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  emprises: { label: 'emprises' },
  batiments: { label: 'bâtiments habités' },
  quais: { label: 'quais' },
  pontons: { label: 'pontons' },
  ...LIBELLES_DU_TERRAIN,
  decors: { label: 'décors' },
}), 'id');
