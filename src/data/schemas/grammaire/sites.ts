/** Les sites à fouiller et les conséquences du pillage. MyEdO/game#6500, #6505, #5274.
 * Comme pour la région, un seul document déclare chacun de ces nœuds de domaine.
 * La sauvegarde du lieu reprend le même site que la carte. */
import { z } from 'zod';
import { entreeDe } from '../catalogue/catalogue';
import { rangeeDeSite } from '../catalogue/sites';
import { conditionCondCtxSchema } from './campagne';
import { troupeDeCreaturesSchema } from './effectif';
import { listeSansCle } from './liste-sans-cle';
import {
  metaDesChamps,
  nommerChamps,
} from './meta';
import { META_PROSE, proseAdressable, type ContexteProse } from './prose';
import { ref, refs } from './ref';
import { affinerAvecCatalogues } from './raffinement';
import { LIEUX_DE_LA_CARTE } from './route';
import { formuleSansActeurSchema } from './valeurs/formules';
import { maisonSchema } from './valeurs/source';
import { plageOuverteSchema } from './valeurs/plages';
import { idDeCoucheSchema } from './valeurs/motifs';

/** La prose d'une rangée : adressée à sa cellule du livre, ou écrite à la table du livre d'un projet (`refuserLaProseRecopiee`, `defs/lieux/sites.ts`). */
const PROSE: ContexteProse = { type: 'sites', exigeProse: true };

/** Une rangée : ce qu'est devenu le site et les Activités qui le fouillent ; répétable, elle compte une défense
 *  (`defense` de l'Activité). Lustria 84 l.44, l.50 ; MyEdO/game#7129 */
export const rangeeDeSiteSchema = nommerChamps(proseAdressable(affinerAvecCatalogues(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  fouilles: refs('activity', { min: 1 }),
  repetable: z.literal(true).optional(),
  surPiste: z.literal(true).optional(),
  vaine: z.string().min(1).optional(),
  gravure: idDeCoucheSchema.optional(),
  maison: maisonSchema.optional(),
}), (lire) => {
  const cat = lire.catalogueLu('activity');
  return (r, ctx) => {
    if (r.repetable && !r.fouilles.some((id) => entreeDe('activities', id, cat())?.defense)) {
      ctx.addIssue({ code: 'custom', path: ['repetable'], message: `sites.json › ${r.id} : une rangée répétable compte au moins une fouille de défense (« defense » de l’Activité).` });
    }
  };
}), PROSE), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  fouilles: { label: 'fouilles' },
  repetable: { label: 'Répétables', hint: 'Les fouilles de la rangée se rejouent après une trouvaille' },
  surPiste: { label: 'Sur la piste', hint: 'Fouilles offertes seulement au groupe entré sur la piste d’une autre expédition' },
  vaine: { label: 'Fouille vaine', hint: 'Ce que dit la fouille qui ne trouve rien', texte: { regime: 'narration' } },
  gravure: { label: 'Gravure', hint: 'L’image en plein écran que montre la fouille' },
  maison: { label: 'arbitrage maison' },
  ...META_PROSE,
});

/** Ce qu'une compagnie préparée ajoute au dé d'une table de sites, quand elle l'est (`when`), lu sur la compagnie qui l'ouvre
 *  (`decalageDuDeDeSite`, `src/noyau/sites.ts`). Lustria 84 l.11 ; MyEdO/game#6500 */
export const modificateursDuSiteSchema = listeSansCle(z.array(nommerChamps(z.strictObject({
  when: conditionCondCtxSchema,
  mod: formuleSansActeurSchema,
  label: z.string().min(1),
}), {
  when: { label: 'quand' },
  mod: { label: 'modificateur', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  label: { label: 'nom', texte: { regime: 'designation' } },
})).min(1));

/** Site à fouiller de ce lieu : sa rangée connue, ou la table où le dé la tire. Lustria 84 l.9-11, l.44 ; MyEdO/game#5274 */
export const siteDuLieuSchema = nommerChamps(affinerAvecCatalogues(z.strictObject({
  rangee: z.string().min(1).optional(),
  table: ref('tableDeSites').optional(),
  repli: ref(LIEUX_DE_LA_CARTE).optional(),
  surPiste: z.boolean().optional(),
  richesse: z.number().int().min(1).optional(),
}), (lire) => {
  const cat = lire.catalogueLu('sites.json');
  return (site, ctx) => {
    if ((site.rangee === undefined) === (site.table === undefined))
      ctx.addIssue({ code: 'custom', path: ['table'], message: 'Un site désigne sa rangée connue, ou la table où le dé la tire.' });
    if (site.rangee !== undefined && !rangeeDeSite(site.rangee, cat()))
      ctx.addIssue({ code: 'custom', path: ['rangee'], message: 'Cette rangée ne figure dans aucune table de sites.' });
  };
}), {
  rangee: { label: 'Rangée connue', hint: 'Sans rangée connue, le dé choisit le site à la première visite.', texte: { regime: 'technique' } },
  table: { label: 'Table tirée', hint: 'La table où le dé choisit un site sans rangée connue.' },
  repli: { label: 'Lieu de repli après une défaite' },
  surPiste: { label: 'Sur la piste d’une autre expédition' },
  richesse: { label: 'Richesse', hint: 'Les exemplaires de plus que ramasse qui fouille, à une table à main de dés' },
});

/** Les créatures qui tiennent un site ou poursuivent la compagnie, et leur nombre. Lustria 84 l.44-51, Lustria 85 l.27-51 ;
 *  MyEdO/game#7442 */
export const adversairesDuSiteSchema = listeSansCle(z.array(troupeDeCreaturesSchema).min(1));

/** Les prises qui déclenchent une activité de poursuite, sa portée et sa relève. Lustria 84 l.44-51, Lustria 85 l.27-51 ;
 *  MyEdO/game#6501 */
export const poursuiteDuPillageSchema = nommerChamps(z.strictObject({
  prises: refs('trapping', { min: 1 }),
  croissance: ref('croissance').optional(),
  expedition: z.literal(true).optional(),
  territoire: z.literal(true).optional(),
  releve: z.literal(true).optional(),
}), {
  prises: { label: 'Prises qui déclenchent la poursuite' },
  croissance: { label: 'Assaut différé au retour dans ce type de lieu' },
  expedition: { label: 'Attendre la prochaine entrée sur un site' },
  territoire: { label: 'Ne poursuit pas hors du territoire du site', hint: 'Lustria 85 l.27, l.33' },
  releve: { label: 'Une autre réponse après une défaite', hint: 'Lustria 85 l.51' },
});
