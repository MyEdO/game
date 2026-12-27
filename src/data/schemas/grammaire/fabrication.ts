/**
 * LA FABRICATION D'UN OUVRAGE (MyEdO/game#738) : ce que demande une Possession (`trappings.json`) à qui la fait, et les
 * Métiers de chaque forme de préparation (`regles.json`). ZI 13 l.438-469, l.762, l.865-885
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ref, refs, specDe } from './ref';
import { conservationSchema } from './valeurs/recolte';
import { genreDArmeSchema, preparationSchema, enumNomme } from './valeurs/enums';
import { matiereDArmureSchema } from './valeurs/armure';
import { difficultySchema } from './valeurs/difficulte';
import { moneySchema } from './valeurs/monnaie';

/** Le composant essentiel : des unités de pièces d'une des créatures, ou d'une créature de leur genre. ZI 13 l.762 */
const composantSchema = nommerChamps(z.strictObject({
  creatures: refs('creature', { min: 1 }),
  unites: z.number().int().positive(),
  prisDeForce: refs('quality', { min: 1 }).optional(),
}), {
  creatures: { label: 'Créatures', inverseCodex: true, hint: 'La pièce d’une seule d’entre elles, ou d’une créature de leur genre, suffit' },
  unites: { label: 'Unités', hint: 'Points d’Encombrement de pièces que consomme l’ouvrage' },
  prisDeForce: { label: 'Pris de force', hint: 'Les Qualités de l’ouvrage dont une pièce au moins a été récoltée sur une dépouille' },
});

/** L'objet que vise une matière d'ouvrage ou un genre runique : ses Groupes et sa matière, lus par `repondAuFiltreDObjet`
 *  (`catalogue/objets.ts`). ZI 13 l.764-774 ; DPG 33 l.31, 34 l.7 */
const CHAMPS_DE_L_OBJET_VISE = {
  groupes: refs('weaponGroup', { min: 1 }).optional(),
  matiere: matiereDArmureSchema.optional(),
};
const LIBELLES_DE_L_OBJET_VISE = { groupes: { label: 'Groupes de l’objet' }, matiere: { label: 'Matière de l’arme', hint: 'Seule une arme de cette matière la reçoit' } };

/** Une matière que l'artisan emploie à l'ouvrage : elle se paie en pièces d'une des créatures, une unité par point
 *  d'Encombrement de l'objet à créer, ou d'un exemplaire de l'objet dont elle se tire ; `dr` pèse sur chaque Test de
 *  l'ouvrage. ZI 13 l.764-774, l.809-819, l.856 ; HEPG 09 l.186 */
export const matiereDOuvrageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  type: genreDArmeSchema.optional(),
  ...CHAMPS_DE_L_OBJET_VISE,
  creatures: refs('creature', { min: 1 }).optional(),
  objet: ref('trapping').optional(),
  prixParEnc: moneySchema.optional(),
  dr: z.number().int().optional(),
}).refine((m) => (m.creatures === undefined) !== (m.objet === undefined), { message: 'Une matière se tire de créatures (« creatures ») OU d’un objet (« objet ») — exactement un des deux.' }).refine((m) => m.type !== undefined || m.groupes !== undefined, { message: 'Une matière nomme le type ou les Groupes de l’objet qu’elle fait.' }), {
  type: { label: 'Type d’arme' },
  ...LIBELLES_DE_L_OBJET_VISE,
  creatures: { label: 'Créatures', inverseCodex: true, hint: 'La pièce d’une seule d’entre elles, ou d’une créature de leur genre, suffit' },
  objet: { label: 'Objet débité', inverseCodex: true, hint: 'L’objet dont la matière se tire, un exemplaire par ouvrage' },
  prixParEnc: { label: 'Prix par point d’Encombrement', hint: 'S’ajoute au prix de l’objet' },
  dr: { label: 'DR de l’ouvrage', hint: 'S’ajoute à chaque Test de l’artisan' },
}), { raison: 'la matière qu’un artisan emploie à un ouvrage : seule une Qualité la déclare', ticket: 738 });

const admissionRunique = (raison: string) => ({ raison, ticket: 7464 });

