import { positionDuGroupe } from '../compagnies';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { actorStatus, identitesDuTalent } from '../../engine/social';
import { fromBrass, toBrass, toMoney } from '../../engine/money';
import { activityAvailableAt } from '../../engine/activities';
import type { GenreDeDepot } from '../../engine/apprentissage';
import { refusDeBourse } from '../bourseFlow';
import { nomDe } from '../../engine/nom';
import type { EtatDInterlude } from './etat';
import { depotsDeLaPeriode, depotPermis } from './periode';
import { refusDeLaGeole } from './accueil';
import { refusDActivite, dansLaCarriere } from './revenus';
import { herosDe } from './etat';
import { refusDInvestir, activiteDeMecenat } from './offre';

/** Devis d'un dépôt. `refus` : la raison affichée, ou `null` ; `debite` : ce que la bourse paie (sous de
 *  cuivre) ; `depose` : ce que la banque reçoit. */
export interface DevisDeDepot { refus: RaisonDuRefus | null; debite: number; depose: number }

/** Devis d'un dépôt de `montantBrass` : le refus (Activité, règle `operations-bancaires` éteinte, genre fermé à sa Classe, Statut Bronze pour investir, sauf sous
 *  une identité d'emprunt dont la Classe et le Statut l'admettent, `identitesDuTalent`, lieu et mise
 *  minimale du Mécénat, bourse), la somme débitée, et celle RÉELLEMENT déposée après les modificateurs
 *  de la période (`depotsDeLaPeriode`). Devis UNIQUE de `bankDeposit` et du volet. LDB 23 l.162-168, LDB 22 l.40, ACE 93 l.49 ;
 *  CRB 021 l.574-576 */
export function devisDeDepot(s: EtatDInterlude, heroId: string, kind: GenreDeDepot, montantBrass: number): DevisDeDepot {
  const debite = Math.max(1, Math.floor(montantBrass));
  const { pct } = depotsDeLaPeriode(s, heroId);
  const depose = pct ? Math.max(0, Math.floor((debite * (100 + pct)) / 100)) : debite;
  return { refus: refusDeDepot(s, heroId, kind, debite), debite, depose };
}

function refusDeDepot(s: EtatDInterlude, heroId: string, kind: GenreDeDepot, montant: number): RaisonDuRefus | null {
  const refus = refusDeLaGeole(s, heroId) ?? refusDActivite(s, heroId);
  const h = herosDe(s, heroId);
  if (refus || !h) return refus;
  const cat = catalogueDu(s);
  if (!regleActive('operations-bancaires', cat)) return { motif: 'regleEteinte', regle: { id: 'operations-bancaires' } };
  const admises = [{ carriere: h.career, statut: actorStatus(h, cat) }, ...identitesDuTalent(h, cat, true).map((n) => ({ carriere: n.carriere.id, statut: n.statut }))]
    .filter(({ carriere }) => depotPermis(s, dansLaCarriere(h, carriere), kind));
  if (!admises.length) return { motif: 'depotRestreint', qui: nomDe(h) };
  if (kind === 'investir' && admises.every(({ statut }) => statut.tier === 'bronze')) return { motif: 'bankTierKo', qui: nomDe(h) };
  if (kind === 'investir') {
    const sansBanque = refusDInvestir(s);
    if (sansBanque) return sansBanque;
  }
  if (kind === 'mecenat') {
    const def = activiteDeMecenat(catalogueDu(s));
    if (!def || !activityAvailableAt(def, positionDuGroupe(s)?.lieu ?? null)) return { motif: 'mecenatHorsLieu' };
    const min = toBrass(toMoney(def.minInvest ?? {}));
    if (montant < min) return { motif: 'mecenatMin', min: fromBrass(min) };
  }
  return refusDeBourse(h, fromBrass(montant), (qui) => ({ motif: 'depositPurseKo', qui }));
}
