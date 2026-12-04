/**
 * Les SOUS-TABLES du document de race (`races.json`) : les jets d'Âge et de Taille, et les tableaux de couleur des
 * yeux et des cheveux, chacun à sa propre provenance (`source` ou `maison`, `refuserSansProvenance`) ; les suffixes
 * patronymiques sexués. LDB 05 l.627-633, l.705-768 ; NADJ 15 l.80-112 ; ADE II 02 l.278-315.
 *
 * Structures du domaine (`structureDuDomaine`) : le document de race seul les compose.
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { refuserSansProvenance } from './document';
import { maisonSchema, plageEntiereSchema, sourceRefSchema, tirageSchema } from './valeurs';
import { structureDuDomaine } from './interne/domaine';

const DU_DOCUMENT_DE_RACE = { raison: 'une sous-table du document de race, que seul le document de race compose', ticket: 5892 } as const;

const PROVENANCE = { source: { label: 'source' }, maison: { label: 'maison', texte: { regime: 'technique' } } } as const;

/** Jet d'Âge ou de Taille d'une race, à sa provenance. */
export const jetDeRaceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...tirageSchema.shape,
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
}).superRefine((jet, ctx) => refuserSansProvenance(jet, ctx, 'du jet')), {
  ...metaDesChamps(tirageSchema, { exigees: true }),
  ...PROVENANCE,
}), DU_DOCUMENT_DE_RACE);

/** Rangée d'un tableau de couleur d'une race : LDB 05 l.744-768 ; NADJ 15 l.86-104 ; ADE II 02 l.286-311. */
export const rangeeDeCouleurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...plageEntiereSchema.shape,
  id: z.string(),
  label: z.string().min(1),
  choixLibre: z.literal(true).optional(),
}), {
  ...metaDesChamps(plageEntiereSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'couleur', hint: 'Couleur affichée pour cette race' },
  choixLibre: { label: 'Couleur au choix', hint: 'La rangée laisse choisir la couleur' },
}), DU_DOCUMENT_DE_RACE);

const FORME_DU_TABLEAU = {
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
  entries: listeCle(rangeeDeCouleurSchema, 'id'),
};
const META_DU_TABLEAU = {
  ...PROVENANCE,
  entries: { label: 'Rangées', hint: 'Couleurs de la race, chacune à sa fourchette du dé du tableau' },
} as const;

/** Tableau de couleur des cheveux d'une race, à sa provenance, tiré au dé de `hairs.json`. */
export const tableauDeCouleurSchema = structureDuDomaine(nommerChamps(z.strictObject(FORME_DU_TABLEAU)
  .superRefine((tableau, ctx) => refuserSansProvenance(tableau, ctx, 'du tableau')), META_DU_TABLEAU), DU_DOCUMENT_DE_RACE);

/** Tableau de couleur des yeux d'une race, à sa provenance, tiré au dé de `eyes.json` autant de fois que ses `tirages`
 *  (`CouleursDesYeux`, deux couleurs au plus). LDB 05 l.716 */
export const tableauDesYeuxSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...FORME_DU_TABLEAU,
  tirages: z.number().int().min(1).max(2),
}).superRefine((tableau, ctx) => refuserSansProvenance(tableau, ctx, 'du tableau')), {
  ...META_DU_TABLEAU,
  tirages: { label: 'Tirages', hint: 'Nombre de lancers sur le tableau, une couleur par lancer' },
}), DU_DOCUMENT_DE_RACE);
export type TableauDeCouleurDeRace = z.output<typeof tableauDeCouleurSchema>;

/** Suffixes patronymiques sexués d'une race. LDB 05 l.627-633 */
export const suffixesPatronymiquesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  M: z.array(z.string()),
  F: z.array(z.string()),
}), { M: { label: 'Masculin' }, F: { label: 'Féminin' } }), DU_DOCUMENT_DE_RACE);