/** Des objets qu'admet un genre runique. DPG 33 l.29-33, 34 l.7, l.119, l.177, l.265, l.365 */
const supportsRuniquesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...CHAMPS_DE_L_OBJET_VISE,
  objets: refs('trapping', { min: 1 }).optional(),
  engins: refs('engin', { min: 1 }).optional(),
}).refine((s) => s.groupes || s.objets || s.engins, { message: 'Des supports nomment des Groupes, des objets ou des engins.' })
  .refine((s) => s.matiere === undefined || s.groupes, { message: 'La matière d’un support restreint ses Groupes : ils sont absents.' }), {
  ...LIBELLES_DE_L_OBJET_VISE,
  objets: { label: 'Objets nommés', inverseCodex: true, hint: 'Admis quels que soient leurs Groupes et leur matière' },
  engins: { label: 'Engins nommés', inverseCodex: true },
}), admissionRunique('les supports d’une forme de rune : seul le bloc `runique` d’`artefacts.json` les déclare'));

/** Ce que l'alerte d'une rune dit, selon le nombre de ses exemplaires sur un même objet. DPG 34 l.271 */
const messageDeRuneSchema = structureDuDomaine(nommerChamps(z.strictObject({ phrase: z.number().int().positive(), graveur: z.number().int().positive() }), {
  phrase: { label: 'Phrase dès', hint: 'Les exemplaires sur un même objet dont l’alerte dit la phrase saisie à la gravure' },
  graveur: { label: 'Graveur prévenu dès', hint: 'Les exemplaires sur un même objet dont l’alerte atteint aussi leur graveur, où qu’il soit' },
}), admissionRunique('le message d’une rune : seule la rune d’une Qualité le déclare'));

/** La rune naine : `dr` absent, elle ne s'apprend ni ne se grave. DPG 33 l.19, l.37, l.43, 34 l.13, l.155 */
export const runeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  dr: z.number().int().positive().optional(),
  majeure: z.literal(true).optional(),
  exempteDOrgueil: z.literal(true).optional(),
  message: messageDeRuneSchema.optional(),
}), {
  dr: { label: 'DR nécessaires', hint: 'Les DR du Test étendu de gravure ; absent, la rune ne se trouve que sur un objet' },
  majeure: { label: 'Rune maîtresse' },
  exempteDOrgueil: { label: 'Exempte de la Règle de l’Orgueil' },
  message: { label: 'Message enregistré', hint: 'La gravure demande une phrase, que répète l’alerte de la rune' },
}), admissionRunique('la rune naine : seule une Qualité la déclare'));

/** Ce qu'un objet ajoute aux Tests étendus des ouvrages d'une Compétence. DPG 26 l.43 */
export const modDOuvrageSchema = nommerChamps(z.strictObject({
  competence: ref('skill'),
  valeur: z.number().int(),
}), {
  competence: { label: 'Compétence' },
  valeur: { label: 'Modificateur' },
});

const ISSUES_D_UN_DEFAUT = {
  consumee: 'Consume l’objet en une minute',
  dissipee: 'S’éteint en une minute',
  ephemere: 'S’éteint à la fin de l’aventure',
  usure: 'Use l’objet à chaque aventure',
  capricieuse: 'Coûte 1 point de Chance par usage',
} as const;

/** L'issue d'un défaut de rune révélé. DPG 33 l.57-60 */
export const issueDeDefautSchema = enumNomme(ISSUES_D_UN_DEFAUT);

/** Le défaut d'une rune, tu tant qu'elle n'a pas servi, puis son issue. DPG 33 l.49-60 */
export const defautDeRuneSchema = enumNomme({ latent: 'Défaut caché', ...ISSUES_D_UN_DEFAUT });

/** Ce qui révèle le défaut d'une rune sans recharge ; le premier usage révèle celui des autres. DPG 33 l.51 */
const eveilDeRuneSchema = enumNomme({
  attaque: 'La première attaque ou le premier tir', coup: 'Le premier coup reçu', combat: 'Le début du premier combat',
});

/** Ce que les règles des runes chiffrent : combien en tient un objet, l'écart où deux objets runiques se jugent, et la table de leurs défauts. DPG 33 l.17, l.37, l.43, l.51-60 */
export const runesNainesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  parObjet: z.number().int().positive(),
  majeuresParObjet: z.number().int().positive(),
  voisinageMeters: z.number().positive(),
  /** DPG 33 l.51-60 */
  defauts: ref('table', undefined, 'tiree'),
}), {
  parObjet: { label: 'Runes au plus' },
  majeuresParObjet: { label: 'Runes maîtresses au plus' },
  voisinageMeters: { label: 'Voisinage de deux objets runiques', hint: 'En mètres, l’écart jusqu’où la Règle de l’Orgueil et celle de la Jalousie les jugent' },
  defauts: { label: 'Table des défauts', hint: 'Tirée quand une rune au défaut caché agit pour la première fois' },
}), admissionRunique('les nombres des règles des runes : seule leur fiche de `regles.json` les déclare'));

