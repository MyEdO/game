/**
 * LES EFFETS PROPRES À L'ENTRE-DEUX-AVENTURES : ce que joue le Flow d'une Activité et qu'aucune op ne dit. Chacun lit, sur le
 * porteur de son Flow, la composition du héros (`PorteurDuFlow.composition`). LDB 23 ; CRB 048 ;
 * `docs/plans/2026-12-01-lieu-unique.md` § 7.4
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from '../grammaire/meta';
import { recordDIds, ref, refs } from '../grammaire/ref';
import { voieDeGroupeSchema } from '../grammaire/dressage';
import { enumNomme } from '../grammaire/valeurs/enums';
import { difficultySchema } from '../grammaire/valeurs/difficulte';
import { statutDesGainsSchema } from '../grammaire/valeurs/recolte';
import { graviteSchema } from '../grammaire/justice';
import { testFixeSchema } from '../grammaire/mecanique/tests';

const nomDuType = { type: { label: 'type' } } as const;

/** Le gain du Statut du héros à `pct` pour cent, crédité après le gaspillage : ses Revenus, qui maintiennent son rang, ou
 *  un gain à part (`horsDuRang`) ; au Statut `statut` quand il passe le sien, ou toujours s'il s'impose ; aux seules
 *  Carrières `carrieres`. LDB 08 l.110-118 ; LDB 23 l.189, l.238 ; CRB 048 l.131, l.143-155 ; Lustria 88 l.49-52 ; LSS 41 l.9, l.53 */
export const revenusSchema = nommerChamps(z.strictObject({
  type: z.literal('revenus'),
  pct: z.number().int().min(0),
  statut: statutDesGainsSchema.optional(),
  carrieres: refs('career', { min: 1 }).optional(),
  horsDuRang: z.literal(true).optional(),
}), {
  ...nomDuType, pct: { label: 'part du gain, en pour cent' },
  statut: { label: 'Statut compté', hint: 'Le Statut que le héros compte pour ses gains, quand il passe le sien ou s’impose' },
  carrieres: { label: 'carrières', texte: { regime: 'technique' }, hint: 'Présentes : le gain ne va qu’aux héros de ces Carrières' },
  horsDuRang: { label: 'hors du rang', hint: 'Présent : le gain ne vaut pas les Revenus pour les devoirs du rang' },
});

/** Le héros acquiert le Talent que sa composition choisit, au prix de ses PX ; `enVain` : ses PX sont perdus, et sa prochaine
 *  tentative plus facile. LDB 23 l.64-70 ; CRB 048 l.224-226 */
export const apprendreLeTalentSchema = nommerChamps(z.strictObject({ type: z.literal('apprendreLeTalent'), enVain: z.literal(true).optional() }), { ...nomDuType, enVain: { label: 'en vain' } });

/** Le héros s'entraîne à la Caractéristique ou à la Compétence que sa composition choisit. LDB 23 l.130-134 ; CRB 048 l.216 */
export const sEntrainerSchema = nommerChamps(z.strictObject({ type: z.literal('sEntrainer') }), nomDuType);

/** Ce que l'étude de l'objet composé apprend : `tout` ; `visible`, son nom et ses Particularités évidentes ; `uneCachee`, une
 *  cachée de plus ; `activation`, comment il s'active ; `evident`, ses seules Particularités évidentes. ADE II 21 l.43-52 ;
 *  ACE 93 l.33-42 */
export const identifierLObjetSchema = nommerChamps(z.strictObject({
  type: z.literal('identifierLObjet'),
  apprend: enumNomme({
    tout: 'tout', visible: 'l’objet et ses Particularités évidentes', uneCachee: 'l’objet et une Particularité cachée', activation: 'l’objet et comment l’activer', evident: 'ses seules Particularités évidentes',
  }),
}), { ...nomDuType, apprend: { label: 'ce qui s’apprend' } });

/** Le héros confond l'objet étudié avec un autre, et lui soupçonne à tort `soupcons` Particularités. ADE II 21 l.50-52 */
export const seMeprendreSchema = nommerChamps(z.strictObject({ type: z.literal('seMeprendre'), soupcons: z.number().int().min(0) }), { ...nomDuType, soupcons: { label: 'Particularités soupçonnées à tort' } });

