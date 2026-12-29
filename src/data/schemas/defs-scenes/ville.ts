/**
 * Schéma d'une VILLE (`src/scenes/villes/<id>.json`) : la scène qui la porte et ses secteurs (`grammaire/ville.ts`).
 * `lireVille` (`src/scenes/villes/ville.ts`) y ajoute l'unicité des ids entre secteurs et la borne du départ. Chaque ville
 * livrée inscrit son fichier au registre par un module voisin de celui-ci.
 */
import { document } from '../grammaire/document';
import { sceneDeVilleSchema, secteursDeVilleSchema } from '../grammaire/ville';

export const villeDoc = document(
  'ville',
  'config',
  {
    scene: sceneDeVilleSchema,
    secteurs: secteursDeVilleSchema,
  },
  {
    scene: { label: 'Scène' },
    secteurs: { label: 'Secteurs' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison: 'relevé d’une ville (conteneur d’application : scène, emprises, quais, pontons, décors) — le Codex expose des fiches de règle ; les modèles de bâtiment et les décors qu’une ville emploie y sont exposés par leurs propres documents.',
      },
    },
    edit: { none: 'éditée par l’Atelier des villes (`hotes/pions/atelierEmprises.ts`), jamais par un formulaire du Codex' },
  },
  { provenanceExclusive: true },
);

export const villeSchema = villeDoc.schema;
