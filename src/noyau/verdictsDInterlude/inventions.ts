import { facteurDePrixALaNaissance } from '../../engine/size';
import { prixDeLaFiche } from '../../engine/qualities/craftEconomy';
import { parseRefKey } from '../../engine/careerSlots';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { coutDesMateriaux } from '../opsDIntermede';
import type { IdDArticle } from '../designations';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant } from '../../engine/types';
import { fromBrass, toBrass } from '../../engine/money';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { articleACommander, orderCatalog } from '../../engine/activities';
import { effetDeLActivite, joue } from '../../engine/effetsDActivite';
import { refusDeBourse } from '../bourseFlow';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import { activiteDuVerbe } from './accueil';
import { recetteDe, prixDesComposants } from './ouvrages';
import type { EtatDInterlude } from './etat';
import { refusDeLActivite } from './apprentissage';
import type { DefDeLOuvrage } from './metier';
import { refusDActivite } from './revenus';
import { refusDuMetier } from './metier';

/** Une invention planifiée d'un héros : son ouvrage (`uid`), la Trapping produite et ce que coûte sa Construction, en sous de
 *  cuivre, par l'Artisanat (matériaux) ou par la Commission. CRB 048 l.169-170 */
export interface InventionPlanifiee { uid: string; resultat: string; materiaux: number; commande: number }

/** Les inventions que `h` a planifiées (`OuvrageEnCours.objet.aConstruire`), lues à l'Activité d'invention de son édition.
 *  CRB 048 l.165-170 */
export function inventionsPlanifiees(h: Combatant, cat: Catalogue = catalogueDuProcessus()): InventionPlanifiee[] {
  const def = activiteDuVerbe(h, joue('planifierLInvention'), cat);
  const plan = def && effetDeLActivite(def, 'planifierLInvention');
  if (!plan) return [];
  return (h.ouvrages ?? []).flatMap(({ uid, objet }) => {
    const composants = objet?.aConstruire ? recetteDe(plan, objet.id) : undefined;
    if (!objet || !composants) return [];
    const prix = prixDesComposants(composants, cat);
    return [{ uid, resultat: objet.id, materiaux: plan.materiaux * prix, commande: plan.commande * prix }];
  });
}

/** Le prix de la Commande de l'article `cle` par `h`, en sous de cuivre : celui de la Construction d'une invention
 *  qu'il a planifiée, sinon son prix listé, à la version de Taille où l'objet naît chez `h` (`facteurDePrixALaNaissance`).
 *  LDB 23 l.180 ; CRB 048 l.170 ; ADE II 12 l.106 */
export function prixDeLaCommande(h: Combatant, cle: IdDArticle, cat: Catalogue = catalogueDuProcessus()): number {
  const inv = inventionsPlanifiees(h, cat).find((x) => x.resultat === cle);
  if (inv) return inv.commande;
  const objet = entreeDe('trappings', parseRefKey(cle).id, cat);
  const article = articleACommander(cle, cat);
  return toBrass((article && prixDeLaFiche(article, 1, cat)) ?? fromBrass(0)) * (objet ? facteurDePrixALaNaissance(objet, h.size, cat) : 1);
}

/** Les articles que `h` peut commander, à leur prix (`prixDeLaCommande`) : les inventions qu'il a planifiées d'abord, puis le
 *  catalogue de la Commande (`orderCatalog`). LDB 23 l.176-182 ; CRB 048 l.170 */
export function articlesACommander(h: Combatant, cat: Catalogue = catalogueDuProcessus()): { id: IdDArticle; label: string; priceBrass: number }[] {
  const inventees = [...new Set(inventionsPlanifiees(h, cat).map((x) => x.resultat))].map((id) => garanti(entreeDe('trappings', id, cat), id, 'invention'));
  return [...inventees, ...orderCatalog(cat).filter((o) => !inventees.some((x) => x.id === o.id))]
    .map(({ id, label }) => ({ id, label, priceBrass: prixDeLaCommande(h, id, cat) }));
}

/** Refus du Plan de l'invention `resultat` de `def` : celui de l'Activité, puis une recette inconnue. CRB 048 l.163-165 */
export function refusDInvention(s: EtatDInterlude, heroId: string, def: ActivityDef, resultat: string | undefined): RaisonDuRefus | null {
  const refus = refusDeLActivite(s, heroId, def);
  if (refus) return refus;
  return resultat === undefined || recetteDe(garanti(effetDeLActivite(def, 'planifierLInvention'), def.id, 'Plan de l’Activité'), resultat) ? null : { motif: 'inventionSansRecette', objet: { id: resultat } };
}

/** Refus d'engager la Construction par l'Artisanat de l'invention planifiée `uid` : celui de l'Activité, un plan sans
 *  invention de l'édition, le Métier (`refusDuMetier`), puis des matériaux hors de la bourse. LDB 23 l.74 ; CRB 048 l.169 */
export function refusDeConstruction(s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, uid: string): RaisonDuRefus | null {
  const inv = inventionsPlanifiees(h, catalogueDu(s)).find((x) => x.uid === uid);
  const refus = refusDActivite(s, h.id, def.id);
  if (refus) return refus;
  if (!inv) return { motif: 'inventionNonPlanifiee', qui: nomDe(h) };
  return refusDuMetier(s, h, def, inv.resultat) ?? refusDeBourse(h, fromBrass(coutDesMateriaux(s, inv.materiaux)), (qui, cout) => ({ motif: 'craftMaterialsKo', qui, cout }));
}
