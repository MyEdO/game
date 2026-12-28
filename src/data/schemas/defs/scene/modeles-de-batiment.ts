/**
 * Schéma de `modeles-de-batiment.json`, le catalogue des modèles de bâtiment : un jeu de valeurs de maison
 * (`champsDesValeursDeMaison`) que le traceur copie dans une emprise, rangé par palier de moyens, architecture
 * régionale et fonction. Le rendu ne le lit jamais.
 *
 * - `declinaisons` : les variantes locales, qui changent des valeurs, la fonction ou l'exemplaire.
 * - `exemplaire`, du modèle ou d'une déclinaison (absent, celui du modèle) : la géométrie type, tracée à la main
 *   puis translatée, que seul le banc d'essai lit (`villeDEssai`, `src/scenes/villes/banc.ts`). Une pièce est une emprise privée de son identité, de son type, de
 *   ses valeurs et de ses enseignes, peinte ou suspendue, données d'un établissement et non du modèle ; `facade`
 *   désigne la pièce et le côté que regarde la vue de façade.
 *
 * La provenance est la `source` de l'enveloppe, exigée ; `note` nomme l'image, la page du PDF, et dit si l'entrée est
 * une valeur d'adaptation.
 */
import { document } from '../../grammaire/document';
import { listeCle } from '../../grammaire/collection-cle';
import { ref } from '../../grammaire/ref';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { declinaisonDeModeleSchema, exemplaireSchema, valeursDuModeleSchema } from '../../grammaire/bati';

export const file = 'modeles-de-batiment.json';
export const famille = 'entite';

export const palierSchema = enumNomme({
  pauvre: 'Pauvre',
  colombageModeste: 'Colombage modeste',
  colombageMarchand: 'Colombage marchand',
  pierreBourgeoise: 'Pierre bourgeoise',
  pierreNoble: 'Pierre noble',
});
export const architectureSchema = enumNomme({ naine: 'Naine', nordique: 'Nordique' });

const champs = {
  palier: palierSchema,
  architecture: architectureSchema.optional(),
  fonction: ref('building'),
  valeurs: valeursDuModeleSchema,
  declinaisons: listeCle(declinaisonDeModeleSchema, 'id').optional(),
  exemplaire: exemplaireSchema.optional(),
};

const doc = document(
  'modeles-de-batiment',
  famille,
  champs,
  {
    palier: { label: 'Palier', hint: 'Les moyens de qui bâtit' },
    architecture: { label: 'Architecture', hint: 'Exception régionale ; absente, celle du Reikland' },
    fonction: { label: 'Fonction', hint: 'Type de bâtiment du modèle' },
    valeurs: { label: 'Valeurs', hint: 'Ce que le modèle copie dans une emprise' },
    declinaisons: { label: 'Déclinaisons', hint: 'Les variantes locales, qui changent des valeurs, la fonction ou l’exemplaire' },
    exemplaire: { label: 'Exemplaire', hint: 'La géométrie type que rend le banc d’essai, tracée à la main ; jamais copiée dans une ville' },
  },
  {
    codex: { keys: ['modelesDeBatiment'] },
    edit: { dataset: 'modelesDeBatiment' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
