/**
 * Les SOUS-TABLES du document de race (`races.json`) : les jets d'Âge et de Taille, et les tableaux de couleur des
 * yeux et des cheveux, chacun à sa propre provenance (`source` ou `maison`, `refuserSansProvenance`) ; les suffixes
 * patronymiques sexués. LDB 06 l.311-317, l.389-452 ; NADJ 51 l.80-112 ; ADE II 08 l.177-214.
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { refuserSansProvenance } from './document';
import { maisonSchema, sourceRefSchema } from './valeurs/source';
import { plageSchema } from './valeurs/plages';
import { tirageSchema } from './valeurs/des';
import { marquerProduit } from './interne/produits';
import { avancement } from './avancement';
import { ref, refOuSpec, refs } from './ref';
import { echangeDeDotationSchema, trappingRefSchema } from './reference';

const PROVENANCE = { source: { label: 'source' }, maison: { label: 'maison', texte: { regime: 'technique' } } } as const;

/** Le dé en plus d'un jet dont l'un des dés tombe sur `face`, sous sa règle optionnelle. LDB 06 l.408 */
const deEnPlusSchema = nommerChamps(z.strictObject({ gatedByRule: ref('regleOptionnelle'), face: z.number().int().positive() }), {
  gatedByRule: { label: 'Règle optionnelle requise', hint: 'Règle optionnelle dont l’activation ajoute le dé' },
  face: { label: 'Face', hint: 'La face qui ajoute le dé, sur l’un des dés du jet' },
});

/** Jet d'Âge ou de Taille d'une race, à sa provenance. */
export const jetDeRaceSchema = nommerChamps(z.strictObject({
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
});

/** Rangée d'un tableau de couleur d'une race : LDB 06 l.428-452 ; NADJ 51 l.86-104 ; ADE II 08 l.185-210. Sa `couleur` du
 *  nuancier peint la figurine de qui l'a tirée (#5415) ; une rangée au choix n'en a aucune. */
export const rangeeDeCouleurSchema = nommerChamps(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  label: z.string().min(1),
  couleur: ref('material', undefined, 'couleur').optional(),
  choixLibre: z.literal(true).optional(),
}).superRefine((rangee, ctx) => {
  if (rangee.couleur !== undefined && rangee.choixLibre)
    ctx.addIssue({ code: 'custom', path: ['couleur'], message: `rangée de couleur « ${rangee.id} » : une rangée au choix n'a aucune couleur du nuancier.` });
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'couleur', hint: 'Couleur affichée pour cette race' },
  couleur: { label: 'Couleur du nuancier', hint: 'La couleur que porte la figurine de qui tire cette rangée' },
  choixLibre: { label: 'Couleur au choix', hint: 'La rangée laisse choisir la couleur' },
});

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
export const tableauDeCouleurSchema = nommerChamps(z.strictObject(FORME_DU_TABLEAU)
  .superRefine((tableau, ctx) => refuserSansProvenance(tableau, ctx, 'du tableau')), META_DU_TABLEAU);

/** Tableau de couleur des yeux d'une race, à sa provenance, tiré au dé de `eyes.json` autant de fois que ses `tirages`
 *  (`CouleursDesYeux`, deux couleurs au plus). LDB 06 l.400 */
export const tableauDesYeuxSchema = nommerChamps(z.strictObject({
  ...FORME_DU_TABLEAU,
  tirages: z.number().int().min(1).max(2),
}).superRefine((tableau, ctx) => refuserSansProvenance(tableau, ctx, 'du tableau')), {
  ...META_DU_TABLEAU,
  tirages: { label: 'Tirages', hint: 'Nombre de lancers sur le tableau, une couleur par lancer' },
});
export type TableauDeCouleurDeRace = z.output<typeof tableauDeCouleurSchema>;

/** Une couleur que la fiche d'une espèce propose. CRB 008 l.49-51 */
const couleurProposeeSchema = nommerChamps(z.strictObject({
  id: z.string(), label: z.string().min(1), couleur: ref('material', undefined, 'couleur'),
}), {
  id: { label: 'identifiant' }, label: { label: 'couleur' },
  couleur: { label: 'Couleur du nuancier', hint: 'La couleur que porte la figurine de qui la choisit' },
});

/** Ce que la fiche d'une espèce propose au joueur qui choisit l'âge et l'apparence de son personnage. CRB 006 l.21 ;
 *  CRB 008 l.45-51 */
