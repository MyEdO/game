/**
 * LA VILLE TRACÉE (MyEdO/game#7142) : la scène qui la porte et ses secteurs, chacun avec ses emprises, ses bâtiments, ses quais, ses
 * pontons, ses courbes de niveau, ses sols et ses décors, dans les formes de la scène. Structures du domaine (`structureDuDomaine`) : le document d'une
 * ville (`defs-scenes/ville.ts`) seul les compose.
 */
import { z } from 'zod';
import { courbeDeNiveauSchema, empriseSchema, fleuveSchema, origineDuReleveSchema, pontonLibreSchema, quaiSchema, solTraceSchema } from './bati';
import { batimentSchema, PORTEES_DES_BATIMENTS } from './batiment';
import { listeCle, ouvrirPortees } from './collection-cle';
import { decorsPosesSchema } from './entiteDeScene';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ambianceSchema, cell2Schema, tailleDeGrilleSchema } from './valeurs';

const DE_LA_VILLE = { raison: 'la scène d’une ville et ses secteurs, que seul le document d’une ville compose', ticket: 7142 } as const;

const identifiant = z.string().min(1);

export const sceneDeVilleSchema = structureDuDomaine(nommerChamps(z.strictObject({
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
}), DE_LA_VILLE);

export const secteursDeVilleSchema = listeCle(structureDuDomaine(nommerChamps(ouvrirPortees(z.strictObject({
  id: identifiant,
  emprises: listeCle(empriseSchema, 'id'),
  batiments: listeCle(batimentSchema, 'id').optional(),
  quais: listeCle(quaiSchema, 'id').optional(),
  pontons: listeCle(pontonLibreSchema, 'id').optional(),
  courbesDeNiveau: listeCle(courbeDeNiveauSchema, 'id').optional(),
  sols: listeCle(solTraceSchema, 'id').optional(),
  decors: decorsPosesSchema,
}), PORTEES_DES_BATIMENTS), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  emprises: { label: 'emprises' },
  batiments: { label: 'bâtiments habités' },
  quais: { label: 'quais' },
  pontons: { label: 'pontons' },
  courbesDeNiveau: { label: 'courbes de niveau' },
  sols: { label: 'sols' },
  decors: { label: 'décors' },
}), DE_LA_VILLE), 'id');
