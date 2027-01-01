import { catalogueDu } from '../../engine/catalogueDu';
import type { IdDArticle } from '../designations';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { isTradable, outOfTradeReason } from '../../engine/disponibilite';
import { fromBrass } from '../../engine/money';
import { composantsACommander, orderBlockOf, articleACommander } from '../../engine/activities';
import { refusDeBourse } from '../bourseFlow';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { EtatDInterlude } from './etat';
import { herosDe } from './etat';
import { refusDeLUniteAuLieu } from '../commerceDesUnites';
import { refusDActivite } from './revenus';
import { activiteDeLEdition, refusDeLaGeole } from './accueil';
import { coutDeLActivite } from './offre';
import { refusDExpert } from './apprentissage';
import { inventionsPlanifiees, prixDeLaCommande } from './inventions';
import { refusDesComposants } from './artefact';

/** Refus de Passer commande de l'article `articleId` : Activité (celle de l'édition du héros, `activiteDeLEdition`), expert, puis le
 *  prix de la Construction de l'invention planifiée (`prixDeLaCommande`) hors de la bourse, ou un article inconnu, hors
 *  commerce ou tenu en boutique (`articleACommander`, `orderBlockOf`), un navire dont le lieu n'a pas les eaux (`refusDeLUniteAuLieu`), un composant absent du sac (`composantsACommander`), puis un prix hors de la bourse.
 *  Verdict UNIQUE de `commanderLObjet` et du volet. LDB 23 l.176-182 ; CRB 048 l.80-84, l.170 ; ZI 48 l.9 */
export function refusDeCommande(s: EtatDInterlude, heroId: string, articleId: IdDArticle): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  if (!h) return refusDActivite(s, heroId);
  const cat = catalogueDu(s);
  const def = activiteDeLEdition(h, 'passerCommande', cat);
  const refus = refusDeLaGeole(s, heroId, def) ?? refusDActivite(s, heroId, def.id, coutDeLActivite(s, heroId, def)) ?? refusDExpert(s, h, def, false);
  if (refus) return refus;
  if (!inventionsPlanifiees(h, cat).some((x) => x.resultat === articleId)) {
    const article = articleACommander(articleId, cat);
    if (!article) return { motif: 'equipementInconnu', objet: { id: articleId } };
    const block = orderBlockOf(article);
    if (block === 'sans-prix' || block === 'hors-commerce') return { motif: 'orderRefused', raison: outOfTradeReason(article.label) };
    if (block === 'stock-ordinaire' && isTradable(article.availability)) return { motif: 'orderInShops', objet: dataLabel(article.label), disponibilite: article.availability };
    const horsDuLieu = refusDeLUniteAuLieu(s, articleId);
    if (horsDuLieu) return horsDuLieu;
    const manque = refusDesComposants(h, articleId, composantsACommander(article), cat);
    if (manque) return manque;
  }
  return refusDeBourse(h, fromBrass(prixDeLaCommande(h, articleId, cat)), (_, cout) => ({ motif: 'orderTooExpensive', cout }));
}