export const physiqueProposeSchema = nommerChamps(z.strictObject({
  age: tirageSchema,
  taille: tirageSchema,
  yeux: listeCle(couleurProposeeSchema, 'id'),
  cheveux: listeCle(couleurProposeeSchema, 'id'),
}), {
  age: { label: 'Âge' }, taille: { label: 'Taille', hint: 'En cm' }, yeux: { label: 'Couleur des yeux' }, cheveux: { label: 'Couleur des cheveux' },
});

/** Suffixes patronymiques sexués d'une race. LDB 06 l.311-317 */
export const suffixesPatronymiquesSchema = nommerChamps(z.strictObject({
  M: z.array(z.string()),
  F: z.array(z.string()),
}), { M: { label: 'Masculin' }, F: { label: 'Féminin' } });

/** Les échanges d'une race, à ses seules `species` si elles sont dites. DPG 20 l.31-45 ; MDG 35 l.49-51 */
export const echangesDeRaceSchema = nommerChamps(z.strictObject({
  gatedByRule: ref('regleOptionnelle').optional(),
  source: sourceRefSchema,
  maison: z.string().min(1).optional(),
  species: refs('species', { min: 1 }).optional(),
  lignes: z.array(echangeDeDotationSchema).min(1),
}), {
  gatedByRule: { label: 'règle optionnelle requise' }, source: { label: 'source' }, maison: { label: 'maison' }, species: { label: 'origines', hint: 'Absentes : toutes celles de la race' }, lignes: { label: 'échanges' },
});

/** Un emplacement de `careerLevels.json`, et celui qui le tient à son rang, s'il en est un. */
const remplacementDe = <T extends z.ZodType>(emplacement: T) => marquerProduit(nommerChamps(z.strictObject({
  de: emplacement, par: emplacement.optional(),
}), { de: { label: 'remplacé' }, par: { label: 'remplaçant', hint: 'Absent : l’emplacement est retiré' } }), 'remplacementDe', 'remplacement', { de: emplacement, par: emplacement });

/** Des spécialisations d'une Compétence, et celle qui en tient lieu, dans chaque emplacement. Lustria 67 l.107-119 */
const specialisationsRemplaceesSchema = nommerChamps(z.strictObject({ de: listeSansCle(z.array(refOuSpec('skill')).min(1)), par: refOuSpec('skill') }), {
  de: { label: 'remplacées' }, par: { label: 'remplaçante' },
});

/** Les adaptations de Niveaux de Carrière pour des espèces d'une race, sous une règle et une source. HEPG 26 */
export const adaptationDeCarriereSchema = nommerChamps(z.strictObject({
  gatedByRule: ref('regleOptionnelle').optional(),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
  species: refs('species', { min: 1 }),
  lignes: z.array(nommerChamps(z.strictObject({
    niveaux: refs('careerLevel', { min: 1 }).optional(),
    label: z.string().min(1).optional(),
    labelF: z.string().min(1).optional(),
    standing: z.number().int().min(1).optional(),
    skills: z.array(remplacementDe(avancement('skill'))).min(1).optional(),
    talents: z.array(remplacementDe(avancement('talent'))).min(1).optional(),
    trappings: z.array(nommerChamps(z.strictObject({
      de: trappingRefSchema, par: trappingRefSchema.optional(),
    }), { de: { label: 'remplacée' }, par: { label: 'remplaçante', hint: 'Absente : la dotation est retirée' } })).min(1).optional(),
    /** Lustria 67 l.107-119 */
    specialisations: listeSansCle(z.array(specialisationsRemplaceesSchema).min(1)).optional(),
    /** Lustria 67 l.91 */
    auPremierNiveau: listeSansCle(z.array(avancement('skill')).min(1)).optional(),
  }), {
    niveaux: { label: 'niveaux adaptés', hint: 'Absents : tout Niveau de toute Carrière' },
    specialisations: { label: 'Spécialisations tenues pour une autre' },
    auPremierNiveau: { label: 'Compétences ajoutées au premier Niveau', hint: 'Sauf celles qu’il offre déjà' }, label: { label: 'titre' }, labelF: { label: 'titre féminin' },
    standing: { label: 'Standing en plus' }, skills: { label: 'Compétences' }, talents: { label: 'Talents' }, trappings: { label: 'Possessions' },
  })).min(1),
}), {
  gatedByRule: { label: 'règle optionnelle requise' }, source: { label: 'source' }, maison: { label: 'maison' },
  species: { label: 'origines' }, lignes: { label: 'adaptations' },
});
export type AdaptationDeCarriere = z.output<typeof adaptationDeCarriereSchema>;
