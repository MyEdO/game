/**
 * LA FABRICATION D'UN OUVRAGE (MyEdO/game#738) : ce que demande une Possession (`trappings.json`) à qui la fait, et les
 * Métiers de chaque forme de préparation (`regles.json`). ZI 13 l.437-468, l.761, l.864-884
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ref, refs, specDe } from './ref';
import { conservationSchema, genreDArmeSchema, matiereDArmureSchema, difficultySchema, moneySchema, preparationSchema } from './valeurs';

/** Le composant essentiel : des unités de pièces d'une des créatures, ou d'une créature de leur genre. ZI 13 l.761 */
const composantSchema = nommerChamps(z.strictObject({
  creatures: refs('creature', { min: 1 }),
  unites: z.number().int().positive(),
  prisDeForce: refs('quality', { min: 1 }).optional(),
}), {
  creatures: { label: 'Créatures', inverseCodex: true, hint: 'La pièce d’une seule d’entre elles, ou d’une créature de leur genre, suffit' },
  unites: { label: 'Unités', hint: 'Points d’Encombrement de pièces que consomme l’ouvrage' },
  prisDeForce: { label: 'Pris de force', hint: 'Les Qualités de l’ouvrage dont une pièce au moins a été récoltée sur une dépouille' },
});

/** Une matière que l'artisan emploie à l'ouvrage : elle se paie en pièces d'une des créatures, une unité par point
 *  d'Encombrement de l'objet à créer, ou d'un exemplaire de l'objet dont elle se tire ; `dr` pèse sur chaque Test de
 *  l'ouvrage. ZI 13 l.763-773, l.808-818, l.855 ; HEPG 09 l.186 */
export const matiereDOuvrageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  type: genreDArmeSchema.optional(),
  groupes: refs('weaponGroup', { min: 1 }).optional(),
  matiere: matiereDArmureSchema.optional(),
  creatures: refs('creature', { min: 1 }).optional(),
  objet: ref('trapping').optional(),
  prixParEnc: moneySchema.optional(),
  dr: z.number().int().optional(),
}).refine((m) => (m.creatures === undefined) !== (m.objet === undefined), { message: 'Une matière se tire de créatures (« creatures ») OU d’un objet (« objet ») — exactement un des deux.' }).refine((m) => m.type !== undefined || m.groupes !== undefined, { message: 'Une matière nomme le type ou les Groupes de l’objet qu’elle fait.' }), {
  type: { label: 'Type d’arme' },
  groupes: { label: 'Groupes de l’objet' },
  matiere: { label: 'Matière de l’arme', hint: 'Seule une arme de cette matière la reçoit' },
  creatures: { label: 'Créatures', inverseCodex: true, hint: 'La pièce d’une seule d’entre elles, ou d’une créature de leur genre, suffit' },
  objet: { label: 'Objet débité', inverseCodex: true, hint: 'L’objet dont la matière se tire, un exemplaire par ouvrage' },
  prixParEnc: { label: 'Prix par point d’Encombrement', hint: 'S’ajoute au prix de l’objet' },
  dr: { label: 'DR de l’ouvrage', hint: 'S’ajoute à chaque Test de l’artisan' },
}), { raison: 'la matière qu’un artisan emploie à un ouvrage : seule une Qualité la déclare', ticket: 738 });

export const fabricationSchema = nommerChamps(z.strictObject({
  composant: composantSchema.optional(),
  /** ZI 13 l.884 */
  dr: z.number().int().positive().optional(),
  modele: ref('trapping').optional(),
  /** ADE II 04 l.497 */
  unites: z.number().int().min(2).optional(),
}), {
  composant: { label: 'Composant essentiel', hint: 'Les pièces de créature que l’ouvrage exige en plus de ses matériaux' },
  dr: { label: 'DR nécessaires', hint: 'Les DR du Test étendu de l’artefact, à la place de ceux de la règle' },
  modele: { label: 'Objet ordinaire', hint: 'L’objet dont le prix et la disponibilité cotent l’ouvrage quand sa fiche n’en imprime pas' },
  unites: { label: 'Unités', hint: 'Les unités que produit une création ; absent, celles de son genre' },
});

/** Un Métier qui prépare une forme, et le modificateur de son Test. ZI 13 l.447, l.457, l.468 */
const voieDePreparationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  metier: specDe('skill', 'metier'),
  mod: z.number().int().multipleOf(10).optional(),
  subType: ref('weaponGroup').optional(),
}), {
  metier: { label: 'Métier' },
  mod: { label: 'modificateur' },
  subType: { label: 'Sous-type', hint: 'Seulement pour une préparation de ce sous-type' },
}), { raison: 'un Métier d’une forme de préparation : seule sa fiche de `regles.json` les déclare', ticket: 738 });

/** Qui prépare une forme, et combien de jours elle se garde selon l'état de son composant. ZI 13 l.447-468 */
const formeDePreparationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  voies: z.array(voieDePreparationSchema).min(1).optional(),
  jours: z.partialRecord(conservationSchema, z.number().int().positive()),
}), {
  voies: { label: 'Métiers', hint: 'Vide : aucune Compétence ne la prépare, et elle ne s’achète pas' },
  jours: { label: 'Conservation (jours)', hint: 'Par état du composant ; un état absent ne donne pas cette forme' },
}), { raison: 'une forme de préparation : seule la fiche `preparation-alchimique` de `regles.json` les déclare', ticket: 738 });

/** Les formes de préparation. ZI 13 l.443-468 */
export const preparationsSchema = z.partialRecord(preparationSchema, formeDePreparationSchema);

/** Qui achète à l'artisan un de ses produits à son prix : la Difficulté du Test qui trouve l'acheteur, et s'il se trouve à
 *  peu près n'importe où. VDM 03 l.683-707 */
export const clienteleSchema = structureDuDomaine(nommerChamps(z.strictObject({ difficulty: difficultySchema, partout: z.literal(true).optional() }), {
  difficulty: { label: 'Difficulté' }, partout: { label: 'N’importe où', hint: 'Sans la Taille du lieu que demande l’Activité' },
}), { raison: 'la clientèle d’un produit d’artisan : seule sa fiche la déclare', ticket: 7701 });
