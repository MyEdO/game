/**
 * L'OUVRAGE qu'une Activité fait mener à un héros d'un interlude à l'autre (`activities.json › ouvrage`, MyEdO/game#7490) : un
 * objet du catalogue, coté par le barème d'Artisanat (`regles.json › artisanat`), un travail à DR fixe que ses options cotent,
 * ou une rune sur un objet possédé. Lu par `engine/ouvrages.ts` et `noyau/interlude/`. LDB 23 l.76-102 ; CRB 048 l.98-127 ;
 * LSS 42 l.15-73 ; DPG 33 l.7-19
 */
import { z } from 'zod';
import { sceneFlowSchema } from '../defs-scenes/effets';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { sujetDuJetSchema } from './mecanique/valeursDOp';
import { nommerChamps, variante } from './meta';
import { ref, refOuSpec, refs } from './ref';
import { availabilitySchema, enumNomme } from './valeurs/enums';
import { difficultySchema } from './valeurs/difficulte';
import { echelonDeStatutSchema, favorLevelSchema } from './valeurs/recolte';
import { moneyPartialSchema } from './valeurs/monnaie';

const admission = (raison: string) => ({ raison, ticket: 7490 });

const gammeDArtisanatSchema = structureDuDomaine(nommerChamps(z.strictObject({ gamme: echelonDeStatutSchema, dr: z.number().int().positive() }), {
  gamme: { label: 'Gamme', hint: 'La plus forte pièce du prix listé' }, dr: { label: 'DR' },
}), admission('les DR d’une gamme de prix : seul le barème d’Artisanat en compte'));

/** Ce que gagne l'objet d'un Test étendu d'Étape quand chaque Étape a réussi à `drMin` DR au moins. DSLF 118 l.57 */
export const soinDeLAchevementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  drMin: z.number().int().positive(),
  facteur: z.number().int().positive(),
  qualities: refs('quality', { min: 1 }).optional(),
}), {
  drMin: { label: 'DR de chaque Étape, au moins' }, facteur: { label: 'Multiple de la valeur' }, qualities: { label: 'Atouts de l’objet' },
}), { raison: 'l’ouvrage soigné d’un Test étendu d’Étape : seule l’Activité qui le mène le déclare', ticket: 8014 });

/** Ce que cote un ouvrage d'Artisanat. LDB 23 l.76-95 ; CRB 048 l.100-127 */
export const baremeDArtisanatSchema = structureDuDomaine(nommerChamps(z.strictObject({
  gammes: listeCle(gammeDArtisanatSchema, 'gamme', { min: { taille: 1, message: 'le barème cote chaque gamme de prix' } }),
  difficulties: z.record(availabilitySchema, difficultySchema),
  drParAtout: z.number().int().positive(),
  partDuPrix: z.number().int().positive(),
}), {
  gammes: { label: 'Gammes de prix' },
  difficulties: { label: 'Difficultés', hint: 'Par Disponibilité de l’objet' },
  drParAtout: { label: 'DR par Atout' },
  partDuPrix: { label: 'Matériaux', hint: 'La part du prix de l’objet, en pour cent' },
}), admission('le barème d’Artisanat : seule sa fiche de `regles.json` le déclare'));

const donDOuvrageSchema = structureDuDomaine(nommerChamps(z.strictObject({ objet: ref('trapping'), unites: z.number().int().positive().optional() }), {
  objet: { label: 'Objet' }, unites: { label: 'Unités' },
}), admission('l’objet que donne un ouvrage à DR fixe : seule l’Activité qui le mène le déclare'));

const valeurDOptionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1).optional(),
  dr: z.number().int().optional(),
  moitie: z.literal(true).optional(),
  quality: ref('quality').optional(),
  specialisation: z.string().min(1).optional(),
  donne: donDOuvrageSchema.optional(),
  materiaux: moneyPartialSchema.optional(),
  difficulty: difficultySchema.optional(),
  activites: z.number().int().min(2).optional(),
  acheve: sceneFlowSchema.optional(),
  ...champsDAcces,
}).superRefine((v, ctx) => {
  if (v.dr !== undefined && v.moitie) ctx.addIssue({ code: 'custom', path: ['moitie'], message: `option « ${v.id} » : elle ajoute des DR ou les divise par deux, jamais les deux.` });
  if (!v.label && !v.quality && !v.specialisation && !v.donne) ctx.addIssue({ code: 'custom', path: ['label'], message: `option « ${v.id} » : sans Qualité, spécialisation ni objet qui la nomme, elle porte son libellé.` });
  refuserLAccesMuet(v, ctx, 'une option d’ouvrage');
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' }, hint: 'Absent : celui de sa Qualité, de sa spécialisation ou de son objet' },
  dr: { label: 'DR', hint: 'Ajoutés aux DR à réunir, ou retranchés' },
  moitie: { label: 'DR divisés par deux', hint: 'Arrondis au supérieur' },
  quality: { label: 'Qualité donnée', hint: 'Que porte l’objet achevé' },
  specialisation: { label: 'Spécialisation donnée', hint: 'De l’objet achevé, dans le registre que déclare sa fiche', texte: { regime: 'technique' } },
  donne: { label: 'Objet achevé', hint: 'À la place de celui de l’ouvrage' },
  materiaux: { label: 'Matériaux', hint: 'Payés à l’engagement, en plus de ceux de l’ouvrage' },
  difficulty: { label: 'Difficulté', hint: 'Du Test qui l’achève, à la place de celle de l’Activité' },
  activites: { label: 'Activités', hint: 'Que prend son premier Test, préparation comprise ; absent : une' },
  acheve: { label: 'À l’achèvement' },
  ...META_DE_L_ACCES,
}), admission('une option d’un ouvrage à DR fixe : seule l’Activité qui le mène en déclare'));

const groupeDOptionsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  auPlus: z.number().int().positive().optional(),
  valeurs: listeCle(valeurDOptionSchema, 'id', { min: { taille: 1, message: 'un groupe d’options en offre au moins une' } }),
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  auPlus: { label: 'Au plus', hint: 'Combien s’en prennent, de zéro à ce nombre ; absent : une et une seule, la première ouverte d’office' },
  valeurs: { label: 'Options' },
}), admission('un groupe d’options d’un ouvrage à DR fixe : seule l’Activité qui le mène en déclare'));

const voieDEquipeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...sujetDuJetSchema.pick({ skill: true }).required().shape,
  difficulty: difficultySchema.optional(),
}), { skill: { label: 'Compétence' }, difficulty: { label: 'Difficulté' } }), admission('le Test que tient un seul de l’équipe d’un ouvrage : seule l’Activité qui le mène le déclare'));

const aideDEquipeSchema = structureDuDomaine(nommerChamps(z.strictObject({ sorte: ref('serviceDeLieu'), marque: z.string().min(1) }), {
  sorte: { label: 'Établissement' }, marque: { label: 'Ses gens', texte: { regime: 'technique' } },
}), admission('les gens qui aident l’équipe d’un ouvrage : seule l’Activité qui le mène les déclare'));

const equipeDOuvrageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  voie: voieDEquipeSchema.optional(),
  aide: aideDEquipeSchema.optional(),
}), {
  voie: { label: 'Test d’un seul équipier', hint: 'Celui qu’un seul de l’équipe, toujours le même, peut tenter au lieu de ceux de l’Activité' },
  aide: { label: 'Aide de gens', hint: 'Une séance faite, chaque personne de cette marque, dans la même ville, ajoute 1 DR à la clôture de l’interlude' },
}), admission('l’équipe d’un ouvrage que plusieurs héros poursuivent : seule l’Activité qui le mène en déclare'));

const rendementSchema = structureDuDomaine(nommerChamps(z.strictObject({ parDR: z.number().int().positive(), max: z.number().int().positive() }), {
  parDR: { label: 'Par DR (%)' }, max: { label: 'Au plus (%)' },
}), admission('les unités qu’ajoutent les DR du Test qui achève un ouvrage : seule l’Activité qui le mène les déclare'));

const ouvrageFixeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  cote: z.literal('fixe'),
  dr: z.number().int().min(0).optional(),
  prealable: difficultySchema.optional(),
  materiaux: moneyPartialSchema.optional(),
  outillage: z.literal(true).optional(),
  rendement: rendementSchema.optional(),
  surPlace: z.literal(true).optional(),
  donne: donDOuvrageSchema.optional(),
  acheve: sceneFlowSchema.optional(),
  options: listeCle(groupeDOptionsSchema, 'id').optional(),
  equipe: equipeDOuvrageSchema.optional(),
  ...champsDAcces,
}).superRefine((o, ctx) => {
  const { donne, options } = o;
  refuserLAccesMuet(o, ctx, 'un ouvrage');
  if (o.dr === undefined && o.prealable) ctx.addIssue({ code: 'custom', path: ['prealable'], message: 'un Test préalable précède des DR à réunir (« dr »).' });
  options?.forEach((g, i) => g.valeurs.forEach((v, j) => {
    if (o.dr === undefined && (v.dr !== undefined || v.moitie)) ctx.addIssue({ code: 'custom', path: ['options', i, 'valeurs', j], message: `option « ${v.id} » : un seul Test achève cet ouvrage, qui ne réunit aucun DR.` });
    if (!donne && !v.donne && (v.quality || v.specialisation !== undefined)) ctx.addIssue({ code: 'custom', path: ['options', i, 'valeurs', j], message: `option « ${v.id} » : une Qualité ou une spécialisation se donne à l’objet achevé (« donne »).` });
  }));
}), {
  cote: { label: 'Cote', hint: 'Les DR de l’Activité et de ses options' },
  dr: { label: 'DR', hint: 'À réunir avant les options ; absent : un seul Test réussi l’achève' },
  prealable: { label: 'Test préalable', hint: 'Difficulté du Test simple à réussir avant de réunir ses DR' },
  materiaux: { label: 'Matériaux', hint: 'Payés à l’engagement' },
  outillage: { label: 'Outils et atelier exigés', hint: 'Ceux du Métier de son Test' },
  rendement: { label: 'Rendement', hint: 'Unités en plus, par DR du Test qui l’achève' },
  surPlace: { label: 'Sur place', hint: 'Poursuivi dans la seule ville où il a commencé' },
  donne: { label: 'Objet achevé' },
  acheve: { label: 'À l’achèvement', hint: 'Avant ce que jouent ses options' },
  options: { label: 'Options', hint: 'Leurs DR se comptent dans l’ordre des groupes' },
  equipe: { label: 'Équipe', hint: 'Présente : les autres héros du groupe le poursuivent aussi' },
  when: { label: 'condition', hint: 'Pour le commencer' },
  refus: META_DE_L_ACCES.refus,
}), admission('un ouvrage à DR fixe : seule l’Activité qui le mène le déclare'));

const ouvrageDuCatalogueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  cote: z.literal('bareme'),
}), { cote: { label: 'Cote', hint: 'L’objet du catalogue que choisit l’artisan, coté par le barème d’Artisanat' } }), admission('l’ouvrage d’Artisanat : seule l’Activité qui le mène le déclare'));

const ouvrageDeRuneSchema = structureDuDomaine(nommerChamps(z.strictObject({
  cote: z.literal('rune'),
  difficulties: z.record(enumNomme({ ordinaire: 'Ordinaire', majeure: 'Maîtresse' }), difficultySchema),
  /** DPG 33 l.19 */
  outilsDe: refOuSpec('skill'),
  /** DPG 33 l.7 */
  faveur: favorLevelSchema.optional(),
}), {
  cote: { label: 'Cote', hint: 'Une rune que l’artisan a apprise, sur un objet possédé : les DR de sa fiche' },
  difficulties: { label: 'Difficultés', hint: 'D’une rune ordinaire, ou maîtresse' },
  outilsDe: { label: 'Métier des outils', hint: 'Le Métier dont il faut les outils et l’atelier' },
  faveur: { label: 'Faveur due', hint: 'Une par ouvrage engagé dans l’atelier d’autrui' },
}), { raison: 'la gravure d’une rune : seule l’Activité qui la mène la déclare', ticket: 7464 });

/** L'ouvrage que mène une Activité : ce qui en fixe les DR (`cote`). */
export const ouvrageDActiviteSchema = z.discriminatedUnion('cote', [
  variante('Objet du catalogue', ouvrageDuCatalogueSchema), variante('Travail à DR fixe', ouvrageFixeSchema), variante('Rune sur un objet possédé', ouvrageDeRuneSchema),
]);

/** Un ouvrage à DR fixe (`ouvrageFixeSchema`). */
export type OuvrageFixe = z.output<typeof ouvrageFixeSchema>;
/** La gravure d'une rune (`ouvrageDeRuneSchema`). */
export type OuvrageDeRune = z.output<typeof ouvrageDeRuneSchema>;
/** Un groupe d'options d'un ouvrage à DR fixe, et l'une d'elles. */
export type GroupeDOptions = NonNullable<OuvrageFixe['options']>[number];
export type ValeurDOption = GroupeDOptions['valeurs'][number];
/** Le barème d'Artisanat (`baremeDArtisanatSchema`). */
export type BaremeDArtisanat = z.output<typeof baremeDArtisanatSchema>;
