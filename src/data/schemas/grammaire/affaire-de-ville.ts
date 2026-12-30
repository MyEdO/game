/**
 * UNE AFFAIRE DE VILLE (MyEdO/game#7769) : ce qui la fait naître au lieu, et les issues que son gouvernement tranche, chacune à ses
 * thèmes, son coût et ce qu'elle fait au lieu (`noyau/affairesDeVille.ts`). Vocabulaire clos : une affaire ne touche que le lieu.
 * EERC 102 ; EERC 108 l.5-39 ; EDOC 027 l.5-7
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { themeDeVilleSchema, themesPesesSchema } from './gouvernement';
import { facteurDuneJaugeDeLieuSchema } from './jauge';
import { nommerChamps, nommerNoeud } from './meta';
import { ref, type PorteeLocale } from './ref';
import { enumNomme } from './valeurs/enums';

/** L'impôt par tête d'un lieu. EDOC 027 l.5-7 */
export const niveauDImpotSchema = nommerNoeud(enumNomme({ bas: 'bas', ordinaire: 'ordinaire', haut: 'haut' }), { nom: 'impôt' });

/** Ce que la ville fait de ses rues. MCLB 30 l.38 */
export const soinDesRuesSchema = nommerNoeud(enumNomme({ tenues: 'tenues', laissees: 'laissées à l’abandon' }), { nom: 'soin des rues' });

/** Ce que la ville fait des cargaisons à ses portes : les fouiller à une table (`MapPlace.controle`), ou les laisser passer. EDOC 027 l.7 */
const portesDeLaVilleSchema = nommerChamps(z.strictObject({ controle: ref('table', undefined, 'tiree').optional() }), {
  controle: { label: 'Fouille des cargaisons', hint: 'Vide : elles passent' },
});

/** Les issues d'une affaire, dont celle qui vaut sans décision. */
export const ISSUES_DE_L_AFFAIRE = { collection: 'issues', catalogue: 'issues de l’affaire' } as const satisfies PorteeLocale;

/** Le plafond d'humeur des habitants sous lequel naît une affaire. EERC 108 l.5-39 */
const humeurAuPlusSchema = nommerChamps(z.strictObject({ jauge: ref('jauge', undefined, 'lieu'), auPlus: z.number().int() }), {
  jauge: { label: 'Jauge du lieu' },
  auPlus: { label: 'Au plus' },
});

/** Ce qui fait naître une affaire : tout ce qui est écrit doit être vrai au lieu. */
export const naissanceDAffaireSchema = nommerChamps(z.strictObject({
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
});

/** Les hommes en armes qu'une décision demande pour être tenue, et ce que les habitants en pensent sans eux. EERC 108 l.39 */
const tenueDIssueSchema = nommerChamps(z.strictObject({ hommes: z.number().int().min(1), sinon: facteurDuneJaugeDeLieuSchema }), {
  hommes: { label: 'Hommes en armes au lieu' },
  sinon: { label: 'Sans eux' },
});

/** Ce qu'une issue fait au lieu. */
export const effetsDIssueSchema = nommerChamps(z.strictObject({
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
});

/** Une issue proposée au vote. */
export const issueDAffaireSchema = nommerChamps(z.strictObject({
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
});

export const issuesDAffaireSchema = listeCle(issueDAffaireSchema, 'id', { min: { taille: 2, message: 'Une affaire se tranche entre deux issues au moins.' } });
