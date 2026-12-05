/**
 * L'OFFRE : ce qu'un porteur offre au groupe, jouée par un Flow (`flow`), au temps `temps` (absent :
 * `TIME_COST.search`, `engine/timeCost.ts`), au prix `prix`, sous l'accès réservé `when`/`refus` (`champsDAcces`). L'action
 * authorée d'une entité de scène (`actionAuthoreeSchema`, `defs-scenes/scene.ts`), l'offre d'un établissement de la carte
 * (`placeServiceSchema.offres`, `defs-scenes/worldmap.ts`) et celle d'un type d'établissement du catalogue
 * (`lieux-services.json`, `defs/lieux-services.ts`) ont cette forme. `docs/plans/2026-12-01-lieu-unique.md` § 7.4
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from './meta';
import { prixSchema } from './mecanique';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { sceneFlowSchema } from '../defs-scenes/effets';
import { estUneCle } from '../../../i18n';
import { listeCle, ouvrirPortees } from './collection-cle';
import { PORTEES_DE_LA_SCENE } from '../defs-scenes/communs';
import { formuleSansTirageSchema } from './valeurs';

/** Le temps d'une offre : les minutes d'horloge qu'elle avance, une formule lue avant tout jet (`{ rule }` compris).
 *  `docs/plans/2026-12-01-lieu-unique.md` § 7.4 */
const tempsDeLOffreSchema = nommerChamps(z.strictObject({ minutes: formuleSansTirageSchema }), { minutes: { label: 'minutes' } });

/** Le catalogue i18n nomme-t-il l'offre d'identifiant `id` (clé `usable.<id>`) ? */
export const actionNommeeAuCatalogue = (id: string): boolean => estUneCle(`usable.${id}`);

/** `id` : identité STABLE et non vide, unique chez son porteur (`listeCle`) ; `label` : surcharge d'AFFICHAGE, absent le
 *  libellé vient du catalogue i18n à la clé `usable.<id>`, refusé quand le catalogue n'a pas cette clé (#4834). */
export const offreSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().optional(),
  flow: sceneFlowSchema,
  temps: tempsDeLOffreSchema.optional(),
  prix: prixSchema.optional(),
  ...champsDAcces,
}).superRefine((offre, ctx) => {
  const nommee = offre.label !== undefined || actionNommeeAuCatalogue(offre.id);
  if (!nommee)
    ctx.addIssue({ code: 'custom', path: ['label'], message: 'libellé requis : aucun libellé du catalogue ne nomme cet identifiant d’action.' });
  refuserLAccesMuet(offre, ctx, 'une offre');
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, flow: { label: "enchaînement", transparent: true }, temps: { label: "temps" }, prix: { label: "prix" }, ...META_DE_L_ACCES });

/** Une offre (`offreSchema`). */
export type Offre = z.output<typeof offreSchema>;

/** Les offres d'un établissement de la carte ou de son type au catalogue, une par `id`. Hors de toute scène, chacune en
 *  ouvre les portées VIDES (`ouvrirPortees`, source `'vide'`) : aucune référence locale d'une scène n'y résout. */
export const offresDEtablissementSchema = listeCle(nommerChamps(ouvrirPortees(offreSchema, PORTEES_DE_LA_SCENE, 'vide'), metaDesChamps(offreSchema, { exigees: true })), 'id');