/** Le héros subit l'énergie étrangère de l'objet ou du Sort qu'il étudiait. TT 11 l.114-120 */
export const subirLEnergieEtudieeSchema = nommerChamps(z.strictObject({ type: z.literal('subirLEnergieEtudiee') }), nomDuType);

/** Le héros maîtrise l'arme inhabituelle que sa composition choisit. ACE 93 l.17-21 */
export const maitriserLArmeSchema = nommerChamps(z.strictObject({ type: z.literal('maitriserLArme') }), nomDuType);

/** Le héros mémorise aussitôt le Sort que sa composition choisit, `remiseParDR` PX de moins par DR. ACE 93 l.55 */
export const memoriserLeSortSchema = nommerChamps(z.strictObject({ type: z.literal('memoriserLeSort'), remiseParDR: z.number().int().min(1) }), { ...nomDuType, remiseParDR: { label: 'remise en PX par DR' } });

/** La bête composée apprend la discipline choisie, par le Dressage ou, d'un Groupe de `voiesParGroupe`, par une voie de plus.
 *  LDB 23 l.128 ; CRB 048 l.49 ; ADE3 70 l.5 */
export const dresserLaBeteSchema = nommerChamps(z.strictObject({ type: z.literal('dresserLaBete'), voiesParGroupe: z.array(voieDeGroupeSchema).min(1).optional() }), {
  ...nomDuType, voiesParGroupe: { label: 'Voies par groupe de bêtes', hint: 'Compétence de plus pour apprendre une discipline aux bêtes d’un groupe' },
});

/** Le héros rend à l'armure composée un PA par DR, ou la règle à son porteur. ADE3 22 l.27 ; ADE3 24 l.26-30 */
export const reparerLArmureSchema = nommerChamps(z.strictObject({ type: z.literal('reparerLArmure') }), nomDuType);

/** Le héros tient le Plan de l'invention composée, l'une des `recettes`, chacune une Trapping et ses composants ; il la
 *  construira à `difficulteDeConstruction`, sur des matériaux de `materiaux` fois leur prix cumulé, ou la commandera
 *  à `commande` fois ce prix. CRB 048 l.161-170 ; LDB 23 l.153-161 */
export const planifierLInventionSchema = nommerChamps(z.strictObject({
  type: z.literal('planifierLInvention'),
  recettes: recordDIds('trapping', refs('trapping', { min: 2 })),
  difficulteDeConstruction: difficultySchema,
  materiaux: z.number().int().min(1),
  commande: z.number().int().min(1),
}), {
  ...nomDuType, recettes: { label: 'Recettes d’invention', texte: { regime: 'technique' }, hint: 'Par Trapping produite, ses composants' },
  difficulteDeConstruction: { label: 'Difficulté de la Construction', hint: 'Difficulté imposée de l’Artisanat qui construit une invention planifiée' },
  materiaux: { label: 'Matériaux de la Construction', hint: 'Multiple du prix cumulé des composants, payé par l’Artisanat' },
  commande: { label: 'Commission de la Construction', hint: 'Multiple du prix cumulé des composants, payé à la Commission' },
});

/** Le dépôt de Mécénat composé est soldé, `pct` pour cent rendus. ACE 93 l.45-65 */
export const rendreLeMecenatSchema = nommerChamps(z.strictObject({ type: z.literal('rendreLeMecenat'), pct: z.number().int().min(0) }), { ...nomDuType, pct: { label: 'part rendue, en pour cent' } });

/** Le héros accomplit le Rituel composé. VDM 13 l.13 */
export const accomplirLeRituelSchema = nommerChamps(z.strictObject({ type: z.literal('accomplirLeRituel') }), nomDuType);

/** Le détenu tente son évasion par l'une des `voies` : la table de ses issues, lue par valeur (1 l'évadé, 2 le complice reconnu,
 *  3 le complice pris, 4 le complice resté dans l'ombre), celle d'un prisonnier de guerre (`captif`, MyEdO/game#7707), et en
 *  prison, par gravité du délit, la Difficulté (`difficulties`) et le total de DR à atteindre (`drCible`) en `tentativesMax`
 *  Rounds ; aux cellules d'un poste, les Tests de ses voies, une fois. DSLF 095 l.7-17 */
