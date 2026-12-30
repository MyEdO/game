/**
 * L'INTÉGRITÉ d'un lieu que tient une règle (`regles.json › integrite`) : ses paliers par score d'instabilité, les actes
 * qui la mettent en jeu et la table où leur d100 se lit, le score ajouté, l'éboulement et l'effondrement. Le lieu
 * (scène, temps d'Étape) désigne la règle et son score (`integriteDuLieuSchema`). Lu par `engine/integrite.ts` et
 * `noyau/integrite.ts`. LSS 38 l.80-118 ; LSS 35 l.65
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { nommerChamps } from './meta';
import { flowSchema } from './mecanique/declarationsRecursives';
import { testFixeSchema } from './mecanique/tests';
import { ref, refs } from './ref';
import { acteDeRisqueSchema, cibleEtendueSchema, palierSchema } from './valeurs/plages';
import { enumNomme } from './valeurs/enums';
import { sizeCategorySchema } from './valeurs/profil';

/** Ce que le jet fait du lieu, du plus bénin au pire. LSS 38 l.96-102 */
export const issueDuRisqueSchema = enumNomme({ aucune: 'Aucun effet', degradation: 'Intégrité dégradée', eboulement: 'Éboulement', effondrement: 'Effondrement' });
export type IssueDuRisque = z.output<typeof issueDuRisqueSchema>;

/** Un palier d’Intégrité. */
const palierDIntegriteSchema = nommerChamps(z.strictObject({ id: z.string(), label: z.string().min(1), ...palierSchema.shape }), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  seuil: { label: 'Score', hint: 'Le score d’instabilité à partir duquel le lieu est à ce palier' },
});

/** Une ligne de la table des actes qui mettent un lieu en péril. */
const risqueSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().min(1),
  actes: z.array(acteDeRisqueSchema).min(1),
  qualities: refs('quality', { min: 1 }).optional(),
  sizes: z.array(sizeCategorySchema).min(1).optional(),
  issues: z.array(issueDuRisqueSchema).min(1),
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  actes: { label: 'Actes' },
  qualities: { label: 'Atouts et Défauts de l’arme', hint: 'L’attaque n’en relève que si son arme porte l’un d’eux ; absent : toute arme' },
  sizes: { label: 'Tailles', hint: 'Les Tailles de l’auteur de l’acte ; absent : toutes' },
  issues: { label: 'Issues', hint: 'Une par colonne de la table' },
});

/** La chute de pierres d’un lieu fragile. */
const eboulementSchema = nommerChamps(z.strictObject({ radiusM: z.number().positive(), flow: flowSchema }), {
  radiusM: { label: 'Rayon (m)', hint: 'Autour de l’auteur de l’acte, lui compris' },
  flow: { label: 'Effet', hint: 'Joué sur chaque créature du rayon' },
});

/** L’unique Test commun qui dégage les ensevelis. */
const degagementSchema = nommerChamps(z.strictObject({ voies: z.array(testFixeSchema).min(1), ...cibleEtendueSchema.shape }), {
  voies: { label: 'Tests au choix', hint: 'Chacun fait le sien, sur sa meilleure voie' },
  drCible: { label: 'DR à atteindre', hint: 'La somme des DR de tous' },
});

/** L’effondrement d’un lieu fragile. */
const effondrementSchema = nommerChamps(z.strictObject({ flow: flowSchema, degagement: degagementSchema }), {
  flow: { label: 'Effet', hint: 'Joué sur chaque créature du lieu' },
  degagement: { label: 'Dégagement', hint: 'Manqué, les ensevelis suffoquent' },
});

/** L’Intégrité d’un lieu. */
export const integriteSchema = nommerChamps(z.strictObject({
  paliers: listeCle(palierDIntegriteSchema, 'id', { min: { taille: 1, message: 'une Intégrité a au moins un palier' } }),
  colonnes: z.array(z.number().int()).min(1),
  risques: listeCle(risqueSchema, 'id'),
  eboulement: eboulementSchema,
  effondrement: effondrementSchema,
}).superRefine(({ colonnes, risques }, ctx) => {
  if (colonnes.some((c, i) => i > 0 && c <= colonnes[i - 1])) ctx.addIssue({ code: 'custom', path: ['colonnes'], message: 'Les bornes des colonnes croissent.' });
  risques.forEach((r, i) => {
    if (r.issues.length !== colonnes.length + 1) ctx.addIssue({ code: 'custom', path: ['risques', i, 'issues'], message: `risque « ${r.id} » : une issue par colonne, ${colonnes.length + 1} attendues.` });
  });
}), {
  paliers: { label: 'Paliers', hint: 'Le score du lieu s’ajoute au d100' },
  colonnes: { label: 'Colonnes de la table', hint: 'La borne haute de chaque colonne ; une dernière, sans borne, s’y ajoute' },
  risques: { label: 'Actes risqués', hint: 'La première ligne dont l’acte relève se lit seule' },
  eboulement: { label: 'Éboulement' },
  effondrement: { label: 'Effondrement' },
});
export type Integrite = z.output<typeof integriteSchema>;
export type RisqueDIntegrite = Integrite['risques'][number];

/** L'Intégrité d'un lieu : la règle qui la tient et son score. LSS 38 l.80-94 ; LSS 35 l.41-79 */
export const integriteDuLieuSchema = nommerChamps(z.strictObject({ rule: ref('regle'), score: z.number().int().min(0), effondre: z.literal(true).optional() }), {
  rule: { label: 'Règle d’Intégrité' },
  score: { label: 'Score d’instabilité' },
  effondre: { label: 'Effondré', hint: 'Son plafond est tombé : plus aucun geste ne le risque' },
});
export type IntegriteDuLieu = z.output<typeof integriteDuLieuSchema>;
