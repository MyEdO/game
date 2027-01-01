/**
 * LE GOUVERNEMENT D'UN LIEU (MyEdO/game#7769) : qui y siège, ce que pèse chaque voix, vers quoi elle penche, et comment une
 * délibération s'y tranche (`trancher`, `engine/gouvernement.ts`). Aucun régime nommé : le seigneur seul, le seigneur sous
 * influence et le conseil qui vote se lisent des mêmes champs. EERC 100 l.63 ; PDT 22 l.37-49 ; EDO 74 l.9-16 ; MSR 22 l.21
 */
import { z } from 'zod';
import { listeCle, ouvrirPortees } from './collection-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { ref, type PorteeLocale } from './ref';
import { enumNomme } from './valeurs/enums';

/** Ce que touche une issue d'une délibération, et ce dont se soucie une voix. */
export const themeDeVilleSchema = nommerNoeud(enumNomme({
  commerce: 'le commerce',
  foi: 'la foi',
  humbles: 'les humbles',
  ordre: 'l’ordre public',
  defense: 'la défense',
  impot: 'l’impôt',
  etrangers: 'les étrangers',
}), { nom: 'thème' });

/** Un thème servi (positif) ou desservi (négatif), par une issue, ou au goût d'une voix. */
const poidsDuThemeSchema = z.number().int().min(-2).max(2).refine((n) => n !== 0, { error: 'Un thème sans poids ne s’écrit pas.' });
export const themesPesesSchema = z.partialRecord(themeDeVilleSchema, poidsDuThemeSchema);

/** L'habit d'une voix qu'une page montre au conseil : la carrière que montre ce dont elle se soucie d'abord, ou `autre`. */
export const habitsDesVoixSchema = nommerChamps(z.strictObject({ parTheme: z.partialRecord(themeDeVilleSchema, ref('career')), autre: ref('career') }), {
  parTheme: { label: 'Selon son souci', hint: 'La carrière de la voix qui se soucie d’abord de ce thème' },
  autre: { label: 'Les autres', hint: 'La carrière d’une voix dont le souci n’en a pas, ou qui n’en a aucun' },
});

/** Les sièges d'un gouvernement, que désignent son départage et ses positions. */
export const SIEGES_DU_GOUVERNEMENT = { collection: 'sieges', catalogue: 'sièges du gouvernement' } as const satisfies PorteeLocale;

/** Comment un siège se pourvoit : élu ou choisi par un corps, attaché à une fonction, ou tenu à tour de rôle.
 *  MSR 22 l.21 ; EDO 74 l.10-13 ; EERC 100 */
export const pourvoiDuSiegeSchema = nommerNoeud(enumNomme({
  election: 'élu',
  nomination: 'nommé',
  fonction: 'attaché à une fonction',
  rotation: 'à tour de rôle',
}), { nom: 'manière de pourvoir' });

/** La voix du seigneur d'un lieu, qu'aucun siège ne porte. EERC 100 l.63 */
export const SEIGNEUR = 'seigneur';

/** Un siège : qui le tient, au nom de quoi, ce que pèse sa voix. EDO 74 l.9-16 ; PDT 22 l.37-49 */
export const siegeSchema = nommerChamps(z.strictObject({
  id: z.string().min(1).regex(new RegExp(`^(?!${SEIGNEUR}$)`), { error: '« seigneur » désigne la voix du seigneur du lieu.' }),
  label: z.string().min(1),
  corps: z.string().min(1).optional(),
  poids: z.number().int().min(1).optional(),
  sansVote: z.literal(true).optional(),
  veto: z.literal(true).optional(),
  penchants: themesPesesSchema.optional(),
  pourvu: pourvoiDuSiegeSchema.optional(),
  ouvertA: listeCle(ref('classe'), 'id', { min: { taille: 1, message: 'Un siège ouvert à toutes les classes n’en nomme aucune.' } }).optional(),
}).refine((s) => !s.sansVote || s.poids === undefined, { path: ['poids'], error: 'Un siège sans vote ne pèse rien : ôtez son poids.' }), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Qui le tient', texte: { regime: 'designation' } },
  corps: { label: 'Au nom de', texte: { regime: 'designation' } },
  poids: { label: 'Voix', hint: 'Absent : une voix' },
  sansVote: { label: 'Siège sans voter' },
  veto: { label: 'Peut s’opposer', hint: 'Une issue qu’il refuse ne passe pas' },
  penchants: { label: 'Ce dont il se soucie' },
  pourvu: { label: 'Pourvu' },
  ouvertA: { label: 'Ouvert à', hint: 'Les classes de carrière qui peuvent y prétendre ; absent : toutes' },
});

/** Le seigneur du lieu : il décide quand il est là ; sous un `seuil`, il suit les voix qui l'atteignent.
 *  EERC 100 l.63 ; PDT 22 l.37, l.53 */
export const seigneurDuLieuSchema = nommerChamps(z.strictObject({
  label: z.string().min(1),
  penchants: themesPesesSchema.optional(),
  seuil: z.number().int().min(1).optional(),
  absent: z.literal(true).optional(),
}), {
  label: { label: 'Seigneur', texte: { regime: 'designation' } },
  penchants: { label: 'Ce dont il se soucie' },
  seuil: { label: 'Voix qui l’emportent sur lui', hint: 'Absent : il n’écoute que lui' },
  absent: { label: 'Absent au départ', hint: 'Mort, ou loin : le conseil vote' },
});

/** Le gouvernement d'un lieu. */
export const gouvernementSchema = nommerChamps(ouvrirPortees(z.strictObject({
  label: z.string().min(1),
  seigneur: seigneurDuLieuSchema.optional(),
  sieges: listeCle(siegeSchema, 'id'),
  departage: ref(SIEGES_DU_GOUVERNEMENT).optional(),
}).superRefine((g, ctx) => {
  const voix = g.sieges.filter((s) => !s.sansVote).reduce((n, s) => n + (s.poids ?? 1), 0);
  if (!g.seigneur && voix === 0) ctx.addIssue({ code: 'custom', path: ['sieges'], message: 'sans seigneur, il faut au moins une voix pour trancher.' });
  if (g.seigneur?.seuil !== undefined && g.seigneur.seuil > voix) ctx.addIssue({ code: 'custom', path: ['seigneur', 'seuil'], message: `le seuil dépasse les ${voix} voix des sièges.` });
  if (g.departage && !g.sieges.some((s) => s.id === g.departage!.id && s.sansVote))
    ctx.addIssue({ code: 'custom', path: ['departage'], message: 'qui départage siège sans voter : posez « sansVote » à un siège de ce gouvernement.' });
}), [SIEGES_DU_GOUVERNEMENT]), {
  label: { label: 'Nom du conseil', texte: { regime: 'designation' } },
  seigneur: { label: 'Seigneur' },
  sieges: { label: 'Sièges' },
  departage: { label: 'Départage', hint: 'Le siège sans vote qui tranche une égalité' },
});

export type ThemesPeses = z.output<typeof themesPesesSchema>;
export type ThemeDeVille = z.output<typeof themeDeVilleSchema>;
export type Siege = z.output<typeof siegeSchema>;
export type Gouvernement = z.output<typeof gouvernementSchema>;
