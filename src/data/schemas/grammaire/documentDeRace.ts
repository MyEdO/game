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
import { maisonSchema, sourceRefSchema } from './valeurs/source';
import { plageEntiereSchema } from './valeurs/plages';
import { tirageSchema } from './valeurs/des';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';
import { avancement } from './avancement';
import { ref, refs } from './ref';
import { echangeDeDotationSchema, trappingRefSchema } from './reference';

const DU_DOCUMENT_DE_RACE = { raison: 'une sous-table du document de race, que seul le document de race compose', ticket: 5892 } as const;

const PROVENANCE = { source: { label: 'source' }, maison: { label: 'maison', texte: { regime: 'technique' } } } as const;

/** Le dé en plus d'un jet dont l'un des dés tombe sur `face`, sous sa règle optionnelle. LDB 05 l.724 */
const deEnPlusSchema = structureDuDomaine(nommerChamps(z.strictObject({ gatedByRule: ref('regleOptionnelle'), face: z.number().int().positive() }), {
  gatedByRule: { label: 'Règle optionnelle requise', hint: 'Règle optionnelle dont l’activation ajoute le dé' },
  face: { label: 'Face', hint: 'La face qui ajoute le dé, sur l’un des dés du jet' },
}), DU_DOCUMENT_DE_RACE);

/** Jet d'Âge ou de Taille d'une race, à sa provenance. */
export const jetDeRaceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...tirageSchema.shape,
  deEnPlus: deEnPlusSchema.optional(),
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
}).superRefine((jet, ctx) => {
  refuserSansProvenance(jet, ctx, 'du jet');
  if (jet.deEnPlus && jet.deEnPlus.face > jet.dice.sides)
    ctx.addIssue({ code: 'custom', path: ['deEnPlus', 'face'], message: `la face ${jet.deEnPlus.face} n'est pas sur un dé à ${jet.dice.sides} faces.` });
}), {
  ...metaDesChamps(tirageSchema, { exigees: true }),
  deEnPlus: { label: 'dé en plus' },
  ...PROVENANCE,
}), DU_DOCUMENT_DE_RACE);

/** Rangée d'un tableau de couleur d'une race : LDB 05 l.744-768 ; NADJ 15 l.86-104 ; ADE II 02 l.286-311. Sa `couleur` du
 *  nuancier peint la figurine de qui l'a tirée (#5415) ; une rangée au choix n'en a aucune. */
export const rangeeDeCouleurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...plageEntiereSchema.shape,
  id: z.string(),
  label: z.string().min(1),
  couleur: ref('material', undefined, 'couleur').optional(),
  choixLibre: z.literal(true).optional(),
}).superRefine((rangee, ctx) => {
  if (rangee.couleur !== undefined && rangee.choixLibre)
    ctx.addIssue({ code: 'custom', path: ['couleur'], message: `rangée de couleur « ${rangee.id} » : une rangée au choix n'a aucune couleur du nuancier.` });
}), {
  ...metaDesChamps(plageEntiereSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'couleur', hint: 'Couleur affichée pour cette race' },
  couleur: { label: 'Couleur du nuancier', hint: 'La couleur que porte la figurine de qui tire cette rangée' },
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

/** Une couleur que la fiche d'une espèce propose. CRB 008 l.49-51 */
const couleurProposeeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(), label: z.string().min(1), couleur: ref('material', undefined, 'couleur'),
}), {
  id: { label: 'identifiant' }, label: { label: 'couleur' },
  couleur: { label: 'Couleur du nuancier', hint: 'La couleur que porte la figurine de qui la choisit' },
}), { raison: 'une couleur de `physiqueProposeSchema`', ticket: 5953 });

/** Ce que la fiche d'une espèce propose au joueur qui choisit l'âge et l'apparence de son personnage. CRB 006 l.21 ;
 *  CRB 008 l.45-51 */
export const physiqueProposeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  age: tirageSchema,
  taille: tirageSchema,
  yeux: listeCle(couleurProposeeSchema, 'id'),
  cheveux: listeCle(couleurProposeeSchema, 'id'),
}), {
  age: { label: 'Âge' }, taille: { label: 'Taille', hint: 'En cm' }, yeux: { label: 'Couleur des yeux' }, cheveux: { label: 'Couleur des cheveux' },
}), { raison: 'la fiche d’une espèce du livre de base 5e : seul `especesCrb` la compose', ticket: 5953 });

/** Suffixes patronymiques sexués d'une race. LDB 05 l.627-633 */
export const suffixesPatronymiquesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  M: z.array(z.string()),
  F: z.array(z.string()),
}), { M: { label: 'Masculin' }, F: { label: 'Féminin' } }), DU_DOCUMENT_DE_RACE);

/** DPG 20 l.31-45 */
export const echangesDeRaceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  gatedByRule: ref('regleOptionnelle').optional(),
  source: sourceRefSchema,
  maison: z.string().min(1).optional(),
  lignes: z.array(echangeDeDotationSchema).min(1),
}), {
  gatedByRule: { label: 'règle optionnelle requise' }, source: { label: 'source' }, maison: { label: 'maison' }, lignes: { label: 'échanges' },
}), { raison: 'les échanges de dotations d’une race, sous une seule règle et une seule source', ticket: 7493 });

const DES_ADAPTATIONS = { raison: 'les adaptations de Carrières d’une origine, que seule la race déclare', ticket: 7494 } as const;
/** Un emplacement de `careerLevels.json`, et celui qui le tient à son rang. */
const remplacementDe = <T extends z.ZodType>(emplacement: T) => structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
  de: emplacement, par: emplacement,
}), { de: { label: 'remplacé' }, par: { label: 'remplaçant' } }), 'remplacementDe', 'remplacement', { de: emplacement, par: emplacement }), DES_ADAPTATIONS);

/** Les adaptations de Niveaux de Carrière pour des espèces d'une race, sous une règle et une source. HEPG 26 */
export const adaptationDeCarriereSchema = structureDuDomaine(nommerChamps(z.strictObject({
  gatedByRule: ref('regleOptionnelle').optional(),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
  species: refs('species', { min: 1 }),
  lignes: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    niveaux: refs('careerLevel', { min: 1 }),
    label: z.string().min(1).optional(),
    labelF: z.string().min(1).optional(),
    standing: z.number().int().min(1).optional(),
    skills: z.array(remplacementDe(avancement('skill'))).min(1).optional(),
    talents: z.array(remplacementDe(avancement('talent'))).min(1).optional(),
    trappings: z.array(structureDuDomaine(nommerChamps(z.strictObject({
      de: trappingRefSchema, par: trappingRefSchema.optional(),
    }), { de: { label: 'remplacée' }, par: { label: 'remplaçante', hint: 'Absente : la dotation est retirée' } }), DES_ADAPTATIONS)).min(1).optional(),
  }), {
    niveaux: { label: 'niveaux adaptés' }, label: { label: 'titre' }, labelF: { label: 'titre féminin' },
    standing: { label: 'Standing en plus' }, skills: { label: 'Compétences' }, talents: { label: 'Talents' }, trappings: { label: 'Possessions' },
  }), DES_ADAPTATIONS)).min(1),
}), {
  gatedByRule: { label: 'règle optionnelle requise' }, source: { label: 'source' }, maison: { label: 'maison' },
  species: { label: 'origines' }, lignes: { label: 'adaptations' },
}), DES_ADAPTATIONS);
export type AdaptationDeCarriere = z.output<typeof adaptationDeCarriereSchema>;