/** Une forme de rune naine : ses supports, et la portée de son bienfait. DPG 33 l.29-33, 34 l.265 */
export const formeRuniqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  supports: supportsRuniquesSchema,
  voisins: supportsRuniquesSchema.optional(),
  malusDesVoisins: z.number().int().negative().multipleOf(10).optional(),
  rayonMeters: z.number().positive().optional(),
  eveil: eveilDeRuneSchema,
  /** DPG 25 l.114 */
  supportsAuRayonDouble: refs('trapping', { min: 1 }).optional(),
  /** DPG 34 l.119 */
  etendueA: refs('trapping', { min: 1 }).optional(),
  /** DPG 20 l.275, l.514 */
  dotes: refs('trapping', { min: 1 }).optional(),
}).refine((r) => (r.voisins === undefined) === (r.malusDesVoisins === undefined), { path: ['malusDesVoisins'], message: 'Des supports voisins et leur malus se déclarent ensemble.' })
  .refine((r) => r.supportsAuRayonDouble === undefined || r.rayonMeters !== undefined, { path: ['rayonMeters'], message: 'Un rayon double celui de la forme : il est absent.' }), {
  supports: { label: 'Supports', hint: 'Les objets sur lesquels la rune se grave' },
  voisins: { label: 'Supports voisins', hint: 'Les objets sur lesquels la rune se grave avec un malus' },
  malusDesVoisins: { label: 'Malus des voisins', hint: 'Le modificateur du Test de gravure sur un support voisin' },
  eveil: { label: 'Révèle le défaut', hint: 'Ce qui compte pour la première activation d’une rune de cette forme' },
  rayonMeters: { label: 'Rayon (mètres)', hint: 'Absent, la rune n’agit que sur le porteur' },
  supportsAuRayonDouble: { label: 'Supports au rayon doublé', hint: 'Les supports sur lesquels la rune porte deux fois plus loin' },
  etendueA: { label: 'Étendue aux pièces', inverseCodex: true, hint: 'Portées avec un support gravé, ces pièces ont aussi le bienfait de la rune' },
  dotes: { label: 'Dotés gravés', hint: 'Les objets qu’une dotation donne gravés de cette forme sans qu’ils en soient un support' },
}), admissionRunique('la forme d’une rune naine : seul `artefacts.json` la déclare'));

export const fabricationSchema = nommerChamps(z.strictObject({
  composant: composantSchema.optional(),
  /** ZI 13 l.885 */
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

/** Un Métier qui prépare une forme, et le modificateur de son Test. ZI 13 l.448, l.458, l.469 */
const voieDePreparationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  metier: specDe('skill', 'metier'),
  mod: z.number().int().multipleOf(10).optional(),
  subType: ref('weaponGroup').optional(),
}), {
  metier: { label: 'Métier' },
  mod: { label: 'modificateur' },
  subType: { label: 'Sous-type', hint: 'Seulement pour une préparation de ce sous-type' },
}), { raison: 'un Métier d’une forme de préparation : seule sa fiche de `regles.json` les déclare', ticket: 738 });

/** Qui prépare une forme, et combien de jours elle se garde selon l'état de son composant. ZI 13 l.448-469 */
const formeDePreparationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  voies: z.array(voieDePreparationSchema).min(1).optional(),
  jours: z.partialRecord(conservationSchema, z.number().int().positive()),
}), {
  voies: { label: 'Métiers', hint: 'Vide : aucune Compétence ne la prépare, et elle ne s’achète pas' },
  jours: { label: 'Conservation (jours)', hint: 'Par état du composant ; un état absent ne donne pas cette forme' },
}), { raison: 'une forme de préparation : seule la fiche `preparation-alchimique` de `regles.json` les déclare', ticket: 738 });

/** Les formes de préparation. ZI 13 l.444-469 */
export const preparationsSchema = z.partialRecord(preparationSchema, formeDePreparationSchema);

/** Qui achète à l'artisan un de ses produits à son prix : la Difficulté du Test qui trouve l'acheteur, et s'il se trouve à
 *  peu près n'importe où. VDM 03 l.683-707 */
export const clienteleSchema = nommerChamps(z.strictObject({ difficulty: difficultySchema, partout: z.literal(true).optional() }), {
  difficulty: { label: 'Difficulté' }, partout: { label: 'N’importe où', hint: 'Sans la Taille du lieu que demande l’Activité' },
});
