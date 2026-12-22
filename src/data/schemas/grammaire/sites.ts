/** Les sites à fouiller et les conséquences du pillage. MyEdO/game#6500, #6505.
 * Comme pour la région, un seul document déclare chacun de ces deux nœuds de domaine.
 * La sauvegarde du lieu reprend le même site que la carte. */
import { z } from 'zod';
import { entreeDe } from '../catalogue/catalogue';
import { structureDuDomaine } from './interne/domaine';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { affinerAvecCatalogues, ref, refs } from './ref';
import { LIEUX_DE_LA_CARTE } from './route';

/** Site à fouiller de ce lieu. Sans rangée connue, le groupe la découvre au dé. Lustria 84 l.9-11, l.44 */
export const siteDuLieuSchema = structureDuDomaine(nommerChamps(affinerAvecCatalogues(z.strictObject({
  rangee: z.string().min(1).optional(),
  repli: ref(LIEUX_DE_LA_CARTE).optional(),
  surPiste: z.boolean().optional(),
}), (lire) => {
  const cat = lire.catalogueLu('sites.json');
  return (site, ctx) => {
    if (site.rangee !== undefined && !entreeDe('citesTemples', site.rangee, cat()))
      ctx.addIssue({ code: 'custom', path: ['rangee'], message: 'Cette rangée ne figure pas dans la table des sites.' });
  };
}), {
  rangee: { label: 'Rangée connue', hint: 'Sans rangée connue, le dé choisit le site à la première visite.', texte: { regime: 'technique' } },
  repli: { label: 'Lieu de repli après une défaite' },
  surPiste: { label: 'Sur la piste d’une autre expédition' },
}), {
  raison: 'Seule la carte pose un site sur un lieu et désigne son repli dans la portée des lieux de cette carte.',
  ticket: 6500,
});

/** Les créatures qui tiennent un site ou poursuivent la compagnie, et leur nombre. Lustria 84 l.44-51, 85 l.27-51 ;
 *  MyEdO/game#7442 */
export const adversairesDuSiteSchema = structureDuDomaine(
  listeSansCle(z.array(ref('creature', { nombre: nommerNoeud(z.number().int().min(1), { nom: 'effectif' }) })).min(1)),
  { raison: 'Seules la garde et la poursuite d’un site se tiennent par un effectif fixe de créatures.', ticket: 7442 },
);

/** Les prises qui déclenchent une activité de poursuite, sa portée et sa relève. Lustria 84 l.44-51, 85 l.27-51 ;
 *  MyEdO/game#6501 */
export const poursuiteDuPillageSchema = structureDuDomaine(nommerChamps(z.strictObject({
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
}), {
  raison: 'Seule l’activité de poursuite déclare les prises qui la déclenchent et le moment où elle doit être résolue.',
  ticket: 6505,
});
