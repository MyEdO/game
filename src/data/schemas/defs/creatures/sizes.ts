import { nommerChamps } from '../../grammaire/meta';
/** CRB 115 l.206-272 ; LDB 85 l.358-401 ; CRB 115 l.246-252 ; MDG 12 l.27-35 ; LDB 15 l.12 ; SWC 05 l.11 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { sizeCategorySchema } from '../../grammaire/valeurs/profil';
import { blessuresDeTailleSchema } from '../../grammaire/blessuresDeTaille';
import { degatsDeTailleSchema } from '../../grammaire/degatsDeTaille';
import { provenanceDeValeurSchema } from '../../grammaire/route';
import { marquerCollection, marqueDeRecord } from '../../grammaire/collection-cle';
import { versionDePossession } from '../../grammaire/versionDePossession';
import { dosage } from '../../grammaire/dosage';

export const file = 'sizes.json';
export const famille = 'config';

const sizeTable = nommerChamps(z.strictObject({
  minuscule: z.number(),
  tresPetite: z.number(),
  petite: z.number(),
  moyenne: z.number(),
  grande: z.number(),
  enorme: z.number(),
  monstrueuse: z.number(),
}), {
  minuscule: { label: 'Minuscule' },
  tresPetite: { label: 'Très petite' },
  petite: { label: 'Petite' },
  moyenne: { label: 'Moyenne' },
  grande: { label: 'Grande' },
  enorme: { label: 'Énorme' },
  monstrueuse: { label: 'Monstrueuse' },
});

/** Les champs qu'une variante de cœur republie. MyEdO/game#6741 */
export const VARIANT_RESOLVED_FIELDS = ['source', 'blessures', 'degatsDeTaille'] as const;

const doc = document(
  'sizes',
  famille,
  {
    // Univers de la source `sizes` (`grammaire/sourcesDeSpecs.ts`).
    cranCRB: marquerCollection(sizeTable, marqueDeRecord({ espace: {} })),
    compteAuSurnombre: z.record(sizeCategorySchema, z.number().int().min(1)),
    shipboardEnc: marquerCollection(sizeTable, marqueDeRecord()),
    /** SWC 05 l.11 */
    vehicleEnc: z.record(sizeCategorySchema, z.number().int().min(0)),
    footprintSide: marquerCollection(sizeTable, marqueDeRecord()),
    /** LDB 85 l.391-401 ; CRB 115 l.262-272 */
    blessures: blessuresDeTailleSchema,
    /** Absent : la Taille n'ajoute aucun Dégât. LDB 85 l.358-362 ; CRB 115 l.218-226 */
    degatsDeTaille: degatsDeTailleSchema.optional(),
    /** Absent : aucune Taille n'a de corps sur une scène au déplacement libre. LDB 15 l.12 */
    radiusM: z.partialRecord(sizeCategorySchema, z.number().positive()).optional(),
    /** PX que la Taille ajoute à la valeur d'un combattant (`valeurDuCombattant`, `noyau/valeurDuCombattant.ts`). LDB 85 l.342 ; MyEdO/game#6609 */
    valeur: z.partialRecord(sizeCategorySchema, z.number().int().min(0)),
    provenanceDeLaValeur: provenanceDeValeurSchema,
    /** Absent : aucune possession n'a de version à la Taille de son porteur. ADE II 02 l.751 ; CRB 087 l.56 */
    versionDePossession: versionDePossession.optional(),
    /** Absent : aucune menace ne se dose selon la Taille. CRB 040 l.11, l.15-21 */
    dosage: dosage.optional(),
  },
  {
    cranCRB: { label: 'Cran de Taille du 5e', hint: 'Le cran de la Taille sur l’échelle à cinq crans du cœur 5e' },
    compteAuSurnombre: { label: 'Compte au Surnombre du 5e', hint: 'Le nombre de créatures que compte un être de cette Taille au Surnombre, sous le cœur 5e' },
    shipboardEnc: { label: 'Encombrement à bord', hint: "Encombrement occupé à bord selon la Taille de l'être" },
    vehicleEnc: { label: 'Encombrement sur un véhicule', hint: 'Ce que pèse un être de cette Taille dans le Chargement d’un véhicule terrestre' },
    footprintSide: {
      label: "Côté d'empreinte",
      hint: 'Côté par défaut de l’empreinte de grille de cette Taille (barre chiffrée maison : le LDB ne donne que « 2, 4 ou même plus »)',
    },
    blessures: { label: 'Blessures de Taille', hint: 'Les Blessures de base d’un être de cette Taille' },
    degatsDeTaille: { label: 'Dégâts de Taille', hint: 'Ce que la Taille du frappeur ajoute à ses Dégâts de mêlée' },
    radiusM: { label: 'Rayon du corps', hint: 'En mètres, sur une scène au déplacement libre (barre chiffrée maison)' },
    valeur: { label: 'Valeur de la Taille', hint: 'PX ajoutés à la valeur d’un combattant de cette Taille, au-delà de ses Blessures ; vide : aucun' },
    provenanceDeLaValeur: { label: 'Provenance de la valeur' },
    versionDePossession: { label: 'Version à la Taille', hint: 'Ce que coûte et pèse une possession ordinaire faite pour une autre Taille' },
    dosage: { label: 'Dosage du 5e', hint: 'Sous le cœur 5e, la menace dont les doses se comptent selon la Taille du sujet, et ce qu’elles comptent à chaque cran' },
  },
  {
    codex: { keys: ['sizes'] },
    edit: { object: 'unique' },
  },
  { variantes: VARIANT_RESOLVED_FIELDS },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const cles = doc.cles;

export const exposition = doc.exposition;
