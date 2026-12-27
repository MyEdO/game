/**
 * LES HOMMES EN NOMBRE (MyEdO/game#7672) : des combattants comptés sous leur profil du bestiaire, sans fiche à chacun. Un
 * lieu tient les siens (`MapPlace.effectif`), comme un site ses occupants et un navire hostile son équipage.
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps, nommerNoeud } from './meta';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';

/** Le nombre d'hommes d'une troupe. */
export const nombreDHommesSchema = nommerNoeud(z.number().int().min(1), { nom: 'effectif' });

/** Des hommes d'un même profil, et leur nombre. MSRC 13 l.276-282 ; Lustria 84 l.44-51 */
export const troupeDeCreaturesSchema = ref('creature', { nombre: nombreDHommesSchema });

/** Des hommes en armes, et ce qu'il reste de Blessures à chacun de leurs blessés. LDB 18 l.294-296 */
const hommesDUnPosteSchema = structureDuDomaine(ref('creature', {
  nombre: nombreDHommesSchema,
  blessures: nommerNoeud(z.array(z.number().int().min(0)).min(1).optional(), { nom: 'Blessures restantes des blessés' }),
}), {
  raison: 'Seuls les postes d’un lieu gardent les Blessures de leurs hommes ; la sauvegarde du lieu les reprend.',
  ticket: 7250,
});

/** Le nom de chaque poste d'un lieu. */
const POSTES = { garnison: 'garnison', guet: 'Guet', milice: 'milice' } as const;

/** Les hommes en armes d'un lieu, par poste : sa garnison, soldats de métier disponibles à tout moment, que son tenant
 *  mobilise ; son Guet, qui y patrouille ; sa milice, levée sur sa population, qui reste au lieu. Une troupe vide ne s'écrit
 *  pas ; un poste vide dit qu'il est compté et n'a plus personne. MSRC 13 l.276-278 ; DSLF 084 l.7-9 */
export const effectifDuLieuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  garnison: listeCle(hommesDUnPosteSchema, 'id').optional(),
  guet: listeCle(hommesDUnPosteSchema, 'id').optional(),
  milice: listeCle(hommesDUnPosteSchema, 'id').optional(),
}), { garnison: { label: POSTES.garnison }, guet: { label: POSTES.guet }, milice: { label: POSTES.milice } }), {
  raison: 'Seule la carte pose des hommes en armes à un lieu, par poste ; la sauvegarde du lieu les reprend.',
  ticket: 7672,
});
/** Le poste d'un homme dans l'effectif d'un lieu. */
export const posteDuLieuSchema = nommerNoeud(enumNomme(POSTES), { nom: 'poste' });

/** Le Guet d'un lieu : la faction dont ses hommes sont (`EffectifDuLieu.guet`), absente, celle du tenant ; le nombre qui le
 *  met au complet, dont suit sa présence (`presenceDuGuet`, `engine/effectifs.ts`). DSLF 084 l.9 */
export const guetDuLieuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  faction: ref('faction').optional(),
  complet: nombreDHommesSchema,
}), { faction: { label: 'faction', hint: 'Vide : celle du tenant du lieu' }, complet: { label: 'au complet', hint: 'Le nombre d’hommes du poste à pleine force' } }), {
  raison: 'Seule la carte dit de qui est le Guet d’un lieu et combien d’hommes le mettent au complet.',
  ticket: 7672,
});

/** Le chef d'un poste : son profil au bestiaire, et son nom s'il en a un. */
const chefDePosteSchema = structureDuDomaine(ref('creature', { nom: nommerNoeud(z.string().min(1).optional(), { nom: 'nom du chef' }) }), {
  raison: 'Seule la carte nomme le chef d’un poste ; la sauvegarde du lieu le reprend.',
  ticket: 7672,
});

/** Les chefs d'un lieu, un par poste au plus, que tue le combat et que la partie remplace (`noyau/chefsDePoste.ts`) ; un poste sans
 *  chef déclaré n'en a jamais. MyEdO/game#7672 */
export const chefsDuLieuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  garnison: chefDePosteSchema.optional(),
  guet: chefDePosteSchema.optional(),
  milice: chefDePosteSchema.optional(),
}), { garnison: { label: POSTES.garnison }, guet: { label: POSTES.guet }, milice: { label: POSTES.milice } }), {
  raison: 'Seule la carte nomme le chef de chaque poste d’un lieu ; la sauvegarde du lieu les reprend.',
  ticket: 7672,
});
export type EffectifDuLieu = z.output<typeof effectifDuLieuSchema>;
export type ChefsDuLieu = z.output<typeof chefsDuLieuSchema>;