export const sEvaderSchema = nommerChamps(z.strictObject({
  type: z.literal('sEvader'),
  voies: z.array(testFixeSchema).min(1),
  table: ref('table', undefined, 'parValeur'),
  captif: ref('table', undefined, 'parValeur'),
  tentativesMax: z.number().int().min(1),
  difficulties: z.record(graviteSchema, difficultySchema),
  drCible: z.record(graviteSchema, z.number().int().min(1)),
}), {
  ...nomDuType, voies: { label: 'Tests au choix' }, table: { label: 'table des issues', texte: { regime: 'technique' } },
  captif: { label: 'table des issues d’un prisonnier de guerre', texte: { regime: 'technique' } }, tentativesMax: { label: 'Rounds' },
  difficulties: { label: 'Difficulté en prison, par gravité du délit' }, drCible: { label: 'DR à atteindre en prison, par gravité du délit' },
});

/** L'amende du détenu se paie. DSLF 090 l.9, l.29 */
export const payerLAmendeSchema = nommerChamps(z.strictObject({ type: z.literal('payerLAmende') }), nomDuType);

/** Le héros passe commande de l'article composé. LDB 23 l.176-182 ; CRB 048 l.78-84 */
export const passerCommandeSchema = nommerChamps(z.strictObject({ type: z.literal('passerCommande') }), nomDuType);

/** Le héros travaille à acquitter la Faveur composée. LDB 23 l.137-149 ; CRB 048 l.196-206 */
export const acquitterLaFaveurSchema = nommerChamps(z.strictObject({ type: z.literal('acquitterLaFaveur') }), nomDuType);

/** Le héros passe au niveau suivant de sa Carrière, ou en change (`porte`). CRB 048 l.45, l.72 */
export const changerDeCarriereSchema = nommerChamps(z.strictObject({ type: z.literal('changerDeCarriere'), porte: enumNomme({ niveau: 'niveau suivant', carriere: 'autre Carrière' }) }), { ...nomDuType, porte: { label: 'ce qui s’ouvre' } });

/** Les Effets de l'entre-deux-aventures, tels que l'union `effectSchema` les compose. */
export const EFFETS_D_INTERLUDE = [
  revenusSchema, apprendreLeTalentSchema, sEntrainerSchema, identifierLObjetSchema, seMeprendreSchema, subirLEnergieEtudieeSchema,
  maitriserLArmeSchema, memoriserLeSortSchema, dresserLaBeteSchema, reparerLArmureSchema, planifierLInventionSchema, rendreLeMecenatSchema,
  accomplirLeRituelSchema, sEvaderSchema, payerLAmendeSchema, passerCommandeSchema, acquitterLaFaveurSchema, changerDeCarriereSchema,
] as const;
export type EffetDInterlude = z.infer<(typeof EFFETS_D_INTERLUDE)[number]>;

const nommer = (noeud: z.ZodType, label: string): void => { nommerNoeud(noeud, { label, nom: `effet ${label}` }); };
nommer(revenusSchema, 'Gagner ses Revenus');
nommer(apprendreLeTalentSchema, 'Apprendre un Talent');
nommer(sEntrainerSchema, 'S’entraîner');
nommer(identifierLObjetSchema, 'Identifier un objet');
nommer(seMeprendreSchema, 'Se méprendre sur un objet');
nommer(subirLEnergieEtudieeSchema, 'Subir l’énergie étudiée');
nommer(maitriserLArmeSchema, 'Maîtriser une arme');
nommer(memoriserLeSortSchema, 'Mémoriser un Sort');
nommer(dresserLaBeteSchema, 'Dresser une bête');
nommer(reparerLArmureSchema, 'Réparer une armure');
nommer(planifierLInventionSchema, 'Planifier une invention');
nommer(rendreLeMecenatSchema, 'Rendre un Mécénat');
nommer(accomplirLeRituelSchema, 'Accomplir un Rituel');
nommer(sEvaderSchema, 'S’évader');
nommer(payerLAmendeSchema, 'Payer l’amende');
nommer(passerCommandeSchema, 'Passer commande');
nommer(acquitterLaFaveurSchema, 'Acquitter une Faveur');
nommer(changerDeCarriereSchema, 'Changer de Carrière');
