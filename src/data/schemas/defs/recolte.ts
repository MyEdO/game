/** ZI 13 l.276-316, l.388-405 */
import { z } from 'zod';
import { document, exigerLesProvenances } from '../grammaire/document';
import { ref } from '../grammaire/ref';
import { provenanceDeValeurSchema } from '../grammaire/route';
import { evolutionSchema, gesteDeConservationSchema, testDeRecolteSchema } from '../grammaire/testDeRecolte';
import { conservationSchema, harvestDangerSchema, harvestRaritySchema, harvestSizeSchema, moneySchema } from '../grammaire/valeurs';

export const file = 'recolte.json';
export const famille = 'config';

const doc = document(
  'recolte',
  famille,
  {
    piece: ref('trapping'),
    /** ZI 13 l.280-287 */
    valeurParRarete: z.record(harvestRaritySchema, moneySchema),
    /** ZI 13 l.294-299 */
    facteurParDangerosite: z.record(harvestDangerSchema, z.number().positive()),
    /** La dangerosité d'une créature dont le livre n'imprime pas la sienne, par sa valeur en PX (`valeurDuCombattant`,
     *  `noyau/valeurDuCombattant.ts`). MyEdO/game#738 */
    seuilParDangerosite: z.record(harvestDangerSchema, z.number().int().nonnegative())
      .refine((seuils) => Object.values(seuils).includes(0), { message: 'seuils de dangerosité : l’un d’eux commence à 0.' }),
    provenanceDesSeuils: provenanceDeValeurSchema.optional(),
    /** ZI 13 l.304-310 */
    quantiteParTaille: z.record(harvestSizeSchema, z.number().int().positive()),
    /** ZI 13 l.402-405 */
    facteurParConservation: z.record(conservationSchema, z.number().positive()),
    /** ZI 13 l.400 */
    raretesVendables: z.partialRecord(conservationSchema, z.array(harvestRaritySchema).min(1)),
    /** ZI 13 l.316 */
    tests: z.array(testDeRecolteSchema).min(1),
    evolution: evolutionSchema,
    conservation: gesteDeConservationSchema,
    provenanceDeLaConservation: provenanceDeValeurSchema.optional(),
  },
  {
    piece: { label: 'Possession récoltée', hint: 'La Possession que reçoit le récolteur, spécialisée à la créature dépecée' },
    valeurParRarete: { label: 'Coût de base par rareté', hint: 'Coût d’un point d’Encombrement de pièces brutes' },
    facteurParDangerosite: { label: 'Multiplicateur de dangerosité', hint: 'Ce que multiplie le coût de base' },
    seuilParDangerosite: { label: 'Valeur minimale par dangerosité', hint: 'Dangerosité d’une créature dont le livre n’imprime pas la sienne, selon la valeur de son profil' },
    provenanceDesSeuils: { label: 'Provenance des seuils' },
    quantiteParTaille: { label: 'Quantité exploitable par Taille', hint: 'Points d’Encombrement de pièces ; un Degré d’échec descend d’une ligne' },
    facteurParConservation: { label: 'Modificateur de conservation', hint: 'Ce que multiplie le prix, selon l’état des pièces' },
    raretesVendables: { label: 'Raretés encore vendables', hint: 'Par état des pièces : les seules raretés qui gardent de la valeur ; un état absent les garde toutes' },
    tests: { label: 'Tests admis', hint: 'Les Compétences qui reconnaissent les pièces ; avec un Trait, seulement sur une créature qui le porte' },
    evolution: { label: 'Évolution des pièces', hint: 'L’état que prend une pièce, selon les jours passés depuis sa récolte' },
    conservation: { label: 'Conserver des pièces' },
    provenanceDeLaConservation: { label: 'Provenance de la conservation' },
  },
  { codex: { keys: ['recolte'] }, edit: { object: 'unique' } },
  {
    exiges: ['source'],
    affinerEntree: (entree) => entree.superRefine(exigerLesProvenances([
      ['seuilParDangerosite', 'provenanceDesSeuils', 'des seuils de dangerosité'], ['conservation', 'provenanceDeLaConservation', 'de la conservation'],
    ])),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
