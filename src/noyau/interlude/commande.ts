import { herosDeLInterlude } from '../compagnies';
import { touchActors } from '../combatOrParty';
import { faitDePossession } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { chantierDe, depenserDesActivites, ecrireLOuvrage, mettreEnAttente } from '../opsDIntermede';
import { fromBrass } from '../../engine/money';
import { payWithAllocation, soloPayer, faitsDuMouvement } from '../bourseFlow';
import type { IdDArticle } from '../designations';
import { parseRefKey } from '../../engine/careerSlots';
import { catalogEntryOf } from '../../engine/articles';
import { refuseSi } from '../verrousDeFiche';
import { activiteDeLEdition } from '../verdictsDInterlude/accueil';
import { inventionsPlanifiees, prixDeLaCommande } from '../verdictsDInterlude/inventions';
import { refusDeCommande } from '../verdictsDInterlude/commande';
import { articleACommander, composantsACommander } from '../../engine/activities';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import type { EntreeDuJournal } from '../../engine/journal';
import { heroState } from './activite';
import { verserLesComposants } from './ouvrages';

/** Passer commande (LDB 23 l.178-184 ; CRB 048 l.78-84) : marchandise chiffrée hors du stock ordinaire (`orderBlockOf`,
 *  porte d'entrée PARTAGÉE avec `orderCatalog`) payée MAINTENANT, « achevé après votre prochaine
 *  aventure » (livré à l'ouverture du prochain interlude). 1 article par Activité, bêtes et véhicules vendus compris, celle de l'édition du héros
 *  (`activiteDeLEdition`). ADE3 69 l.13 */
export function orderItem(get: Get, set: Set, heroId: string, articleId: IdDArticle): void {
  const st = heroState(get(), heroId);
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  if (refuseSi(get, set, (s) => refusDeCommande(s, heroId, articleId))) return;
  const cat = get().catalogue;
  const article = catalogEntryOf(articleId, cat);
  if (!st || !h || !article) return;
  const price = prixDeLaCommande(h, articleId, cat);
  const planifiee = inventionsPlanifiees(h, cat).find((x) => x.resultat === articleId);
  const debits = soloPayer(heroId, fromBrass(price));
  payWithAllocation(get, set, { debits, motif: 'interlude' });
  if (planifiee) ecrireLOuvrage(chantierDe(get, { heroId, uid: planifiee.uid }).proprietaire, planifiee.uid, undefined);
  const commande = activiteDeLEdition(h, 'commande', cat);
  const source = { entite: { kind: 'activite', id: commande.id } } as const;
  const verses = planifiee ? [] : verserLesComposants(get, set, heroId, composantsACommander(garanti(articleACommander(articleId, cat), articleId, 'article commandé')), source).faits;
  set(touchActors(get()));
  mettreEnAttente(set, { genre: 'commande', heroId, articleId });
  depenserDesActivites(get, set, heroId, commande);
  const differe: EntreeDuJournal = { sorte: 'differe', echeance: 'prochainInterlude', fait: faitDePossession(h, article.unit ? { custom: dataLabel(article.label) } : { trapping: parseRefKey(articleId).id, nom: dataLabel(article.label) }, 1), nom: nomDe(h) };
  for (const e of [...faitsDuMouvement(get(), debits, -1, source), ...verses, differe]) get().ecrireAuJournal(e);
}
