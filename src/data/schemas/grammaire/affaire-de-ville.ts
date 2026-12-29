/**
 * UNE AFFAIRE DE VILLE (MyEdO/game#7769) : ce qui la fait naître au lieu, et les issues que son gouvernement tranche, chacune à ses
 * thèmes, son coût et ce qu'elle fait au lieu (`noyau/affairesDeVille.ts`). Vocabulaire clos : une affaire ne touche que le lieu.
 * EERC 102 ; EERC 108 l.5-39 ; EDOC 05 l.238-240
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { themeDeVilleSchema, themesPesesSchema } from './gouvernement';
import { structureDuDomaine } from './interne/domaine';
import { facteurDuneJaugeDeLieuSchema } from './jauge';
import { nommerChamps, nommerNoeud } from './meta';
import { ref, type PorteeLocale } from './ref';
import { enumNomme } from './valeurs/enums';

const D_UNE_AFFAIRE = { raison: 'une forme des affaires d’une ville : seul leur catalogue (`affaires-de-ville.json`) la compose', ticket: 7769 } as const;

/** L'impôt par tête d'un lieu. EDOC 05 l.238-240 */
export const niveauDImpotSchema = nommerNoeud(enumNomme({ bas: 'bas', ordinaire: 'ordinaire', haut: 'haut' }), { nom: 'impôt' });

/** Ce que la ville fait de ses rues. MCLB 02 l.2304 */
export const soinDesRuesSchema = nommerNoeud(enumNomme({ tenues: 'tenues', laissees: 'laissées à l’abandon' }), { nom: 'soin des rues' });

/** Ce que la ville fait des cargaisons à ses portes : les fouiller à une table (`MapPlace.controle`), ou les laisser passer. EDOC 05 l.240 */
const portesDeLaVilleSchema = structureDuDomaine(nommerChamps(z.strictObject({ controle: ref('table', undefined, 'tiree').optional() }), {
  controle: { label: 'Fouille des cargaisons', hint: 'Vide : elles passent' },
}), D_UNE_AFFAIRE);

/** Les issues d'une affaire, dont celle qui vaut sans décision. */
export const ISSUES_DE_L_AFFAIRE = { collection: 'issues', catalogue: 'issues de l’affaire' } as const satisfies PorteeLocale;

/** Le plafond d'humeur des habitants sous lequel naît une affaire. EERC 108 l.5-39 */
const humeurAuPlusSchema = structureDuDomaine(nommerChamps(z.strictObject({ jauge: ref('jauge', undefined, 'lieu'), auPlus: z.number().int() }), {
  jauge: { label: 'Jauge du lieu' },
  auPlus: { label: 'Au plus' },
}), D_UNE_AFFAIRE);

/** Ce qui fait naître une affaire : tout ce qui est écrit doit être vrai au lieu. */
export const naissanceDAffaireSchema = structureDuDomaine(nommerChamps(z.strictObject({
  humeur: humeurAuPlusSchema.optional(),
  caisseAuPlus: z.number().min(0).optional(),
  caisseAuMoins: z.number().min(0).optional(),
  impot: z.array(niveauDImpotSchema).min(1).optional(),
  menace: z.literal(true).optional(),
  refugies: z.literal(true).optional(),
}).refine((q) => Object.keys(q).length > 0, { error: 'Une affaire naît de quelque chose : écrivez au moins une condition.' }), {
  humeur: { label: 'Humeur des habitants' },
  caisseAuPlus: { label: 'Caisse au plus', hint: 'En semaines de recettes de la ville' },
  caisseAuMoins: { label: 'Caisse au moins', hint: 'En semaines de recettes de la ville' },
  impot: { label: 'Impôt' },
  menace: { label: 'L’ennemi approche', hint: 'Et la milice n’est pas encore aux travaux' },
  refugies: { label: 'Des réfugiés engorgent la ville' },
}), D_UNE_AFFAIRE);

/** Les hommes en armes qu'une décision demande pour être tenue, et ce que les habitants en pensent sans eux. EERC 108 l.39 */
const tenueDIssueSchema = structureDuDomaine(nommerChamps(z.strictObject({ hommes: z.number().int().min(1), sinon: facteurDuneJaugeDeLieuSchema }), {
  hommes: { label: 'Hommes en armes au lieu' },
  sinon: { label: 'Sans eux' },
}), D_UNE_AFFAIRE);

/** Ce qu'une issue fait au lieu. */
export const effetsDIssueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  humeur: facteurDuneJaugeDeLieuSchema.optional(),
  tenue: tenueDIssueSchema.optional(),
  impot: niveauDImpotSchema.optional(),
  guet: z.number().int().min(-100).max(100).optional(),
  corvee: z.literal(true).optional(),
  portes: portesDeLaVilleSchema.optional(),
  rues: soinDesRuesSchema.optional(),
  renvoi: z.literal(true).optional(),
  construit: themeDeVilleSchema.optional(),
}), {
  humeur: { label: 'Sur l’humeur des habitants' },
  tenue: { label: 'Demande des hommes', hint: 'Trop peu d’hommes : son effet sur l’humeur change' },
  impot: { label: 'Porte l’impôt à' },
  guet: { label: 'Complet du Guet', hint: 'En plus ou en moins, en pour cent' },
  corvee: { label: 'Met la milice aux travaux', hint: 'Tant que l’ennemi menace' },
  portes: { label: 'Aux portes' },
  rues: { label: 'Les rues' },
  renvoi: { label: 'Renvoie les réfugiés', hint: 'Et n’en accueille pas d’une semaine' },
  construit: { label: 'Bâtit ce qui sert', hint: 'La construction du lieu qui le sert le mieux, au prix de la caisse' },
}), D_UNE_AFFAIRE);

/** Une issue proposée au vote. */
export const issueDAffaireSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  themes: themesPesesSchema.optional(),
  coute: z.number().positive().optional(),
  effects: effetsDIssueSchema.optional(),
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Décision', texte: { regime: 'designation' } },
  themes: { label: 'Ce qu’elle sert ou dessert' },
  coute: { label: 'Coûte à la ville', hint: 'En semaines de recettes' },
  effects: { label: 'Effets sur le lieu' },
}), D_UNE_AFFAIRE);

export const issuesDAffaireSchema = listeCle(issueDAffaireSchema, 'id', { min: { taille: 2, message: 'Une affaire se tranche entre deux issues au moins.' } });
