/**
 * LES HOMMES EN NOMBRE (MyEdO/game#7672) : des combattants comptés sous leur profil du bestiaire, sans fiche à chacun. Un
 * lieu tient les siens (`MapPlace.effectif`), comme un site ses occupants et un navire hostile son équipage.
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps, nommerNoeud } from './meta';
import { ref } from './ref';

/** Le nombre d'hommes d'une troupe. */
export const nombreDHommesSchema = nommerNoeud(z.number().int().min(1), { nom: 'effectif' });

/** Des hommes d'un même profil, et leur nombre. MSRC 13 l.276-282 ; Lustria 84 l.44-51 */
export const troupeDeCreaturesSchema = ref('creature', { nombre: nombreDHommesSchema });

/** Les hommes en armes d'un lieu, par poste : sa garnison, soldats de métier disponibles à tout moment, que son tenant
 *  mobilise ; sa milice, levée sur sa population, qui reste au lieu. Une troupe vide ne s'écrit pas ; un poste vide dit
 *  qu'il est compté et n'a plus personne. MSRC 13 l.276-278 */
export const effectifDuLieuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  garnison: listeCle(troupeDeCreaturesSchema, 'id').optional(),
  milice: listeCle(troupeDeCreaturesSchema, 'id').optional(),
}), { garnison: { label: 'garnison' }, milice: { label: 'milice' } }), {
  raison: 'Seule la carte pose des hommes en armes à un lieu, par poste ; la sauvegarde du lieu les reprend.',
  ticket: 7672,
});
/** Le poste d'un homme dans l'effectif d'un lieu. */
export const posteDuLieuSchema = nommerNoeud(effectifDuLieuSchema.keyof(), { nom: 'poste' });
export type EffectifDuLieu = z.output<typeof effectifDuLieuSchema>;
