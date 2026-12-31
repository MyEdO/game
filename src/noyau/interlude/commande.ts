import { touchActors } from '../combatOrParty';
import { faitDePossession } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { chantierDe, ecrireLOuvrage, mettreEnAttente } from '../opsDIntermede';
import { fromBrass } from '../../engine/money';
import { payWithAllocation, soloPayer, faitsDuMouvement } from '../bourseFlow';
import type { IdDArticle } from '../designations';
import { parseRefKey } from '../../engine/careerSlots';
import { catalogEntryOf } from '../../engine/articles';
import { inventionsPlanifiees, prixDeLaCommande } from '../verdictsDInterlude/inventions';
import { articleACommander, composantsACommander } from '../../engine/activities';
import type { Combatant } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import { herosDeLInterlude } from '../compagnies';
import { refuseSi } from '../verrousDeFiche';
import { activiteDeLEdition } from '../verdictsDInterlude/accueil';
import { refusDeCommande } from '../verdictsDInterlude/commande';
import { brouillonDe } from '../verdictsDInterlude/composition';
import { verserLesComposants } from './ouvrages';
import { conclureLaPratique } from './pratique';

/** `h` commande l'article `articleId`, chiffré hors du stock ordinaire (`orderBlockOf`), payé maintenant et livré à l'ouverture
 *  du prochain interlude ; une invention planifiée quitte ses ouvrages. LDB 23 l.176-182 ; CRB 048 l.78-84 ; ADE3 69 l.13 */
export function commanderLArticle(get: Get, set: Set, h: Combatant, articleId: IdDArticle, source: SourceDuFait): EntreeDuJournal[] {
  const cat = get().catalogue;
  const heroId = h.id;
  const article = garanti(catalogEntryOf(articleId, cat), articleId, 'article commandé');
  const price = prixDeLaCommande(h, articleId, cat);
  const planifiee = inventionsPlanifiees(h, cat).find((x) => x.resultat === articleId);
  const debits = soloPayer(heroId, fromBrass(price));
  payWithAllocation(get, set, { debits, motif: 'interlude' });
  if (planifiee) ecrireLOuvrage(chantierDe(get, { heroId, uid: planifiee.uid }).proprietaire, planifiee.uid, undefined);
  const verses = planifiee ? [] : verserLesComposants(get, set, heroId, composantsACommander(garanti(articleACommander(articleId, cat), articleId, 'article commandé')), source).faits;
  set(touchActors(get()));
  mettreEnAttente(set, { genre: 'commande', heroId, articleId });
  const differe: EntreeDuJournal = { sorte: 'differe', echeance: 'prochainInterlude', fait: faitDePossession(h, article.unit ? { custom: dataLabel(article.label) } : { trapping: parseRefKey(articleId).id, nom: dataLabel(article.label) }, 1), nom: nomDe(h) };
  return [...faitsDuMouvement(get(), debits, -1, source), ...verses, differe];
}

/** Le héros `heroId` commande l'article `articleId` par une Activité de son édition (Effet `passerCommande`). Verdict `refusDeCommande`.
 *  LDB 23 l.176-182 ; CRB 048 l.78-84 */
export function commanderLObjet(get: Get, set: Set, heroId: string, articleId: IdDArticle): void {
  if (refuseSi(get, set, (s) => refusDeCommande(s, heroId, articleId))) return;
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’interlude');
  conclureLaPratique(get, set, heroId, { ...brouillonDe(undefined, activiteDeLEdition(h, 'passerCommande', get().catalogue).id), article: articleId });
}
