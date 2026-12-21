/**
 * Schéma d'une VILLE (`src/scenes/villes/<id>.json`) : la scène qui la porte et ses secteurs. `lireVille`
 * (`src/scenes/villes/ville.ts`) y ajoute l'unicité des ids entre secteurs et la borne du départ ; `scenarioDeVille`
 * juge les emprises et les décors sous le catalogue.
 */
import { z } from 'zod';
import { nommerChamps } from '../grammaire/meta';
import { pointDuReleveSchema, pontonLibreSchema, quaiSchema } from '../grammaire/bati';
import { ambianceSchema } from './scene';

const identifiant = z.string().min(1);
const dimension = z.number().int().positive();
const coordonnee = z.number().int().nonnegative();

export const villeSchema = nommerChamps(z.strictObject({
  id: identifiant,
  label: z.string().min(1),
  scene: nommerChamps(z.strictObject({
    id: identifiant,
    label: z.string().min(1),
    desc: z.string(),
    size: z.tuple([dimension, dimension]),
    terrain: identifiant,
    ambiance: ambianceSchema,
    northDeg: z.number(),
    origineDuReleve: pointDuReleveSchema,
    heroStart: z.tuple([coordonnee, coordonnee]),
  }), {
    id: { label: 'identifiant', texte: { regime: 'technique' } },
    label: { label: 'libellé', texte: { regime: 'designation' } },
    desc: { label: 'texte', texte: { regime: 'atelier', usage: 'description de scène réservée à l’atelier' } },
    size: { label: 'dimensions' },
    terrain: { label: 'terrain', texte: { regime: 'technique' } },
    ambiance: { label: 'ambiance' },
    northDeg: { label: 'orientation du nord' },
    origineDuReleve: { label: 'origine du relevé' },
    heroStart: { label: 'départ du groupe' },
  }),
  secteurs: z.array(nommerChamps(z.strictObject({
    id: identifiant,
    emprises: z.array(z.unknown()),
    quais: z.array(quaiSchema).optional(),
    pontons: z.array(pontonLibreSchema).optional(),
    decors: z.array(z.unknown()),
  }), {
    id: { label: 'identifiant', texte: { regime: 'technique' } },
    emprises: { label: 'emprises', texte: { regime: 'technique', usage: 'emprises jugées sous le catalogue par `lireEmprises`' } },
    quais: { label: 'quais' },
    pontons: { label: 'pontons' },
    decors: { label: 'décors', texte: { regime: 'technique', usage: 'décors jugés sous le catalogue par `scenarioDeVille`' } },
  })),
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Nom', texte: { regime: 'designation' } },
  scene: { label: 'Scène' },
  secteurs: { label: 'Secteurs' },
});
